import { randomUUID } from 'node:crypto';
import { test as base, expect, type Page } from '@playwright/test';
import { fixture } from '../helpers/collection.ts';

const test = base.extend<{ visitor: Page }>({
  visitor: async ({ page, browser, hasTouch }, use) => {
    const app = await fixture();
    const visitor = await browser.newPage({
      locale: 'zh-CN',
      viewport: page.viewportSize(),
      hasTouch,
      isMobile: hasTouch,
    });
    try {
      const headers = { Origin: app.url };
      const setup = await page.request.post(app.url + '/api/setup', {
        headers,
        data: { code: app.code, newPassword: randomUUID() },
      });
      expect(setup.ok()).toBe(true);
      const response = await page.request.get(app.url + '/api/data');
      const data = await response.json();
      data.sections[0].links.push({
        id: 'personal',
        name: '私人资料',
        url: 'https://private.example.com/',
        desc: '保密备注',
      });
      const save = await page.request.put(app.url + '/api/data', {
        headers: { ...headers, 'If-Match': response.headers().etag },
        data,
      });
      expect(save.ok()).toBe(true);
      await page.goto(app.url);
      await expect(page.locator('#save-state')).toHaveText('已同步');
      await visitor.goto(app.url);
      await expect(visitor.locator('#welcome')).toBeVisible();
      await use(visitor);
    } finally {
      await visitor.close();
      await app.close();
    }
  },
});

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const docLock = (page: Page) => page.locator('[data-link-id="doc"] .link-private');

async function share(page: Page) {
  await button(page, '更多操作 项目文档').click();
  await button(page, '单独公开').click();
  const panel = page.getByRole('dialog');
  await expect(panel).toContainText('当前板块 · 项目');
  await expect(panel).toContainText('https://example.com/doc');
  await expect(panel).toContainText('测试备注');
  await button(page, '确认公开').click();
  await expect(docLock(page)).toHaveCount(0);
  await expect(page.locator('#save-state')).toHaveText('已同步');
}

test('visitors see the original section and only the chosen link and note until revoked', async ({
  page,
  visitor,
}) => {
  await button(page, '更多操作 项目文档').click();
  await button(page, '单独公开').click();
  await button(page, '取消').click();
  await button(page, '关闭').click();
  await expect(docLock(page)).toBeVisible();
  await share(page);
  await page.reload();
  await expect(page.locator('[data-link-id="personal"] .link-private')).toBeVisible();
  await expect(page.locator('[data-section-id="work"] .private-badge')).toHaveText('默认私密');
  await expect(docLock(page)).toHaveCount(0);
  await expect(page.locator('#main')).not.toContainText('公开');
  await visitor.reload();
  await expect(visitor.locator('.group__title > span')).toHaveText('项目');
  await expect(visitor.locator('.card-link')).toHaveCount(1);
  await expect(visitor.locator('.card-link')).toHaveAttribute('href', 'https://example.com/doc');
  await expect(visitor.locator('.card-link')).toContainText('测试备注');
  await expect(visitor.locator('#count')).toHaveText('1');
  await expect(
    visitor.locator('.card-menu,.drag-handle,.section-handle,.link-private'),
  ).toHaveCount(0);
  await visitor.locator('#search').fill('/保密备注');
  await expect(visitor.locator('#empty')).toBeVisible();
  await visitor.locator('#search').fill('/测试备注');
  await expect(visitor.locator('.card-link')).toHaveCount(1);
  await button(page, '更多操作 项目文档').click();
  await button(page, '取消公开').click();
  await expect(docLock(page)).toBeVisible();
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await visitor.reload();
  await expect(visitor.locator('#welcome')).toBeVisible();
  await expect(visitor.locator('.group')).toHaveCount(0);
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.keyboard.press('Control+z');
  await expect(docLock(page)).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.keyboard.press('Control+z');
  await expect(docLock(page)).toHaveCount(0);
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await visitor.reload();
  await expect(visitor.locator('.card-link')).toHaveCount(1);
});

