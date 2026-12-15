import type { Collection } from '../../src/shared/collection.ts';
import { test, expect } from '@playwright/test';
const origin = 'http://bookmarks.example.test';
test('adding a link over HTTP saves it and keeps it after reload', async ({ page, baseURL }) => {
  let saved: Pick<Collection, 'sections'> = {
    sections: [{ id: 'existing-section', name: '收藏', private: true, links: [] }],
  };
  const writes: (typeof saved)[] = [];
  await page.route(`${origin}/**`, async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === '/api/data') {
      if (request.method() === 'PUT') {
        saved = request.postDataJSON();
        writes.push(saved);
        return route.fulfill({ json: { ok: true } });
      }
      return route.fulfill({ json: { ...saved, admin: true }, headers: { ETag: '"1"' } });
    }
    // Serve the same client at an insecure test origin to exercise the UUID fallback.
    const response = await route.fetch({ url: new URL(pathname, baseURL).href });
    return route.fulfill({ response });
  });

  await page.goto(origin);
  expect(await page.evaluate(() => window.isSecureContext)).toBe(false);
  await expect(page.locator('.group')).toHaveCount(1);
  await page.getByRole('button', { name: '在 收藏 添加链接', exact: true }).click();
  await page.getByRole('textbox', { name: '名称', exact: true }).fill('HTTP 新链接');
  await page.getByRole('textbox', { name: '网址', exact: true }).fill('https://example.com/new');
  await page.getByRole('button', { name: '保存', exact: true }).click();

  await expect(page.getByRole('link', { name: '访问 HTTP 新链接', exact: true })).toBeVisible({
    timeout: 3000,
  });
  await expect(page.locator('#save-state')).toHaveText('已同步');
  expect(writes).toHaveLength(1);
  expect(saved.sections[0].links[0]).toMatchObject({
    name: 'HTTP 新链接',
    url: 'https://example.com/new',
  });
  expect(saved.sections[0].links[0].id).toMatch(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
  await page.reload();
  await expect(page.getByRole('link', { name: '访问 HTTP 新链接', exact: true })).toBeVisible();
});
