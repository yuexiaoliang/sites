import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { fixture, legacy } from '../helpers/collection.ts';
import { parseBoard } from '../../src/shared/api.ts';
import { LINK_NAME_LIMIT } from '../../src/shared/collection.ts';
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
  const mixed = {
    ...sections[0],
    private: false,
    links: [{ ...sections[0].links[0], private: true }],
  };
  assert.throws(() => parseBoard({ ...payload, admin: false, sections: [mixed] }), {
    code: 'privateResponse',
  });
});

test('new databases start empty with no preset password or imported links', async (t) => {
  const directory = fs.mkdtempSync(path.join(tmpdir(), 'sites-initial-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const store = openStore(directory);
  t.after(() => store.close());
  assert.deepEqual(store.read(false).sections, []);
  assert.equal(store.read(false).needsSetup, true);
  assert.equal(store.passwordHash(), null);
  assert.deepEqual(
    store.read(false).searchEngines.map(({ id }) => id),
    ['google', 'bing'],
  );
});

test('article layouts and long titles are validated before a board is saved', async (t) => {
  const { get, send, setup } = await start(t);
  const cookie = await setup();
  const data = parseBoard(await (await get(cookie)).json());
  const headers = { cookie, 'If-Match': '"1"' };
  const [section] = data.sections;
  const [link] = section.links;
  for (const layout of ['article', true, null]) {
    const invalid = { ...data, sections: [{ ...section, layout }] };
    assert.equal((await send('data', invalid, headers)).status, 400);
    assert.throws(() => parseBoard(invalid), { code: 'sectionLayout' });
  }
  section.layout = 'articles';
  link.name = '文'.repeat(LINK_NAME_LIMIT + 1);
  assert.equal((await send('data', data, headers)).status, 400);
  link.name = link.name.slice(1);
  assert.equal((await send('data', data, headers)).status, 200);
  assert.deepEqual(parseBoard(await (await get(cookie)).json()).sections, data.sections);
  assert.deepEqual((await (await get()).json()).sections, []);
});

test('v3 upgrade keeps existing cards and visibility, article lists survive restart and restore', (t) => {
  const directory = fs.mkdtempSync(path.join(tmpdir(), 'sites-articles-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const old = new DatabaseSync(path.join(directory, 'sites.sqlite'));
  try {
    for (const file of ['schema.sql', '002-link-sharing.sql', '003-link-privacy.sql'])
      old.exec(fs.readFileSync(new URL('../../src/server/db/' + file, import.meta.url), 'utf8'));
    old.exec(`
      INSERT INTO sections VALUES ('s','Reading',1,0), ('p','Sites',0,1);
      INSERT INTO links VALUES ('one','s','One','https://example.org/1','First',0,1,0),
        ('two','s','Two','https://example.org/2','Second',1,0,0),
        ('three','p','Three','https://example.org/3','Third',0,0,1);
      INSERT INTO engines VALUES ('custom','Search','https://example.org/?q={query}',0);
    `);
  } finally {
    old.close();
  }
  const store = openStore(directory);
  const board = store.read(true);
  const guest = store.read().sections;
  try {
    assert.ok(board.sections.every((section) => section.layout === undefined));
    assert.deepEqual(
      guest.map((s) => s.links.map((l) => l.id)),
      [['one'], []],
    );
    board.sections[0].layout = 'articles';
    board.sections[0].links[0].name = 'Long title '.repeat(30);
    assert.ok(store.save(board, board.version));
    store.backup(new Date('2026-10-03T12:00:00Z'));
  } finally {
    store.close();
  }
  for (const copy of [
    openStore(directory),
    openStore(path.join(directory, 'copy'), path.join(directory, 'backups', '2026-10-03.json')),
  ]) {
    t.after(() => copy.close());
    assert.deepEqual(copy.read(true).sections, board.sections);
    assert.deepEqual(copy.read().sections, [
      {
        ...guest[0],
        layout: 'articles',
        links: [{ ...guest[0].links[0], name: board.sections[0].links[0].name }],
      },
      guest[1],
    ]);
  }
});

test('guest API returns the original heading and only explicitly shared links with their notes', async (t) => {
  const { get, send, setup } = await start(t);
  const cookie = await setup();
  const admin = parseBoard(await (await get(cookie)).json());
  const first = admin.sections[0];
  const [link] = first.links;
  const other = {
    id: 'sibling',
    name: 'Private sibling',
    url: 'https://hidden.example.org/',
    desc: 'Private note',
  };
  first.links.unshift(other);
  const published = { ...link };
  link.shared = true;
  const publicSection = { id: 'public', name: 'Public', private: false, links: [] };
  admin.sections.push(publicSection);
  const headers = { cookie, 'If-Match': '"1"' };
  assert.equal((await send('data', admin, { 'If-Match': '"1"' })).status, 401);
  for (const shared of ['true', 1, null, {}]) {
    const invalid = { ...admin, sections: [{ ...first, links: [{ ...link, shared }] }] };
    assert.equal((await send('data', invalid, headers)).status, 400);
  }
  assert.equal((await send('data', admin, headers)).status, 200);
  const response = await get();
  assert.equal(response.headers.get('etag'), null);
  const guest = await response.json();
  assert.deepEqual(guest.sections, [
    { id: first.id, name: first.name, private: false, links: [published] },
    publicSection,
  ]);
  assert.deepEqual(parseBoard(guest).sections, guest.sections);
  assert.deepEqual((await (await get(cookie)).json()).sections, admin.sections);
  delete link.shared;
  assert.equal((await send('data', admin, headers)).status, 412);
  assert.equal((await send('data', admin, { cookie, 'If-Match': '"2"' })).status, 200);
  assert.deepEqual((await (await get()).json()).sections, [publicSection]);
});

test('public sections exclude private links and notes from visitor responses, even for the last link', async (t) => {
  const { get, send, setup } = await start(t);
  const cookie = await setup();
  const admin = parseBoard(await (await get(cookie)).json());
  const [section, other] = admin.sections;
  section.private = false;
  const [hidden] = section.links;
  hidden.private = true;
  const visible = other.links.pop()!;
  section.links.push(visible);
  const headers = { cookie, 'If-Match': '"1"' };
  for (const invalid of [
    { private: 'true' },
    { private: 1 },
    { private: null },
    { shared: true },
  ]) {
    const data = { ...admin, sections: [{ ...section, links: [{ ...hidden, ...invalid }] }] };
    assert.equal((await send('data', data, headers)).status, 400);
  }
  assert.equal((await send('data', admin, headers)).status, 200);
  assert.deepEqual((await (await get(cookie)).json()).sections, admin.sections);
  const guest = await (await get()).json();
  assert.deepEqual(guest.sections, [{ ...section, links: [visible] }]);
  for (const value of [hidden.name, hidden.url, hidden.desc!])
    assert.equal(JSON.stringify(guest).includes(value), false);

  visible.private = true;
  assert.equal((await send('data', admin, { cookie, 'If-Match': '"2"' })).status, 200);
  assert.deepEqual((await (await get()).json()).sections, [{ ...section, links: [] }]);
});

test('v2 upgrade preserves existing shares and restores private links from backup', (t) => {
  const directory = fs.mkdtempSync(path.join(tmpdir(), 'sites-upgrade-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const old = new DatabaseSync(path.join(directory, 'sites.sqlite'));
  try {
    for (const file of ['schema.sql', '002-link-sharing.sql'])
      old.exec(fs.readFileSync(new URL('../../src/server/db/' + file, import.meta.url), 'utf8'));
    old.exec(`
      INSERT INTO sections VALUES ('s','Private',1,0), ('p','Public',0,1);
      INSERT INTO links VALUES ('one','s','One','https://example.com/1','First',0,1),
        ('two','p','Two','https://example.com/2','Second',0,0);
      INSERT INTO engines VALUES ('custom','Search','https://example.org/?q={query}',0);
    `);
  } finally {
    old.close();
  }
  const db = openStore(directory);
  const board = db.read(true);
  const guest = db.read().sections;
  try {
    assert.equal(board.sections[0].links[0].shared, true);
    assert.deepEqual(
      guest.map((s) => s.links.map((l) => l.id)),
      [['one'], ['two']],
    );
    board.sections[1].links[0].private = true;
    assert.equal(db.save(board, board.version), true);
    db.backup(new Date('2026-10-02T12:00:00Z'));
  } finally {
    db.close();
  }
  for (const store of [
    openStore(directory),
    openStore(path.join(directory, 'copy'), path.join(directory, 'backups', '2026-10-02.json')),
  ]) {
    t.after(() => store.close());
    assert.deepEqual(store.read(true).sections, board.sections);
    assert.deepEqual(store.read().sections, [guest[0], { ...guest[1], links: [] }]);
  }
});

test('v1 migration preserves data, sessions and version, then shares survive restart and backup restore', (t) => {
  const directory = fs.mkdtempSync(path.join(tmpdir(), 'sites-migrate-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const filename = path.join(directory, 'sites.sqlite');
  const old = new DatabaseSync(filename);
  const expiry = Date.now() + 60000;
  try {
    old.exec(fs.readFileSync(new URL('../../src/server/db/schema.sql', import.meta.url), 'utf8'));
    old.exec(`
      UPDATE settings SET version = 7, password_hash = 'example';
      INSERT INTO sections VALUES ('s','Private',1,0),('p','Public',0,1);
      INSERT INTO links VALUES ('one','s','One','https://example.com/1','First',0),
        ('two','s','Two','https://example.com/2','Second',1), ('three','p','Three','https://example.com/3','Third',0);
      INSERT INTO engines VALUES ('custom','Search','https://example.org/?q={query}',0);
    `);
    old.prepare("INSERT INTO sessions VALUES ('active', ?)").run(expiry);
    assert.equal(old.prepare('PRAGMA user_version').get()?.user_version, 1);
  } finally {
    old.close();
  }

  let db = openStore(directory);
  const board = db.read(true);
  assert.equal(board.version, 7);
  assert.equal(db.passwordHash(), 'example');
  assert.equal(db.sessionExpiry('active'), expiry);
  assert.equal(board.searchEngines[0].id, 'custom');
  assert.deepEqual(db.read(false).sections, [board.sections[1]]);
  const selected = board.sections[0].links[1];
  const visitorLink = { ...selected };
  selected.shared = true;
  assert.equal(db.save(board, 7), true);
  db.close();

  db = openStore(directory);
  try {
    assert.deepEqual(db.read(true).sections, board.sections);
    assert.deepEqual(db.read(false).sections[0].links, [visitorLink]);
    db.backup(new Date('2026-10-01T12:00:00Z'));
  } finally {
    db.close();
  }
  const restored = openStore(
    path.join(directory, 'copy'),
    path.join(directory, 'backups', '2026-10-01.json'),
  );
  try {
    assert.deepEqual(restored.read(true).sections, board.sections);
    assert.deepEqual(restored.read(false).sections, [
      { ...board.sections[0], private: false, links: [visitorLink] },
      board.sections[1],
    ]);
    assert.equal(restored.passwordHash(), null);
    assert.equal(restored.sessionExpiry('active'), undefined);
    board.sections[0].private = false;
    assert.equal(restored.save(board, 1), true);
    const visible = restored.read(true);
    assert.equal(visible.sections[0].links[1].shared, undefined);
    visible.sections[0].private = true;
    assert.equal(restored.save(visible, 2), true);
    assert.deepEqual(restored.read(false).sections, [board.sections[1]]);
  } finally {
    restored.close();
  }
});