test('sharing a new link in the editor and changing the whole section keeps defaults private', async ({
  page,
  visitor,
}) => {
  await page.locator('#language').click();
  await page.getByRole('menuitemradio', { name: 'English' }).click();
  await button(page, 'Add link to 项目').click();
  const checkbox = page.getByRole('checkbox', { name: 'Share this link' });
  await expect(checkbox).not.toBeChecked();
  await page.getByLabel('Name', { exact: true }).fill('Shared resource');
  await page.getByLabel('URL', { exact: true }).fill('https://example.org/resource');
  await page.locator('[name=desc]').fill('Public note');
  await checkbox.check();
  await button(page, 'Save').click();
  const resource = page.locator('.link-card').filter({ hasText: 'Shared resource' });
  await expect(resource).toBeVisible();
  await expect(resource.locator('.link-private')).toHaveCount(0);
  await expect(resource.getByText('Public', { exact: true })).toHaveCount(0);
  await expect(page.locator('#save-state')).toHaveText('Synced');
  await visitor.reload();
  await expect(visitor.locator('.card-link')).toHaveCount(1);
  await expect(visitor.locator('.card-link')).toContainText('Public note');
  await button(page, 'More actions for Shared resource').click();
  await button(page, 'Edit details').click();
  await expect(checkbox).toBeChecked();
  await page.keyboard.press('Escape');
  await button(page, 'Edit section 项目').click();
  await page.getByRole('checkbox', { name: /Private section/ }).uncheck();
  await button(page, 'Save').click();
  await expect(page.locator('[data-section-id="work"] .link-private')).toHaveCount(0);
  await expect(page.locator('#save-state')).toHaveText('Synced');
  await visitor.reload();
  await expect(visitor.locator('.card-link')).toHaveCount(3);
  await button(page, 'Edit section 项目').click();
  await page.getByRole('checkbox', { name: /Private section/ }).check();
  await button(page, 'Save').click();
  await expect(page.locator('.private-badge')).toHaveCount(2);
  await expect(page.locator('#save-state')).toHaveText('Synced');
  await visitor.reload();
  await expect(visitor.locator('#welcome')).toBeVisible();
});

test('moving a shared link asks before revealing the destination heading', async ({
  page,
  visitor,
}) => {
  await share(page);
  const grip = page.locator('[data-grip="doc"]');
  const prompt = page.waitForEvent('dialog');
  const move = grip.press('Shift+ArrowRight');
  const dialog = await prompt;
  expect(dialog.message()).toContain('新闻');
  await dialog.dismiss();
  await move;
  await expect(page.locator('[data-section-id="work"] [data-link-id="doc"]')).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await grip.press('Shift+ArrowRight');
  await expect(page.locator('[data-section-id="news"] [data-link-id="doc"]')).toBeVisible();
  await expect(docLock(page)).toHaveCount(0);
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await visitor.reload();
  await expect(visitor.locator('.group__title > span')).toHaveText('新闻');
  await expect(visitor.locator('.card-link')).toHaveCount(1);
  await expect(visitor.locator('.card-link')).toContainText('项目文档');
  await expect(visitor.locator('body')).not.toContainText('今日要闻');
});

async function setSectionPrivate(page: Page, name: string, privacy: boolean) {
  await button(page, '编辑板块 ' + name).click();
  await page.getByRole('checkbox', { name: /私密板块/ }).setChecked(privacy);
  await button(page, '保存').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('#save-state')).toHaveText('已同步');
}

