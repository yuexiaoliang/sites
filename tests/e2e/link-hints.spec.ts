import type { Page } from '@playwright/test';
import { boxOf, test, expect, settled } from '../helpers/board.ts';
async function doubleCtrl(page: Page) {
  await page.keyboard.press('Control');
  await page.keyboard.press('Control');
}

test('wheeling through bookmarks keeps hints active and opens a newly visible target', async ({
  page,
  context,
}) => {
  await settled(page);
  await doubleCtrl(page);
  const board = page.locator('#main'),
    badges = board.locator('[data-link-hint]');
  const ids = () =>
    badges.evaluateAll((nodes) =>
      nodes.map((node) => node.closest<HTMLElement>('.link-card')!.dataset.linkId),
    );
  const before = await ids();
  expect(before.length).toBeGreaterThan(0);
  await page.mouse.move(150, 400);
  await page.mouse.wheel(0, 900);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(700);
  await expect(board).toHaveClass(/is-hinting/, { timeout: 1500 });
  await expect.poll(async () => (await ids()).some((id) => !before.includes(id))).toBe(true);
  const after = await ids();
  expect(after).not.toContain(before[0]);
  const id = after.find((item) => !before.includes(item));
  const card = board.locator(`[data-link-id="${id}"]`);
  const key = await card.locator('[data-link-hint]').getAttribute('data-link-hint');
  const url = await card.locator('a').getAttribute('href');
  if (!key || !url) throw new Error('Missing link target or hint');
  await context.route('https://example.com/**', (route) => route.fulfill({ body: 'opened' }));
  const opened = page.waitForEvent('popup');
  await page.keyboard.type(key);
  const popup = await opened;
  await expect(popup).toHaveURL(url);
  await popup.close();
  await expect(badges).toHaveCount(0);
});

test('overlapping cards keep their letters and hints survive a viewport with no links', async ({
  page,
}) => {
  await settled(page);
  await doubleCtrl(page);
  const board = page.locator('#main'),
    badges = board.locator('[data-link-hint]');
  const assignment = () =>
    badges.evaluateAll((nodes) =>
      Object.fromEntries(
        nodes.map((node) => [
          node.closest<HTMLElement>('.link-card')!.dataset.linkId,
          node.dataset.linkHint,
        ]),
      ),
    );
  const start = await assignment();
  await page.mouse.move(150, 400);
  await page.mouse.wheel(0, 180);
  await expect
    .poll(async () => Object.keys(await assignment()).some((id) => !(id in start)))
    .toBe(true);
  const next = await assignment();
  const shared = Object.keys(next).filter((id) => id in start);
  expect(shared.length).toBeGreaterThan(0);
  for (const id of shared) expect(next[id]).toBe(start[id]);

  await page.mouse.wheel(0, 20000);
  await expect(badges).toHaveCount(0);
  await expect(board).toBeFocused();
  await page.mouse.wheel(0, -20000);
  await expect
    .poll(async () => Object.keys(await assignment()).sort())
    .toEqual(Object.keys(start).sort());
  await page.keyboard.press('Escape');
  await expect(badges).toHaveCount(0);
});

