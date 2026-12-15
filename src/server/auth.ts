import type { SessionAction } from '../shared/api.ts';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Store } from './db/store.ts';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { hashPassword, verifyPassword } from './password.ts';
import { reject } from './http.ts';

const RETRY_WINDOW = 10 * 60 * 1000;
const MAX_FAILURES = 5;
const SESSION_SECONDS = 7 * 24 * 60 * 60;
const digest = (value: string) => createHash('sha256').update(value).digest('hex');

function validSetupCode(file: string, code: unknown) {
  if (typeof code !== 'string' || !code.trim()) return false;
  const expected = fs.readFileSync(file, 'utf8').trim();
  return timingSafeEqual(Buffer.from(digest(expected)), Buffer.from(digest(code.trim())));
}

export type Auth = ReturnType<typeof makeAuth>;
export function makeAuth(store: Store, directory: string, secure: boolean) {
  const codeFile = path.join(directory, 'setup-code.txt');
  if (!store.passwordHash() && !fs.existsSync(codeFile)) {
    fs.writeFileSync(codeFile, randomBytes(16).toString('hex') + '\n', { flag: 'wx', mode: 0o600 });
  }
  const name = secure ? '__Host-sites_session' : 'sites_session';
  const cookie = (token: string, seconds: number) =>
    `${name}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${secure ? '; Secure' : ''}`;
  function session(req: IncomingMessage) {
    const raw = (req.headers.cookie || '')
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(name + '='));
    if (!raw) return null;
    const key = digest(raw.slice(name.length + 1));
    const expiresAt = store.sessionExpiry(key);
    return expiresAt ? { key, expiresAt } : null;
  }

  // This service has one administrator and only listens on loopback. Limit the
  // total work an unauthenticated caller can cause, even through a proxy.
  let checking = false;
  let failures: number[] = [];
  async function authenticate(
    action: SessionAction,
    req: IncomingMessage,
    res: ServerResponse,
    body: Record<string, unknown>,
  ) {
    const current = session(req);
    if (action === 'logout') {
      if (current) store.logout(current.key);
      res.setHeader('Set-Cookie', cookie('', 0));
      return;
    }
    const previous = store.passwordHash();
    if (action === 'password' && !current) reject(401, 'loginRequired');
    if (action === 'setup' && previous) reject(409, 'alreadySet');
    if (action !== 'setup' && !previous) reject(409, 'setupRequired');
    const changing = action !== 'login';
    if (
      changing &&
      (typeof body.newPassword !== 'string' ||
        body.newPassword.trim().length < 12 ||
        body.newPassword.length > 256)
    ) {
      reject(400, 'passwordLength');
    }
    failures = failures.filter((time) => Date.now() - time < RETRY_WINDOW);
    if (checking || failures.length >= MAX_FAILURES) {
      const wait = checking ? 1 : Math.ceil((failures[0] + RETRY_WINDOW - Date.now()) / 1000);
      res.setHeader('Retry-After', String(wait));
      reject(429, checking ? 'checking' : 'rateLimit');
    }

    checking = true;
    try {
      const setup = action === 'setup';
      const valid = setup
        ? validSetupCode(codeFile, body.code)
        : await verifyPassword(body.password, previous);
      if (!valid) {
        failures.push(Date.now());
        reject(401, setup ? 'incorrectCode' : 'incorrectPassword');
      }
      const next =
        changing && typeof body.newPassword === 'string'
          ? await hashPassword(body.newPassword)
          : null;
      if (action === 'password' && !session(req)) reject(401, 'sessionExpired');
      if (next !== null && !store.setPassword(previous, next)) reject(409, 'passwordChanged');
      if (setup) fs.rmSync(codeFile, { force: true });
      failures = [];
      if (current) store.logout(current.key);
      const token = randomBytes(32).toString('base64url');
      store.addSession(digest(token), Date.now() + SESSION_SECONDS * 1000);
      res.setHeader('Set-Cookie', cookie(token, SESSION_SECONDS));
    } finally {
      checking = false;
    }
  }

  return { session, authenticate };
}
