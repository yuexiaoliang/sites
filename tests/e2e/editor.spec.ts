import {
  test,
  expect,
  settled,
  targetPosition,
  expectPosition,
  openActions,
} from '../helpers/board.ts';
test('editor animates open and close and respects reduced motion', async ({ page }) => {
  await openActions(page, 'before-0');
  await expect
    .poll(() => page.locator('#editor-panel').evaluate((node) => node.getAnimations().length))
    .toBeGreaterThan(0);
  await page.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openActions(page, 'before-0');
  expect(await page.locator('#editor-panel').evaluate((node) => node.getAnimations().length)).toBe(
    0,
  );
});

test('selection feedback keeps keyboard focus and neighboring cards steady', async ({
  collectionApi,
  page,
}) => {
  await page.getByRole('button', { name: '多选', exact: true }).filter({ visible: true }).click();
  const before = await targetPosition(page);
  const checkbox = page.getByRole('checkbox', { name: '选择 正在整理 1', exact: true });
  await checkbox.focus();
  await page.keyboard.press('Space');
  await expect(checkbox).toBeChecked();
  await expect(checkbox).toBeFocused();
  await page.keyboard.press('Space');
  await expect(checkbox).not.toBeChecked();
  await expect(checkbox).toBeFocused();
  const selectAll = page.locator('#actionbar [data-action="select-visible"]');
  await selectAll.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#actionbar strong')).toHaveText('已选 54 项');
  await expect(selectAll).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#actionbar strong')).toHaveText('已选 0 项');
  await expect(selectAll).toBeFocused();
  await expectPosition(page, before);
  await page.locator('#actionbar [data-action="end-selection"]').click();
  await settled(page);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await expect(page.locator('#actionbar [data-action="add-link"]')).toHaveCount(1);
  expect(collectionApi.writes).toHaveLength(0);
});

test('rapid search replaces in-flight results without leaving faded or blocking cards', async ({
  collectionApi,
  page,
}) => {
  const search = page.getByRole('searchbox', { name: '筛选收藏', exact: true });
  await page.locator('#search').fill('/');
  await search.focus();
  await search.evaluate(async (node: HTMLInputElement) => {
    for (const query of ['/没有这个收藏', '/正在', '/前面的链接', '', '/正在整理']) {
      node.value = query;
      node.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
    }
  });
  await expect(page.locator('#main .link-card')).toHaveCount(6);
  await expect(search).toBeFocused();
  await settled(page);
  await expect(page.locator('.leaving-card')).toHaveCount(0);
  await expect(page.locator('#empty')).toBeHidden();
  expect(
    await page
      .locator('#main .link-card')
      .evaluateAll((nodes) =>
        nodes.every(
          (node) =>
            getComputedStyle(node).opacity === '1' && getComputedStyle(node).transform === 'none',
        ),
      ),
  ).toBe(true);
  await openActions(page, 'target-0');
  await expect(page.getByRole('dialog')).toContainText('正在整理 1');
  expect(collectionApi.writes).toHaveLength(0);
});

test('turning on reduced motion interrupts feedback and keeps dialogs and saving usable', async ({
  collectionApi,
  page,
}) => {
  await page
    .locator('[data-action="link-actions"][data-id="before-0"]')
    .evaluate((node: HTMLElement) => node.click());
  expect(await page.evaluate(() => document.getAnimations().length)).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.getAnimations().filter((animation) => animation.playState === 'running').length,
      ),
    )
    .toBe(0);
  await page.getByRole('button', { name: '移动到其他板块', exact: true }).click();
  await page.getByRole('searchbox', { name: '搜索目标板块' }).fill('更多分类');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(await page.locator('.page').evaluate((node: HTMLElement) => node.inert)).toBe(false);
  collectionApi.holdFirst = true;
  await page.locator('[data-grip="before-0"]').press('ArrowDown');
  await expect.poll(() => collectionApi.writes.length).toBe(1);
  await expect(page.locator('#save-state')).toHaveAttribute('data-phase', 'saving');
  expect(
    await page.evaluate(
      () =>
        document.getAnimations().filter((animation) => animation.playState === 'running').length,
    ),
  ).toBe(0);
  collectionApi.releaseFirst();
  await expect(page.locator('#save-state')).toHaveAttribute('data-phase', 'synced');
  await expect(page.locator('#save-state')).toHaveText('已同步');
});

test('form feedback focuses the invalid field and clears as it is corrected', async ({
  collectionApi,
  page,
}) => {
  await page.locator('[data-action="add-link"]').filter({ visible: true }).first().click();
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const name = page.getByRole('textbox', { name: '名称', exact: true });
  const url = page.getByRole('textbox', { name: '网址', exact: true });
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#editor-error')).toHaveText('请填写名称');
  await name.fill('示例收藏');
  await expect(page.locator('#editor-error')).toBeHidden();
  await url.fill('http://');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(url).toBeFocused();
  await expect(url).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#editor-error')).toBeVisible();
  await url.fill('https://example.com');
  await expect(url).not.toHaveAttribute('aria-invalid');
  await expect(page.locator('#editor-error')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(collectionApi.writes).toHaveLength(0);
});

test('small-screen editor keeps save visible with scrollable content and no overflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openActions(page, 'before-0');
  await page.getByRole('button', { name: '编辑详情', exact: true }).click();
  await page.setViewportSize({ width: 320, height: 340 });
  await settled(page);
  const geometry = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth > innerWidth,
    saveBottom: document
      .querySelector('#editor-footer button[type="submit"]')!
      .getBoundingClientRect().bottom,
    height: innerHeight,
    scrollable:
      document.querySelector('#editor-fields')!.scrollHeight >
      document.querySelector('#editor-fields')!.clientHeight,
  }));
  expect(geometry.overflow).toBe(false);
  expect(geometry.saveBottom).toBeLessThanOrEqual(geometry.height);
  expect(geometry.scrollable).toBe(true);
});

test('active category remains visible in its horizontal bar', async ({ page }) => {
  const active = page.locator('#tabs [data-section="extra-7"]');
  await active.click();
  await expect(active).toHaveAttribute('aria-current', 'true');
  await expect
    .poll(() =>
      active.evaluate((node) => {
        const bar = node.parentElement!.getBoundingClientRect(),
          tab = node.getBoundingClientRect();
        return tab.left >= bar.left - 1 && tab.right <= bar.right + 1;
      }),
    )
    .toBe(true);
});
