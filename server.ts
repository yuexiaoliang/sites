#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from './src/server/app.ts';

if (!fs.existsSync(new URL('./dist/client/index.html', import.meta.url)))
  throw new Error('请先运行 npm run build 构建前端');
process.umask(0o077);
const host = '127.0.0.1';
const port = Number(process.env.PORT ?? 38471);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('PORT 应为 1 到 65535 之间的整数');

const directory = path.resolve(process.env.DATA_DIR || path.join(import.meta.dirname, '.local'));
const legacy = path.join(import.meta.dirname, 'data.json');
const importFile =
  process.env.IMPORT_FILE || (!process.env.DATA_DIR && fs.existsSync(legacy) ? legacy : null);
const siteOrigin = process.env.SITE_ORIGIN;

const server = createServer({ directory, importFile, siteOrigin });
server.listen(port, host, () => {
  console.log('网址导航', siteOrigin || `http://${host}:${port}/`);
  console.log('SQLite 数据目录', directory);
  const codeFile = path.join(directory, 'setup-code.txt');
  if (fs.existsSync(codeFile)) console.log('首次设置管理员密码需要读取本机文件', codeFile);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close());
}
