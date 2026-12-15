import type { BoardResponse, SessionAction } from '../shared/api.ts';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Store } from './db/store.ts';
import type { Auth } from './auth.ts';
import { validateCollection } from '../shared/collection.ts';
import { readJson, send, reject } from './http.ts';

const MAX_COLLECTION_BYTES = 2 * 1024 * 1024;
const MAX_CREDENTIAL_BYTES = 4096;
const sessions = new Map<string, SessionAction>([
  ['/api/setup', 'setup'],
  ['/api/login', 'login'],
  ['/api/logout', 'logout'],
  ['/api/password', 'password'],
]);

function getCollection(req: IncomingMessage, res: ServerResponse, store: Store, auth: Auth) {
  const session = auth.session(req);
  const { version, ...data } = store.read(Boolean(session));
  if (session) res.setHeader('ETag', `"${version}"`);
  return send(res, 200, {
    ...data,
    admin: Boolean(session),
    expiresAt: session?.expiresAt,
  } satisfies BoardResponse);
}

async function putCollection(req: IncomingMessage, res: ServerResponse, store: Store, auth: Auth) {
  if (!auth.session(req)) reject(401, 'loginRequired');
  const match = /^"([1-9]\d{0,14})"$/.exec(req.headers['if-match'] ?? '');
  if (!match) reject(428, 'missingVersion');
  const data = await readJson(req, MAX_COLLECTION_BYTES);
  validateCollection(data);
  // Re-check after reading the body in case the session was revoked mid-request.
  if (!auth.session(req)) reject(401, 'sessionExpired');
  const version = Number(match[1]);
  store.backup();
  if (!store.save(data, version)) reject(412, 'versionConflict');
  res.setHeader('ETag', `"${version + 1}"`);
  return send(res, 200, { ok: true });
}

export function serveApi(
  req: IncomingMessage,
  res: ServerResponse,
  route: string,
  store: Store,
  auth: Auth,
) {
  if (req.method === 'GET' || req.method === 'HEAD') {
    if (route === '/api/health') return send(res, 200, { ok: true });
    if (route === '/api/data') return getCollection(req, res, store, auth);
    reject(404, 'notFound');
  }
  if (route === '/api/data' && req.method === 'PUT') return putCollection(req, res, store, auth);
  const action = sessions.get(route);
  if (req.method === 'POST' && action) return manageSession(req, res, action, auth);
  reject(405, 'unsupportedMethod');
}

async function manageSession(
  req: IncomingMessage,
  res: ServerResponse,
  action: SessionAction,
  auth: Auth,
) {
  const body = await readJson(req, MAX_CREDENTIAL_BYTES);
  await auth.authenticate(action, req, res, body);
  return send(res, 200, { ok: true });
}
