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
  if (!auth.session(req)) return send(res, 401, { error: '请先登录' });
  const match = /^"([1-9]\d{0,14})"$/.exec(req.headers['if-match'] ?? '');
  if (!match) return send(res, 428, { error: '缺少版本号，请重新加载' });
  const data = await readJson(req, MAX_COLLECTION_BYTES);
  validateCollection(data);
  // Re-check after reading the body in case the session was revoked mid-request.
  if (!auth.session(req)) return send(res, 401, { error: '请重新登录' });
  const version = Number(match[1]);
  store.backup();
  if (!store.save(data, version))
    return send(res, 412, { error: '其他页面已更新收藏，本次修改未覆盖新版本' });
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
    return send(res, 404, { error: '未找到资源' });
  }
  if (route === '/api/data' && req.method === 'PUT') return putCollection(req, res, store, auth);
  const action = sessions.get(route);
  if (req.method === 'POST' && action) return manageSession(req, res, action, auth);
  reject(405, '不支持此操作');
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
