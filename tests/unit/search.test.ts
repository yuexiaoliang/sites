import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseInput, normalizeEngines, buildUrl } from '../../src/shared/search.ts';
import { validateCollection } from '../../src/shared/collection.ts';
import { importData } from '../../src/server/db/import.ts';
test('only an initial slash selects filtering and templates encode every placeholder', () => {
  assert.deepEqual(parseInput('/  收藏  '), { filtering: true, query: '收藏' });
  assert.deepEqual(parseInput('/'), { filtering: true, query: '' });
  assert.deepEqual(parseInput('https://example.com/path'), {
    filtering: false,
    query: 'https://example.com/path',
  });
  assert.deepEqual(parseInput('普通搜索'), { filtering: false, query: '普通搜索' });
  const query = '中文 & /?#🙂';
  assert.deepEqual(
    buildUrl({ name: '示例', url: 'https://example.com/find/{query}?q={query}&lang=zh' }, query),
    `https://example.com/find/${encodeURIComponent(query)}?q=${encodeURIComponent(query)}&lang=zh`,
  );
});
test('server validation accepts old data and rejects unusable or ambiguous search engines', () => {
  const valid = { id: 'custom', name: '示例', url: 'https://example.com/?q={query}' };
  assert.deepEqual(importData(null).searchEngines, normalizeEngines());
  assert.doesNotThrow(() => validateCollection({ sections: [], searchEngines: [valid] }));
  for (const searchEngines of [
    [],
    [valid, valid],
    [{ ...valid, id: '__manage__' }],
    [{ ...valid, url: 'https://example.com/' }],
    [{ ...valid, url: 'javascript:alert("{query}")' }],
    [{ ...valid, url: 'data:text/html,{query}' }],
  ]) {
    assert.throws(() => validateCollection({ sections: [], searchEngines }));
  }
  assert.deepEqual(normalizeEngines([{ ...valid, url: 'javascript:{query}' }]), normalizeEngines());
});
