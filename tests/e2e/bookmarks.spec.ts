import {
  boxOf,
  test,
  expect,
  targetPosition,
  expectPosition,
  openActions,
} from '../helpers/board.ts';
test('signed-in navigation retains direct links and existing edit controls', async ({ page }) => {
  await expect(page.locator('#btn-edit, .p-switcher, .p-usage-hint, .p-editbar')).toHaveCount(0);
  await expect(page.getByText('点链接访问')).toHaveCount(0);
  await expect(page.getByRole('link', { name: '访问 正在整理 1', exact: true })).toHaveAttribute(
    'href',
    'https://example.com/target/0',
  );
  await expect(page.locator('.drag-handle')).toHaveCount(54);
});

test('adding saves and reloads without displacing the neighboring links', async ({ page }) => {
  const before = await targetPosition(page);
  await page.getByRole('button', { name: '在 正在整理 添加链接', exact: true }).click();
  await page.getByRole('textbox', { name: '名称', exact: true }).fill('新链接');
  await page.getByRole('textbox', { name: '网址', exact: true }).fill('https://example.com/new');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.locator('[data-section-id="target"] .link-card')).toHaveCount(7);
  await expectPosition(page, before);
  await page.reload();
  await expect(page.locator('[data-section-id="target"] .link-card').first()).toContainText(
    '新链接',
  );
});

test('dragging saves order with stable neighboring positions', async ({ page }) => {
  const before = await targetPosition(page);
  const source = await boxOf(page.locator('[data-grip="target-0"]'));
  const target = await boxOf(page.locator('[data-link-id="target-1"]'));
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width * 0.8, target.y + target.height * 0.8, {
    steps: 10,
  });
  await page.mouse.up();
  await expect(page.locator('[data-section-id="target"] .link-card').first()).toHaveAttribute(
    'data-link-id',
    'target-1',
  );
  await expectPosition(page, before);
  await page.reload();
  await expect(page.locator('[data-section-id="target"] .link-card').first()).toHaveAttribute(
    'data-link-id',
    'target-1',
  );
});

test('moving to an empty section and undo are persisted', async ({ page }) => {
  await openActions(page, 'before-0');
  await page.getByRole('button', { name: '移动到其他板块', exact: true }).click();
  await page.getByRole('searchbox', { name: '搜索目标板块' }).fill('更多分类 8');
  await page.locator('.destination[data-section="extra-7"]').click();
  await expect(page.locator('[data-section-id="extra-7"] .link-card')).toHaveCount(1);
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await page
    .getByRole('button', { name: '撤销', exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await expect(page.locator('[data-section-id="extra-7"] .link-card')).toHaveCount(0);
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await page.reload();
  await expect(page.locator('[data-section-id="before"] .link-card').first()).toHaveAttribute(
    'data-link-id',
    'before-0',
  );
});

test('bulk movement preserves unselected links and supports filtered destinations', async ({
  page,
}) => {
  await page.getByRole('button', { name: '多选', exact: true }).filter({ visible: true }).click();
  await page.getByRole('checkbox', { name: '选择 前面的链接 1', exact: true }).check();
  await page.getByRole('checkbox', { name: '选择 前面的链接 2', exact: true }).check();
  await page.locator('#actionbar [data-action="move"]').click();
  await page.getByRole('searchbox', { name: '搜索目标板块' }).fill('更多分类 2');
  await page.locator('.destination').click();
  await expect(page.locator('[data-section-id="extra-1"] .link-card')).toHaveCount(2);
  await expect(page.locator('[data-section-id="before"] .link-card')).toHaveCount(22);
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await page.reload();
  await expect(page.locator('[data-section-id="extra-1"] .link-card')).toHaveCount(2);
});

test('rapid keyboard edits queue the latest version while the first save is pending', async ({
  collectionApi,
  page,
}) => {
  collectionApi.holdFirst = true;
  const handle = page.locator('[data-grip="before-0"]');
  await handle.focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => collectionApi.writes.length).toBe(1);
  await page.keyboard.press('ArrowDown');
  expect(collectionApi.writes).toHaveLength(1);
  collectionApi.releaseFirst();
  await expect(page.locator('#save-state')).toHaveText('已同步');
  expect(collectionApi.writes).toHaveLength(2);
  await page.reload();
  await expect(page.locator('[data-section-id="before"] .link-card').nth(2)).toHaveAttribute(
    'data-link-id',
    'before-0',
  );
});

test('failed saving retains the change and retry persists it', async ({ collectionApi, page }) => {
  collectionApi.failWrites = true;
  await page.locator('[data-grip="before-0"]').press('ArrowDown');
  await expect(page.locator('#save-state')).toHaveText('保存失败');
  await expect(page.getByRole('alert')).toContainText('修改仍保留');
  await expect(page.locator('[data-section-id="before"] .link-card').first()).toHaveAttribute(
    'data-link-id',
    'before-1',
  );
  collectionApi.failWrites = false;
  await page.getByRole('button', { name: '重试', exact: true }).click();
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await page.reload();
  await expect(page.locator('[data-section-id="before"] .link-card').first()).toHaveAttribute(
    'data-link-id',
    'before-1',
  );
});

test('Escape cancels a pointer drag without saving or changing order', async ({
  collectionApi,
  page,
}) => {
  const source = await boxOf(page.locator('[data-grip="before-0"]'));
  await page.mouse.move(source.x + 10, source.y + 10);
  await page.mouse.down();
  await page.mouse.move(source.x + 90, source.y + 80, { steps: 5 });
  await expect(page.locator('.drag-ghost')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('.drag-ghost')).toHaveCount(0);
  expect(collectionApi.writes).toHaveLength(0);
  await expect(page.locator('[data-section-id="before"] .link-card').first()).toHaveAttribute(
    'data-link-id',
    'before-0',
  );
});

test('cross-section dragging updates both sections and survives reload', async ({ page }) => {
  const source = await boxOf(page.locator('[data-grip="before-0"]'));
  const destination = await boxOf(page.locator('#tabs [data-section="target"]'));
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    destination.x + destination.width / 2,
    destination.y + destination.height / 2,
    { steps: 12 },
  );
  await page.mouse.up();
  await expect(page.locator('[data-section-id="before"] .link-card')).toHaveCount(23);
  await expect(page.locator('[data-section-id="target"] .link-card')).toHaveCount(7);
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await page.reload();
  await expect(page.locator('[data-section-id="target"] .link-card').last()).toHaveAttribute(
    'data-link-id',
    'before-0',
  );
});
