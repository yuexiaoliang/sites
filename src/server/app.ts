import http from 'node:http';
import { cli } from './messages.ts';
import { serveAsset } from './assets.ts';
import { serveApi } from './api.ts';
import { openStore } from './db/store.ts';
import { makeAuth } from './auth.ts';
import { protectRequest, handleError, reject } from './http.ts';

interface ServerOptions {
  directory: string;
  importFile?: string | null;
  siteOrigin?: string;
}
export function createApplication({ directory, importFile, siteOrigin }: ServerOptions) {
  const origin = siteOrigin ? new URL(siteOrigin) : undefined;
  if (origin && (origin.protocol !== 'https:' || origin.origin !== siteOrigin))
    throw new Error(cli.origin);
  const store = openStore(directory, importFile);
  let auth: ReturnType<typeof makeAuth>;
  try {
    auth = makeAuth(store, directory, Boolean(origin));
    store.backup();
  } catch (error) {
    store.close();
    throw error;
  }
  const timer = setInterval(() => {
    try {
      store.backup();
    } catch (error) {
      console.error(cli.backupFailed, error);
    }
  }, 3600000).unref();

  async function handle(req: http.IncomingMessage, res: http.ServerResponse) {
    protectRequest(req, res, origin);
    const route = (req.url ?? '/').split('?')[0];
    if (route.startsWith('/api/')) return serveApi(req, res, route, store, auth);
    if (req.method !== 'GET' && req.method !== 'HEAD') reject(405, 'unsupportedMethod');
    await serveAsset(res, route);
  }
  return {
    handle(req: http.IncomingMessage, res: http.ServerResponse) {
      handle(req, res).catch((error) => handleError(res, error));
    },
    close() {
      clearInterval(timer);
      store.close();
    },
  };
}
export function createServer(options: ServerOptions) {
  const app = createApplication(options);
  const server = http.createServer(app.handle);
  server.once('close', app.close);
  return server;
}
