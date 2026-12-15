import type { Page } from '@playwright/test';
import { test, expect, settled } from '../helpers/board.ts';
async function openEngines(page: Page) {
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.locator('#search-engine').selectOption('__manage__');
  await expect(page.getByRole('heading', { name: '搜索引擎', exact: true })).toBeVisible();
}
async function addEngine(page: Page, name: string, url: string) {
  await openEngines(page);
  await page.getByRole('button', { name: '添加搜索引擎', exact: true }).click();
  await page.getByRole('textbox', { name: '名称', exact: true }).fill(name);
  await page.getByRole('textbox', { name: '搜索网址', exact: true }).fill(url);
}

test('a saved preference for a removed engine falls back to Google without changing the collection', async ({
  page,
  collectionApi,
}) => {
  await page.evaluate(() => localStorage.setItem('nav-engine', 'removed-engine'));
  await page.reload();
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await expect(page.locator('#search-engine')).toHaveValue('google');
  await expect(page.locator('#search-provider-name')).toHaveText('Google');
  expect(collectionApi.writes).toHaveLength(0);
});

test('custom engines preview, save, reload, edit, and encode search words', async ({
  collectionApi,
  page,
}) => {
  const originalSections = structuredClone(collectionApi.saved.sections);
  const template = 'https://example.com/find/{query}?q={query}&lang=zh';
  await addEngine(page, '我的站内搜索', template);
  await expect(page.locator('#engine-preview')).toHaveText(
    `https://example.com/find/${encodeURIComponent('设计灵感')}?q=${encodeURIComponent('设计灵感')}&lang=zh`,
  );
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('#save-state')).toHaveText('已同步');
  const id = await page.locator('#search-engine').inputValue();
  expect(collectionApi.saved.searchEngines.find((entry) => entry.id === id)).toMatchObject({
    name: '我的站内搜索',
    url: template,
  });
  expect(collectionApi.saved.sections).toEqual(originalSections);
  await page.reload();
  await expect(page.locator('#search-engine')).toHaveValue(id);
  await expect(page.locator('#search-provider-name')).toHaveText('我的站内搜索');
  await page.evaluate(() => {
    window.openedUrls = [];
    window.open = (url) => {
      window.openedUrls.push(String(url));
      return null;
    };
  });
  const query = '中文 & /?#🙂';
  await page.locator('#search').fill(query);
  await page.locator('#search').press('Enter');
  expect(await page.evaluate(() => window.openedUrls.at(-1))).toBe(
    template.replaceAll('{query}', encodeURIComponent(query)),
  );
  await openEngines(page);
  await page.getByRole('button', { name: '编辑搜索引擎 我的站内搜索', exact: true }).click();
  await page.getByRole('textbox', { name: '名称', exact: true }).fill('新的搜索名称');
  await page
    .getByRole('textbox', { name: '搜索网址', exact: true })
    .fill('https://example.org/search?word={query}');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await expect(page.locator('#search-provider-name')).toHaveText('新的搜索名称');
  await page.reload();
  await expect(page.locator('#search-engine')).toHaveValue(id);
  expect(collectionApi.saved.searchEngines.find((entry) => entry.id === id)?.url).toBe(
    'https://example.org/search?word={query}',
  );
});

test('custom engine validation and cancel keep invalid templates out of saved data', async ({
  collectionApi,
  page,
}) => {
  await addEngine(page, '示例搜索', 'https://example.com/search');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.locator('#editor-error')).toContainText('{query}');
  await expect(page.getByRole('textbox', { name: '搜索网址' })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await page.getByRole('textbox', { name: '搜索网址' }).fill('javascript:alert("{query}")');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.locator('#editor-error')).toContainText('http 或 https');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('#search-engine option')).toHaveText([
    'Google',
    'Bing',
    '管理搜索引擎…',
  ]);
  expect(collectionApi.writes).toHaveLength(0);
});

test('deleting the selected engine falls back safely and undo restores its configuration', async ({
  collectionApi,
  page,
}) => {
  await addEngine(page, '临时搜索', 'https://example.com/?q={query}');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('#save-state')).toHaveText('已同步');
  const id = await page.locator('#search-engine').inputValue();
  await openEngines(page);
  await page.getByRole('button', { name: '编辑搜索引擎 临时搜索', exact: true }).click();
  await page.getByRole('button', { name: '删除', exact: true }).click();
  await expect(page.locator('#search-engine')).toHaveValue('google');
  await expect(page.locator('#save-state')).toHaveText('已同步');
  expect(collectionApi.saved.searchEngines.some((entry) => entry.id === id)).toBe(false);
  await page
    .getByRole('button', { name: '撤销', exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await expect(page.locator(`#search-engine option[value="${id}"]`)).toHaveCount(1);
  await expect(page.locator('#save-state')).toHaveText('已同步');
  expect(collectionApi.saved.searchEngines.some((entry) => entry.id === id)).toBe(true);
  await page.reload();
  await page.locator('#search-engine').selectOption(id);
  await expect(page.locator('#search-provider-name')).toHaveText('临时搜索');
});

test('the last engine is retained and a short mobile editor keeps save reachable', async ({
  collectionApi,
  page,
}) => {
  collectionApi.saved.searchEngines = [
    { id: 'only-engine', name: '唯一搜索', url: 'https://example.com/?q={query}' },
  ];
  await page.reload();
  await page.setViewportSize({ width: 320, height: 568 });
  await openEngines(page);
  await page.getByRole('button', { name: '编辑搜索引擎 唯一搜索', exact: true }).click();
  await page.setViewportSize({ width: 320, height: 340 });
  await settled(page);
  await expect(page.getByRole('button', { name: '删除', exact: true })).toBeDisabled();
  const geometry = await page.locator('#editor-footer button[type="submit"]').evaluate((node) => ({
    bottom: node.getBoundingClientRect().bottom,
    height: innerHeight,
    overflow: document.documentElement.scrollWidth > innerWidth,
  }));
  expect(geometry.bottom).toBeLessThanOrEqual(geometry.height);
  expect(geometry.overflow).toBe(false);
  await page.keyboard.press('Escape');
  expect(collectionApi.writes).toHaveLength(0);
});
