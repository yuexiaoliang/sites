import type { Page } from '@playwright/test';
import { boxOf, test, expect, settled } from '../helpers/board.ts';
async function pickSection(page: Page, id: string) {
  await page
    .locator(`[data-section-id="${id}"]`)
    .evaluate((node) => node.scrollIntoView({ block: 'start', behavior: 'instant' }));
  const handle = await boxOf(page.locator(`[data-section-grip="${id}"]`));
  const point = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 };
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + 8, point.y + 4, { steps: 2 });
  await expect(page.getByRole('list', { name: '板块拖拽排序' })).toBeVisible();
  return { x: point.x + 8, y: point.y + 4, scrollY: await page.evaluate(() => scrollY) };
}

test('section pickup immediately carries the chosen name and commits only on release', async ({
  collectionApi,
  page,
}) => {
  const original = collectionApi.saved.sections.map((s) => s.id);
  const pointer = await pickSection(page, 'target');
  const popup = page.getByRole('list', { name: '板块拖拽排序' });
  await expect(popup.locator('.section-sorter__row')).toHaveCount(original.length);
  await expect(popup.locator('.link-card,input,button')).toHaveCount(0);
  await expect(page.locator('.section-sorter__ghost')).toHaveText('正在整理');
  const ghost = await boxOf(page.locator('.section-sorter__ghost'));
  expect(Math.abs(ghost.y + ghost.height / 2 - pointer.y)).toBeLessThan(3);
  expect(collectionApi.writes).toHaveLength(0);
  const destination = await boxOf(popup.locator('[data-sort-section="after"]'));
  await page.mouse.move(
    destination.x + destination.width / 2,
    destination.y + destination.height / 2,
    { steps: 8 },
  );
  await settled(page);
  const draft = await popup.locator('.section-sorter__row').evaluateAll((rows) =>
    rows
      .map((row) => ({ id: row.dataset.sortSection, top: row.getBoundingClientRect().top }))
      .sort((a, b) => a.top - b.top)
      .map((row) => row.id),
  );
  expect(draft.slice(0, 3)).toEqual(['before', 'after', 'target']);
  expect(
    await page
      .locator('#main > .group')
      .evaluateAll((rows) => rows.map((row) => row.dataset.sectionId)),
  ).toEqual(original);
  expect(collectionApi.writes).toHaveLength(0);
  expect(await page.evaluate(() => scrollY)).toBe(pointer.scrollY);
  await page.mouse.up();
  await expect(popup).toHaveCount(0);
  await expect(page.locator('#main > .group').nth(2)).toHaveAttribute('data-section-id', 'target');
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await expect(page.locator('[data-section-grip="target"]')).toBeFocused();
  await expect
    .poll(() =>
      page.locator('[data-section-id="target"] .group__head').evaluate((node) => {
        const r = node.getBoundingClientRect();
        return r.top >= 60 && r.bottom <= innerHeight - 65;
      }),
    )
    .toBe(true);
  expect(collectionApi.saved.sections.map((s) => s.id).slice(0, 3)).toEqual([
    'before',
    'after',
    'target',
  ]);
  await page.reload();
  await expect(page.locator('#main > .group').nth(2)).toHaveAttribute('data-section-id', 'target');
});

test('Escape discards section previews and restores the original view', async ({
  collectionApi,
  page,
}) => {
  const original = collectionApi.saved.sections.map((s) => s.id);
  const pointer = await pickSection(page, 'before');
  const destination = await boxOf(page.locator('[data-sort-section="after"]'));
  await page.mouse.move(
    destination.x + destination.width / 2,
    destination.y + destination.height / 2,
    { steps: 8 },
  );
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(
    page.locator('.section-sorter,.section-sorter__ghost,.section-sorter-shield'),
  ).toHaveCount(0);
  expect(collectionApi.writes).toHaveLength(0);
  expect(
    await page
      .locator('#main > .group')
      .evaluateAll((rows) => rows.map((row) => row.dataset.sectionId)),
  ).toEqual(original);
  expect(await page.evaluate(() => scrollY)).toBe(pointer.scrollY);
  await expect(page.locator('[data-section-grip="before"]')).toBeFocused();
});

test('a normal click on the section grip does not reorder or open an editor', async ({
  collectionApi,
  page,
}) => {
  await page.locator('[data-section-grip="before"]').click();
  await expect(page.locator('.section-sorter')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(collectionApi.writes).toHaveLength(0);
});

test('touch section pickup fits a small viewport and only the owning pointer can cancel', async ({
  collectionApi,
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator('[data-section-grip="extra-7"]').scrollIntoViewIfNeeded();
  await settled(page); // A pending scroll event would cancel the stationary touch hold.
  await page.locator('[data-section-grip="extra-7"]').evaluate((node) => {
    const r = node.getBoundingClientRect(),
      x = r.x + r.width / 2,
      y = r.y + r.height / 2;
    node.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        pointerType: 'touch',
        isPrimary: true,
        pointerId: 91,
        button: 0,
        clientX: x,
        clientY: y,
      }),
    );
    window.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        cancelable: true,
        pointerType: 'touch',
        pointerId: 91,
        clientX: x + 8,
        clientY: y + 4,
      }),
    );
  });
  await expect(page.locator('.section-sorter')).toBeVisible();
  const bounds = await boxOf(page.locator('.section-sorter'));
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.y).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(568);
  await page.evaluate(() =>
    window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 92 })),
  );
  await expect(page.locator('.section-sorter')).toBeVisible();
  await page.evaluate(() =>
    window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 91 })),
  );
  await expect(page.locator('.section-sorter')).toHaveCount(0);
  expect(collectionApi.writes).toHaveLength(0);
});

test('long section lists scroll inside the popup while the page remains still', async ({
  collectionApi,
  page,
}) => {
  const pointer = await pickSection(page, 'before');
  const popup = page.locator('.section-sorter'),
    bounds = await boxOf(popup);
  const rowHeight = await popup.evaluate((node) =>
    parseFloat(node.style.getPropertyValue('--sort-row-height')),
  );
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height - 10, { steps: 10 });
  await expect.poll(() => popup.evaluate((node) => node.scrollTop)).toBeGreaterThan(30);
  await expect
    .poll(() =>
      popup.locator('[data-sort-section="before"]').evaluate((node) => node.style.transform),
    )
    .toBe(`translateY(${(collectionApi.saved.sections.length - 1) * rowHeight}px)`);
  expect(await page.evaluate(() => scrollY)).toBe(pointer.scrollY);
  expect(collectionApi.writes).toHaveLength(0);
  await page.mouse.up();
  await expect(popup).toHaveCount(0);
  await expect(page.locator('#save-state')).toHaveText('已同步');
  expect(collectionApi.saved.sections.at(-1)?.id).toBe('before');
  await expect(page.locator('[data-section-id="before"] .group__head')).toBeInViewport();
});

test('section grips support repeated keyboard sorting and persisted undo', async ({ page }) => {
  await page.locator('[data-section-grip="before"]').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-section-grip="before"]')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#main > .group').nth(2)).toHaveAttribute('data-section-id', 'before');
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await page
    .getByRole('button', { name: '撤销', exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await expect(page.locator('#main > .group').nth(1)).toHaveAttribute('data-section-id', 'before');
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await page.reload();
  await expect(page.locator('#main > .group').nth(1)).toHaveAttribute('data-section-id', 'before');
});
