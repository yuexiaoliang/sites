import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isLocale, preferredLocale } from '../../src/shared/locale.ts';
import { fixture } from '../helpers/collection.ts';

test('language matching honors the preferred supported language and falls back to English', () => {
  assert.equal(preferredLocale(['zh-Hans-CN', 'en']), 'zh-CN');
  assert.equal(preferredLocale(['fr-FR', 'zh-TW']), 'zh-CN');
  assert.equal(preferredLocale(['en-GB', 'zh-CN']), 'en');
  assert.equal(preferredLocale(['ja-JP']), 'en');
  assert.equal(preferredLocale([]), 'en');
  assert.equal(isLocale('constructor'), false);
});

test('concurrent requests receive localized errors with the same code and status', async (t) => {
  const app = await fixture();
  t.after(app.close);
  await Promise.all(
    [
      ['en;q=0.2, zh-CN;q=0.9', 'zh-CN', '未找到资源'],
      ['zh;q=0, en-US', 'en', 'Resource not found.'],
      ['fr,zh-Hans;q=0.8', 'zh-CN', '未找到资源'],
      ['fr-FR', 'en', 'Resource not found.'],
    ].map(async ([accept, language, error]) => {
      const response = await fetch(app.url + '/api/unknown', {
        headers: { 'Accept-Language': accept },
      });
      assert.equal(response.status, 404);
      assert.equal(response.headers.get('content-language'), language);
      assert.match(response.headers.get('vary') ?? '', /Accept-Language/i);
      assert.deepEqual(await response.json(), { code: 'notFound', error });
    }),
  );
});
