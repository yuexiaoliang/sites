import type { SearchEngine } from './collection.ts';
export const defaults: SearchEngine[] = [
  { id: 'google', name: 'Google', url: 'https://www.google.com/search?q={query}' },
  { id: 'bing', name: 'Bing', url: 'https://www.bing.com/search?q={query}' },
  { id: 'baidu', name: '百度', url: 'https://www.baidu.com/s?wd={query}' },
  { id: 'duckduckgo', name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q={query}' },
];

export function parseInput(value: string, filtering?: boolean) {
  const raw = String(value || '');
  filtering ??= raw.startsWith('/');
  return { filtering, query: (filtering ? raw.slice(1) : raw).trim() };
}

export function validateEngine(engine: Pick<SearchEngine, 'name' | 'url'>) {
  const name = String(engine?.name || '').trim(),
    url = String(engine?.url || '').trim();
  if (!name) throw new Error('请填写搜索引擎名称');
  if (name.length > 80) throw new Error('名称最多 80 个字');
  if (!url.includes('{query}')) throw new Error('请用 {query} 标记网址中的搜索词');
  try {
    const parsed = new URL(url.replaceAll('{query}', 'example'));
    if (
      !/^https?:\/\//i.test(url) ||
      !['http:', 'https:'].includes(parsed.protocol) ||
      parsed.username ||
      parsed.password ||
      url.length > 8192 ||
      /[\r\n]/.test(url)
    )
      throw new Error();
  } catch {
    throw new Error('请填写完整的 http 或 https 搜索网址');
  }
  return { name, url };
}

export function normalizeEngines(value?: unknown): SearchEngine[] {
  const ids = new Set<string>(),
    engines: SearchEngine[] = [];
  for (const entry of Array.isArray(value) ? value : []) {
    try {
      if (
        typeof entry.id !== 'string' ||
        !entry.id ||
        entry.id === '__manage__' ||
        ids.has(entry.id)
      )
        continue;
      const engine = validateEngine(entry);
      ids.add(entry.id);
      engines.push({ id: entry.id, ...engine });
    } catch {
      /* Ignore invalid entries when loading a hand-edited file. */
    }
  }
  return engines.length ? engines : defaults.map((engine) => ({ ...engine }));
}

export function buildUrl(engine: Pick<SearchEngine, 'name' | 'url'>, query: string) {
  const { url } = validateEngine(engine);
  return new URL(url.replaceAll('{query}', encodeURIComponent(query))).href;
}
