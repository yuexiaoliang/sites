import { randomUUID } from 'node:crypto';
import { test as real, expect, type Page } from '@playwright/test';
import { LINK_NAME_LIMIT } from '../../src/shared/collection.ts';
import { fixture } from '../helpers/collection.ts';
import { boxOf, openActions, settled, test } from '../helpers/board.ts';

const article = (page: Page) => page.locator('#main .link-card--article');
const addArticle = (page: Page) => page.locator('[data-action="add-article"]:visible').click();
async function save(page: Page) {
  await page.locator('#editor-save').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('#save-state')).toHaveText('已同步');
}

async function expectClampedTitle(page: Page, title: string) {
  const row = article(page).first();
  const heading = row.locator('.article-title');
  await expect(heading).toHaveText(title);
  await expect(heading).toHaveAttribute('title', title);
  await expect(row.locator('.card-link')).toHaveAccessibleName('访问 ' + title);
  await expect(row.locator('.avatar, .card-meta')).toHaveCount(0);
  const size = await heading.evaluate((node) => {
    const style = getComputedStyle(node);
    return {
      lines: node.clientHeight / parseFloat(style.lineHeight),
      clipped: node.scrollHeight > node.clientHeight && style.overflow === 'hidden',
      clamp: style.webkitLineClamp,
      fitsWidth:
        node.scrollWidth <= node.clientWidth + 1 &&
        document.documentElement.scrollWidth <= innerWidth,
    };
  });
  expect(size).toEqual({ lines: 2, clipped: true, clamp: '2', fitsWidth: true });
}

real(
  'first article saves a private list, shows only the domain below the note and opens the full URL',
  async ({ page, browser, isMobile, hasTouch }) => {
    const app = await fixture();
    const visitor = await browser.newPage({
      locale: 'zh-CN',
      viewport: page.viewportSize(),
      isMobile,
      hasTouch,
    });
    try {
      const headers = { Origin: app.url };
      const setup = await page.request.post(app.url + '/api/setup', {
        headers,
        data: { code: app.code, newPassword: randomUUID() },
      });
      expect(setup.ok()).toBe(true);
      const response = await page.request.get(app.url + '/api/data');
      const { searchEngines } = await response.json();
      const empty = await page.request.put(app.url + '/api/data', {
        headers: { ...headers, 'If-Match': response.headers().etag },
        data: { sections: [], searchEngines },
      });
      expect(empty.ok()).toBe(true);
      await page.goto(app.url);
      await addArticle(page);
      await page.keyboard.press('Escape');
      await expect(page.locator('.group')).toHaveCount(0);
      await expect(page.locator('#btn-undo')).toBeDisabled();
      const original = '原文标题' + '很长的一段文字'.repeat(22);
      const note = '多行排版测试' + 'Article'.repeat(30) + '中文结尾';
      const url = 'https://reading.example.org:8443/story?id=42#chapter-3';
      await addArticle(page);
      const title = page.getByLabel('文章标题');
      await expect(title).toBeFocused();
      await title.fill(original);
      await page.locator('[name=url]').fill(url);
      await page.locator('[name=desc]').fill(note);
      await save(page);
      await expect(page.locator('.private-badge')).toHaveText('私密');
      await expect(page.locator('.group__title')).toContainText('文章收藏');
      if (!isMobile) await article(page).locator('.article-title').hover();
      await expectClampedTitle(page, note);
      await expect(article(page).locator('a')).toHaveAttribute('href', url);
      const address = article(page).locator('.article-url');
      await expect(address).toHaveText('reading.example.org');
      await expect(address).toHaveAttribute('title', 'reading.example.org');
      const urlBox = await boxOf(address);
      const titleBox = await boxOf(article(page).locator('.article-title'));
      expect(urlBox.y).toBeGreaterThanOrEqual(titleBox.y + titleBox.height - 1);
      expect(urlBox.x).toBeCloseTo(titleBox.x);
      if (isMobile) {
        const lock = await boxOf(article(page).locator('.link-private'));
        expect(urlBox.x + urlBox.width).toBeLessThan(lock.x);
      } else {
        const list = await boxOf(page.locator('.article-list'));
        expect((await boxOf(article(page))).width).toBeLessThan(list.width / 2);
      }
      await expect(article(page)).not.toContainText(original);
      await visitor.goto(app.url);
      await expect(visitor.locator('#welcome')).toBeVisible();
      await page.reload();
      for (const keyword of ['原文标题', 'reading.example.org', 'story?id=42', '中文结尾']) {
        await page.locator('#search').fill('/' + keyword);
        await expectClampedTitle(page, note);
      }
      await page.locator('#search').fill('');
      await article(page).locator('.card-menu').click();
      await page.locator('[data-action="share-link"]').click();
      await page.locator('[data-action="confirm-share"]').click();
      await expect(article(page).locator('.link-private')).toHaveCount(0);
      await expect(page.locator('#save-state')).toHaveText('已同步');
      await visitor.reload();
      await expectClampedTitle(visitor, note);
      await expect(article(visitor).locator('.article-url')).toHaveText('reading.example.org');
      await expect(article(visitor).locator('a')).toHaveAttribute('href', url);
      await article(page).locator('.card-menu').click();
      await page.locator('[data-action="edit-link"]').click();
      await expect(title).toHaveValue(original);
      await expect(page.locator('[name=url]')).toHaveValue(url);
      await expect(page.locator('[name=desc]')).toHaveValue(note);
      await page.locator('[name=desc]').fill('');
      await save(page);
      await page.reload();
      await expectClampedTitle(page, original);
      await expect(page.locator('.group')).toHaveCount(1);
    } finally {
      await visitor.close();
      await app.close();
    }
  },
);

