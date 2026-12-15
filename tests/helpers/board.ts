import { test as base, expect, type Page, type Locator } from '@playwright/test';
import type { Collection } from '../../src/shared/collection.ts';
import { normalizeEngines } from '../../src/shared/search.ts';
interface CollectionApi {
  saved: Collection;
  writes: Collection[];
  failWrites: boolean;
  holdFirst: boolean;
  releaseFirst: () => void;
}
declare global {
  interface Window {
    openedUrls: string[];
    originalCards: Element[];
    boardMutations: number;
    openedHintId?: string;
  }
}

export async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Expected a visible element: ' + locator.toString());
  return box;
}

function section(id: string, name: string, count: number) {
  return {
    id,
    name,
    private: true,
    links: Array.from({ length: count }, (_, i) => ({
      id: `${id}-${i}`,
      name: `${name} ${i + 1}`,
      url: `https://example.com/${id}/${i}`,
      desc: '',
    })),
  };
}

// Every case gets its own in-memory data and controllable responses. Real HTTP
// authentication and persistence are covered separately by access.spec.js.
export const test = base.extend<{ collectionApi: CollectionApi }>({
  collectionApi: [
    async ({ page }, use) => {
      const collectionApi: CollectionApi = {
        saved: {
          searchEngines: normalizeEngines(),
          sections: [
            section('before', '前面的链接', 24),
            section('target', '正在整理', 6),
            section('after', '后面的链接', 24),
            ...Array.from({ length: 8 }, (_, i) => section(`extra-${i}`, `更多分类 ${i + 1}`, 0)),
          ],
        },
        writes: [],
        failWrites: false,
        holdFirst: false,
        releaseFirst: () => {
          throw new Error('No pending save');
        },
      };
      let version = 1;
      await page.route('**/api/data', async (route) => {
        if (route.request().method() !== 'PUT')
          return route.fulfill({
            json: { ...collectionApi.saved, admin: true },
            headers: { ETag: JSON.stringify(String(version)) },
          });
        const payload = route.request().postDataJSON();
        collectionApi.writes.push(payload);
        if (collectionApi.failWrites)
          return route.fulfill({ status: 500, json: { error: '模拟写入失败' } });
        if (collectionApi.holdFirst && collectionApi.writes.length === 1)
          await new Promise<void>((resolve) => {
            collectionApi.releaseFirst = resolve;
          });
        collectionApi.saved = payload;
        version += 1;
        await route.fulfill({
          json: { ok: true },
          headers: { ETag: JSON.stringify(String(version)) },
        });
      });
      await page.goto('/');
      await expect(page.locator('.group')).toHaveCount(collectionApi.saved.sections.length);
      await use(collectionApi);
    },
    { auto: true },
  ],
});
export { expect };
export async function settled(page: Page) {
  await page.evaluate(async () => {
    await Promise.all(
      document.getAnimations().map((animation) => animation.finished.catch(() => {})),
    );
    await new Promise(requestAnimationFrame);
  });
}
export async function targetPosition(page: Page) {
  await page
    .locator('[data-section-id="target"]')
    .evaluate((node) => node.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await settled(page);
  return page
    .locator('[data-link-id="target-3"]')
    .evaluate((node) => node.getBoundingClientRect().top);
}
export async function expectPosition(page: Page, before: number) {
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await settled(page);
  const after = await page
    .locator('[data-link-id="target-3"]')
    .evaluate((node) => node.getBoundingClientRect().top);
  expect(Math.abs(after - before)).toBeLessThanOrEqual(2);
}
export async function openActions(page: Page, id: string) {
  await page.locator(`[data-action="link-actions"][data-id="${id}"]`).click();
  await expect(page.getByRole('dialog')).toBeVisible();
}
