import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { createServer } from '../../src/server/app.ts';

const legacy = {
  sections: [
    {
      id: 'work',
      name: '项目',
      links: [{ id: 'doc', name: '项目文档', url: 'https://example.com/doc', desc: '测试备注' }],
    },
    {
      id: 'news',
      name: '新闻',
      links: [{ id: 'news-1', name: '今日要闻', url: 'https://example.org/', desc: '速览' }],
    },
  ],
  searchEngines: [{ id: 'bing', name: '必应', url: 'https://www.bing.com/search?q={query}' }],
};

async function fixture() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sites-collection-'));
  const importFile = path.join(directory, 'source.json');
  fs.writeFileSync(importFile, JSON.stringify(legacy));
  const server = createServer({ directory, importFile });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing TCP listener');
  const url = 'http://127.0.0.1:' + address.port;
  const codeFile = path.join(directory, 'setup-code.txt');
  const code = fs.readFileSync(codeFile, 'utf8').trim();
  async function close() {
    const stopped = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await stopped;
    fs.rmSync(directory, { recursive: true, force: true });
  }
  return { directory, importFile, url, codeFile, code, close };
}

export { fixture, legacy };