test('making one link private leaves its public siblings visible and asks before republishing', async ({
  page,
  visitor,
}) => {
  await setSectionPrivate(page, '项目', false);
  const work = page.locator('[data-section-id="work"]');
  await expect(work.locator('.private-badge, .link-private')).toHaveCount(0);
  await expect(work).not.toContainText('公开');
  await expect(page.locator('#tabs [data-section="work"] svg')).toHaveCount(0);
  await button(page, '更多操作 项目文档').click();
  await button(page, '单独私密').click();
  await expect(docLock(page)).toBeVisible();
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await visitor.reload();
  await expect(visitor.locator('.group__title > span')).toHaveText('项目');
  await expect(visitor.locator('.link-card')).toHaveCount(1);
  await expect(visitor.locator('.card-link')).toContainText('私人资料');
  await expect(visitor.locator('#count')).toHaveText('1');
  await expect(visitor.locator('body')).not.toContainText('项目文档');
  await expect(visitor.locator('.private-badge, .link-private')).toHaveCount(0);
  await visitor.locator('#search').fill('/测试备注');
  await expect(visitor.locator('#empty')).toBeVisible();

  const prompt = page.waitForEvent('dialog');
  const undo = page.keyboard.press('Control+z');
  const dialog = await prompt;
  expect(dialog.message()).toContain('重新公开');
  await dialog.dismiss();
  await undo;
  await page.reload();
  await expect(docLock(page)).toBeVisible();
  await expect(work.locator('.link-private')).toHaveCount(1);
  await button(page, '更多操作 项目文档').click();
  await button(page, '取消私密').click();
  await expect(page.getByRole('dialog')).toContainText('测试备注');
  await button(page, '取消').click();
  await button(page, '取消私密').click();
  await button(page, '确认公开').click();
  await expect(docLock(page)).toHaveCount(0);
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await visitor.reload();
  await expect(visitor.locator('.link-card')).toHaveCount(2);
});

test('private links survive edits, section changes and moves without a public label', async ({
  page,
  visitor,
}) => {
  await setSectionPrivate(page, '新闻', false);
  await button(page, '在 新闻 添加链接').click();
  const privacy = page.getByRole('checkbox', { name: '单独私密' });
  await expect(privacy).not.toBeChecked();
  await expect(page.locator('select[name=section] option')).toHaveText(['项目 · 私密', '新闻']);
  await page.getByLabel('名称', { exact: true }).fill('草稿');
  await page.getByLabel('网址', { exact: true }).fill('https://example.org/draft');
  await privacy.check();
  await button(page, '保存').click();
  const draft = page.locator('.link-card').filter({ hasText: '草稿' });
  await expect(draft.locator('.link-private')).toBeVisible();
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await visitor.reload();
  await expect(visitor.locator('.card-link')).toHaveCount(1);
  await expect(visitor.locator('.card-link')).toContainText('今日要闻');

  await button(page, '更多操作 草稿').click();
  await button(page, '编辑详情').click();
  await expect(privacy).toBeChecked();
  await page.locator('select[name=section]').selectOption('work');
  await expect(page.getByRole('checkbox', { name: '单独公开' })).not.toBeChecked();
  await page.locator('[name=desc]').fill('仅自己可见');
  await button(page, '保存').click();
  await expect(page.locator('[data-section-id="work"]')).toContainText('草稿');
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await page.reload();
  await button(page, '更多操作 草稿').click();
  await button(page, '移动到其他板块').click();
  await expect(page.locator('.destinations')).not.toContainText('公开');
  await page.locator('.destination[data-section="news"]').click();
  await expect(page.locator('[data-section-id="news"]')).toContainText('草稿');
  await expect(draft.locator('.link-private')).toBeVisible();
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await setSectionPrivate(page, '新闻', true);
  await setSectionPrivate(page, '新闻', false);
  await visitor.reload();
  await expect(visitor.locator('.card-link')).toHaveCount(1);
  await expect(visitor.locator('body')).not.toContainText('仅自己可见');
  await button(page, '更多操作 草稿').click();
  await button(page, '编辑详情').click();
  await expect(privacy).toBeChecked();
  await privacy.uncheck();
  await button(page, '保存').click();
  await expect(draft.locator('.link-private')).toHaveCount(0);
  await expect(page.locator('#save-state')).toHaveText('已同步');
  await visitor.reload();
  await expect(visitor.locator('.card-link')).toHaveCount(2);
});