test('overlong input stays editable, and undo removes the first article and its new section together', async ({
  page,
  collectionApi,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const before = collectionApi.saved.sections;
  await page.locator('.tab[data-section=before]').click();
  await addArticle(page);
  const title = page.getByLabel('文章标题');
  const tooLong = 'A'.repeat(LINK_NAME_LIMIT + 1);
  await title.fill(tooLong);
  await page.locator('[name=url]').fill('https://example.org/path');
  await page.locator('#editor-save').click();
  await expect(title).toHaveValue(tooLong);
  await expect(title).toHaveAttribute('aria-invalid', 'true');
  expect(collectionApi.writes).toHaveLength(0);
  const valid = tooLong.slice(1);
  await title.fill(valid);
  await save(page);
  await expectClampedTitle(page, valid);
  await expect(page.locator('.tab.is-active')).toContainText('文章收藏');
  await expect(page.locator('.tab.is-active')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#toast-undo')).toBeInViewport();
  await article(page).locator('.card-menu').click();
  await page.locator('[data-action=edit-link]').click();
  await expect(title).toHaveValue(valid);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.keyboard.press('Control+z');
  await expect(article(page)).toHaveCount(0);
  await expect(page.locator('.tab[data-section=all]')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#save-state')).toHaveText('已同步');
  expect(collectionApi.saved.sections).toEqual(before);
});

test('an existing section can switch layouts and reorder articles along the visible row or column', async ({
  page,
  isMobile,
  collectionApi,
}) => {
  const [first] = collectionApi.saved.sections;
  first.links[0].desc = '读书笔记';
  const links = first.links.slice(0, 2);
  first.links = links;
  await page.reload();
  await page.locator('.tab[data-section=before]').click();
  await page.locator('[data-action="edit-section"][data-section=before]').click();
  await page.getByRole('radio', { name: '文章列表' }).check();
  await save(page);
  await expect(article(page)).toHaveCount(2);
  const shortTitle = article(page).first().locator('.article-title');
  await expect(shortTitle).toHaveText('读书笔记');
  expect(
    await shortTitle.evaluate(
      (node) => node.clientHeight / parseFloat(getComputedStyle(node).lineHeight),
    ),
  ).toBe(1);
  expect(collectionApi.saved.sections[0].links).toEqual(links);
  await addArticle(page);
  await expect(page.locator('select[name=section]')).toHaveValue('before');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await settled(page);
  const firstGrip = await boxOf(page.locator('[data-grip=before-0]'));
  const firstCard = await boxOf(article(page).first());
  const second = await boxOf(article(page).last());
  if (isMobile) {
    expect(second.x).toBeCloseTo(firstCard.x);
    expect(second.y).toBeCloseTo(firstCard.y + firstCard.height);
    expect(firstCard.height).toBeLessThanOrEqual(68);
  } else {
    expect(second.y).toBeCloseTo(firstCard.y);
    expect(second.x).toBeGreaterThan(firstCard.x + firstCard.width);
    expect(second.width).toBeCloseTo(firstCard.width, 0);
  }
  await page.mouse.move(firstGrip.x + 12, firstGrip.y + 12);
  await page.mouse.down();
  await page.mouse.move(
    second.x + second.width * (isMobile ? 0.2 : 0.8),
    second.y + second.height * (isMobile ? 0.8 : 0.2),
    { steps: 8 },
  );
  await page.mouse.up();
  await expect(article(page).last()).toHaveAttribute('data-link-id', 'before-0');
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await openActions(page, 'before-0');
  await page.locator('[data-action="edit-link"]').click();
  await page.locator('select[name=section]').selectOption('target');
  await expect(page.getByLabel('名称', { exact: true })).toHaveValue(links[0].name);
  await save(page);
  await page.locator('.tab[data-section=target]').click();
  const moved = page.locator('[data-link-id=before-0] .card-meta');
  await expect(moved.locator('strong')).toHaveText(links[0].name);
  await expect(moved.locator('span')).toHaveText('读书笔记');
});
