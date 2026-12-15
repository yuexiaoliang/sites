import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fixture, legacy } from '../helpers/collection.ts';
import { parseBoard } from '../../src/shared/api.ts';
import { openStore } from '../../src/server/db/store.ts';

async function start(t: TestContext) {
  const app = await fixture();
  t.after(app.close);
  const password = randomUUID();
  const send = (route: string, body: object, headers: Record<string, string> = {}) =>
    fetch(app.url + '/api/' + route, {
      method: route === 'data' ? 'PUT' : 'POST',
      headers: { Origin: app.url, 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  const get = (cookie = '') => fetch(app.url + '/api/data', { headers: { cookie } });
  async function setup() {
    const response = await send('setup', { code: app.code, newPassword: password });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('set-cookie')!, /HttpOnly; SameSite=Strict; Max-Age=604800/);
    assert.equal(fs.existsSync(app.codeFile), false);
    return response.headers.get('set-cookie')!.split(';')[0];
  }
  return { ...app, get, send, setup, password };
}

test('private legacy data, setup, actual authorization, filtered reads, version control and logout', async (t) => {
  const { get, send, setup, code, password, url, directory } = await start(t);
  const guest = await get();
  assert.equal(guest.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await guest.json(), {
    sections: [],
    searchEngines: legacy.searchEngines,
    admin: false,
    needsSetup: true,
  });
  for (const file of [
    'data.json',
    'server.js',
    'server.ts',
    'vite.config.ts',
    'src/server/db/store.ts',
    'src/client/main.ts',
    'src/client/App.vue',
    'src/server/db/store.js',
    'server/db/store.js',
    'shared/.env',
    'src/client/index.html',
    '.local/setup-code.txt',
    '.local/sites.sqlite',
    'package.json',
    '.git/config',
  ]) {
    assert.equal((await fetch(url + '/' + file)).status, 404);
  }
  assert.equal((await send('data', legacy)).status, 401);
  assert.equal(
    (await send('setup', { code, newPassword: password }, { Origin: 'https://example.net' }))
      .status,
    403,
  );
  assert.equal((await send('setup', { code: 'wrong', newPassword: password })).status, 401);
  assert.equal((await send('setup', { code, newPassword: 'short' })).status, 400);
  const cookie = await setup();
  assert.equal((await send('setup', { code, newPassword: password })).status, 409);
  const response = await get(cookie);
  assert.equal(response.headers.get('etag'), '"1"');
  const { sections, searchEngines, admin, needsSetup } = await response.json();
  assert.equal(admin, true);
  assert.equal(needsSetup, false);
  assert.deepEqual(
    sections,
    legacy.sections.map((s) => ({ ...s, private: true })),
  );
  assert.deepEqual(searchEngines, legacy.searchEngines);
  const headers = { cookie, 'If-Match': '"1"' };
  const payload = { sections, searchEngines };
  assert.equal((await send('data', payload, { cookie })).status, 428);
  assert.equal((await send('data', legacy, headers)).status, 400);
  assert.equal((await send('data', payload, { ...headers, Origin: 'null' })).status, 403);
  assert.equal(
    (await send('data', payload, { ...headers, 'Content-Type': 'text/plain' })).status,
    415,
  );
  sections[1].private = false;
  const saved = await send('data', payload, headers);
  assert.equal(saved.status, 200);
  assert.equal(saved.headers.get('etag'), '"2"');
  assert.equal((await send('data', { ...payload, sections: [] }, headers)).status, 412);
  assert.deepEqual((await (await get()).json()).sections, [sections[1]]);
  assert.deepEqual((await (await get(cookie)).json()).sections, sections);
  assert.equal((await send('logout', {}, { cookie })).status, 200);
  assert.equal((await send('data', payload, { ...headers, 'If-Match': '"2"' })).status, 401);
  assert.deepEqual((await (await get(cookie)).json()).sections, [sections[1]]);
  const raw = fs.readFileSync(path.join(directory, 'sites.sqlite'));
  for (const value of [password, code, cookie.split('=')[1]])
    assert.equal(raw.includes(value), false);
});

test('password rotation revokes other sessions and repeated errors are throttled', async (t) => {
  const { get, send, setup, password } = await start(t);
  const cookie = await setup();
  const other = await send('login', { password });
  assert.equal(other.status, 200);
  const otherCookie = other.headers.get('set-cookie')!.split(';')[0];
  const newPassword = randomUUID();
  assert.equal((await send('password', { password, newPassword })).status, 401);
  assert.equal(
    (await send('password', { password: 'wrong', newPassword }, { cookie })).status,
    401,
  );
  assert.equal((await send('password', { password, newPassword }, { cookie })).status, 200);
  for (const old of [cookie, otherCookie])
    assert.equal((await (await get(old)).json()).admin, false);
  assert.equal((await send('login', { password })).status, 401);
  assert.equal((await send('login', { password: newPassword })).status, 200);
  for (let i = 0; i < 5; i++) assert.equal((await send('login', { password: '' })).status, 401);
  const limited = await send('login', { password: newPassword });
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
});

test('transactions roll back, restart does not reimport, and backups restore data without credentials', (t) => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'sites-restore-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const seed = path.join(dir, 'source.json');
  fs.writeFileSync(seed, JSON.stringify(legacy));
  let db = openStore(dir, seed);
  const data = db.read(true);
  assert.throws(() => db.save({ ...data, sections: [data.sections[0], data.sections[0]] }, 1));
  assert.deepEqual(db.read(true), data);
  data.sections.reverse();
  data.sections[0].private = false;
  assert.ok(db.save(data, 1));
  db.setPassword(null, 'opaque');
  db.addSession('expired', Date.now() - 1);
  assert.equal(db.sessionExpiry('expired'), undefined);
  db.close();
  fs.unlinkSync(seed);
  db = openStore(dir, seed);
  assert.deepEqual(db.read(true).sections, data.sections);
  assert.equal(db.read(false).sections.length, 1);
  for (let n = 1; n <= 16; n++) db.backup(new Date(Date.UTC(2026, 0, n)));
  db.close();
  const backups = fs.readdirSync(path.join(dir, 'backups')).sort();
  assert.equal(backups.length, 14);
  const restore = openStore(path.join(dir, 'restore'), path.join(dir, 'backups', backups.at(-1)!));
  assert.deepEqual(restore.read(true).sections, data.sections);
  assert.equal(restore.passwordHash(), null);
  restore.close();
});

test('the browser rejects ambiguous or private visitor data before display', () => {
  const sections = legacy.sections.map((section) => ({ ...section, private: true }));
  const payload = { sections, searchEngines: legacy.searchEngines };
  assert.throws(() => parseBoard(payload));
  assert.throws(() => parseBoard({ ...payload, admin: false }));
  assert.throws(() => parseBoard({ ...payload, admin: 'false' }));
  assert.throws(() => parseBoard({ ...payload, admin: true, sections: [null] }));
  assert.deepEqual(parseBoard({ ...payload, admin: true }).sections, sections);
});

test('new databases start empty with no preset password or imported links', async (t) => {
  const directory = fs.mkdtempSync(path.join(tmpdir(), 'sites-initial-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const store = openStore(directory);
  t.after(() => store.close());
  assert.deepEqual(store.read(false).sections, []);
  assert.equal(store.read(false).needsSetup, true);
  assert.equal(store.passwordHash(), null);
  assert.ok(store.read(false).searchEngines.length);
});
