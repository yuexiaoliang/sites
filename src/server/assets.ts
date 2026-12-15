import type { ServerResponse } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { send } from './http.ts';

const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  webmanifest: 'application/manifest+json',
};

// Index only built assets. No request path is passed to the filesystem.
type AssetMap = Map<string, { url: URL; type: string }>;
async function collectAssets(directory: URL, prefix: string, files: AssetMap) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
    const name = prefix + entry.name;
    if (entry.isDirectory()) {
      await collectAssets(new URL(entry.name + '/', directory), name + '/', files);
      continue;
    }
    const type = TYPES[entry.name.split('.').at(-1) ?? ''];
    if (!entry.isFile() || typeof type !== 'string') continue;
    files.set(name, { url: new URL(entry.name, directory), type });
  }
}
async function indexAssets() {
  const files: AssetMap = new Map();
  await collectAssets(new URL('../../dist/client/', import.meta.url), '/', files);
  return files;
}
let manifest: Promise<AssetMap> | undefined;

export async function serveAsset(res: ServerResponse, route: string) {
  // A newly built index can refer to new content-hashed JS and CSS files.
  if (route === '/' || route === '/index.html') manifest = undefined;
  manifest ??= indexAssets().catch((error: NodeJS.ErrnoException): AssetMap => {
    if (error.code === 'ENOENT') return new Map();
    throw error;
  });
  const assets = await manifest;
  const asset = assets.get(route === '/' ? '/index.html' : route);
  if (!asset) return send(res, 404, { error: '未找到资源' });
  const content = await readFile(asset.url);
  res.writeHead(200, { 'Content-Type': asset.type, 'Content-Length': content.length });
  res.end(content);
}