test('double Ctrl opens a filtered link in a new tab and Escape restores the search selection', async ({
  collectionApi,
  page,
  context,
}) => {
  const input = page.locator('#search');
  await page.keyboard.press('/');
  await page.keyboard.insertText('正在整理');
  await settled(page);
  await input.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 3, 'backward'));
  await doubleCtrl(page);
  await expect(page.locator('#main')).toBeFocused();
  const card = page.locator('[data-link-id="target-1"]'),
    badge = card.locator('.link-hint');
  await expect(badge).toHaveAttribute('data-link-hint', /^[a-z]$/);
  await expect(badge).toBeVisible();
  const corner = await boxOf(badge),
    bounds = await boxOf(card);
  expect(corner.y - bounds.y).toBeGreaterThanOrEqual(0);
  expect(corner.y - bounds.y).toBeLessThan(10);
  expect(bounds.x + bounds.width - corner.x - corner.width).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width - corner.x - corner.width).toBeLessThan(10);
  expect(corner.height).toBeLessThan(20);
  await expect(card.locator('.avatar')).not.toHaveAttribute('data-link-hint', /.+/);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-link-hint]')).toHaveCount(0);
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('/正在整理');
  expect(
    await input.evaluate((node: HTMLInputElement) => [
      node.selectionStart,
      node.selectionEnd,
      node.selectionDirection,
    ]),
  ).toEqual([1, 3, 'backward']);

  await doubleCtrl(page);
  const key = await badge.getAttribute('data-link-hint');
  if (!key) throw new Error('Missing hint');
  await context.route('https://example.com/**', (route) => route.fulfill({ body: 'opened' }));
  const opened = page.waitForEvent('popup');
  await page.keyboard.press(key);
  const popup = await opened;
  await expect(popup).toHaveURL('https://example.com/target/1');
  await popup.close();
  await expect(input).toHaveValue('/正在整理');
  await expect(page.locator('[data-link-hint]')).toHaveCount(0);
  expect(collectionApi.writes).toHaveLength(0);
});

test('visible links get unambiguous hints even when one letter is insufficient', async ({
  collectionApi,
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 1280 });
  await settled(page);
  await doubleCtrl(page);
  const badges = page.locator('#main [data-link-hint]');
  const labels = await badges.evaluateAll((nodes) => nodes.map((node) => node.dataset.linkHint!));
  expect(labels.length).toBeGreaterThan(26);
  expect(labels.length).toBeLessThan(54);
  expect(new Set(labels).size).toBe(labels.length);
  for (const label of labels)
    expect(labels.some((other) => other !== label && other.startsWith(label))).toBe(false);
  const pair = labels.find((label) => label.length === 2);
  if (!pair) throw new Error('Expected a two-key hint');
  const targetId = await page
    .locator(`[data-link-hint="${pair}"]`)
    .evaluate((node) => node.closest<HTMLElement>('.link-card')!.dataset.linkId);
  await page.keyboard.press(pair[0]);
  await expect(badges).toHaveCount(labels.filter((label) => label.startsWith(pair[0])).length);
  await page.keyboard.press('Backspace');
  await expect(badges).toHaveCount(labels.length);
  await page.evaluate(() =>
    document.addEventListener(
      'click',
      (event) => {
        event.preventDefault();
        window.openedHintId = (event.target as HTMLElement).closest<HTMLElement>('.link-card')
          ?.dataset.linkId;
      },
      { capture: true, once: true },
    ),
  );
  await page.keyboard.type(pair);
  expect(await page.evaluate(() => window.openedHintId)).toBe(targetId);
  await expect(badges).toHaveCount(0);
  expect(collectionApi.writes).toHaveLength(0);
});

test('Ctrl chords, slow taps, composition and editor input leave link hints inactive', async ({
  collectionApi,
  page,
}) => {
  const input = page.locator('#search'),
    badges = page.locator('[data-link-hint]');
  await input.fill('/正在整理');
  await input.press('Control+a');
  await page.keyboard.press('Control');
  await expect(badges).toHaveCount(0);
  await page.waitForTimeout(450);
  await page.keyboard.press('Control');
  await expect(badges).toHaveCount(0);
  await input.dispatchEvent('compositionstart');
  await doubleCtrl(page);
  await input.press('ArrowDown');
  await expect(input).toHaveValue('/正在整理');
  await expect(badges).toHaveCount(0);
  await input.dispatchEvent('compositionend');
  await page.locator('[data-action="add-link"]:visible').first().click();
  await page.getByRole('dialog').getByRole('textbox', { name: '名称', exact: true }).focus();
  await doubleCtrl(page);
  await expect(badges).toHaveCount(0);
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(collectionApi.writes).toHaveLength(0);
});
