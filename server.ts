#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { cli } from './src/server/messages.ts';
import { createServer } from './src/server/app.ts';

if (!fs.existsSync(new URL('./dist/client/index.html', import.meta.url)))
  throw new Error(cli.build);
process.umask(0o077);
const host = '127.0.0.1';
const port = Number(process.env.PORT ?? 38471);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(cli.port);

const directory = path.resolve(process.env.DATA_DIR || path.join(import.meta.dirname, '.local'));
const legacy = path.join(import.meta.dirname, 'data.json');
const importFile =
  process.env.IMPORT_FILE || (!process.env.DATA_DIR && fs.existsSync(legacy) ? legacy : null);
const siteOrigin = process.env.SITE_ORIGIN;

const server = createServer({ directory, importFile, siteOrigin });
server.listen(port, host, () => {
  console.log(cli.title, siteOrigin || `http://${host}:${port}/`);
  console.log(cli.directory, directory);
  const codeFile = path.join(directory, 'setup-code.txt');
  if (fs.existsSync(codeFile)) console.log(cli.setup, codeFile);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close());
}
