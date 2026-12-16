import type { Page } from '@playwright/test';
import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { fixture } from '../helpers/collection.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const input = (page: Page, name: string) => page.getByLabel(name, { exact: true });

async function setup(page: Page, app: Awaited<ReturnType<typeof fixture>>, password: string) {
  await page.goto(app.url);
  await expect(page.locator('#welcome')).toBeVisible();
  await expect(page.locator('.group, .card-menu, .drag-handle')).toHaveCount(0);
  await button(page, '设置密码').click();
  await input(page, '一次性设置码').fill(app.code);
  await input(page, '新密码').fill(password);
  await input(page, '确认新密码').fill(password);
  await button(page, '设置并登录').click();
  await expect(page.locator('.private-badge')).toHaveCount(2);
  await expect(button(page, '退出登录')).toBeVisible();
}

test('one-time setup, public board, visitor controls, login and password change', async ({
  page,
  context,
}) => {
  const app = await fixture();
  const password = randomUUID();
  try {
    await setup(page, app, password);
    await button(page, '编辑板块 新闻').click();
    const privacy = page.getByRole('checkbox', { name: /私密板块/ });
    await expect(privacy).toBeChecked();
    await privacy.uncheck();
    await button(page, '保存').click();
    await expect(page.locator('.private-badge')).toHaveCount(1);
    await expect(page.locator('#save-state')).toHaveText('已同步');
    await page.reload();
    await expect(page.locator('.link-card')).toHaveCount(2);
    await expect(page.locator('.private-badge')).toHaveCount(1);
    await expect(page.locator('#main')).not.toContainText('公开');
    await expect(page.locator('[data-section-id="news"] .link-private')).toHaveCount(0);
    const confirmation = page.waitForEvent('dialog');
    const move = page.locator('[data-grip="doc"]').press('Shift+ArrowRight');
    const dialog = await confirmation;
    expect(dialog.message()).toContain('公开');
    await dialog.dismiss();
    await move;
    await expect(page.locator('[data-section-id="work"] .link-card')).toHaveCount(1);
    const tab = await context.newPage();
    await tab.goto(app.url);
    await expect(tab.locator('.link-card')).toHaveCount(2);
    await button(page, '退出登录').click();
    for (const reader of [page, tab]) {
      await expect(reader.locator('#save-state')).toHaveText('只读');
      await expect(reader.locator('.group')).toHaveCount(1);
      await expect(reader.locator('body')).not.toContainText('测试备注');
      await expect(reader.getByRole('link', { name: '访问 今日要闻' })).toBeVisible();
      await expect(
        reader.locator(
          '.drag-handle, .card-menu, .section-handle, .group__tools, option[value="__manage__"]',
        ),
      ).toHaveCount(0);
      await expect(reader.locator('#actionbar')).toBeHidden();
      await expect(reader.locator('.masthead__actions')).toBeHidden();
      await expect(reader.locator('body')).not.toContainText('项目文档');
    }
    await tab.close();
    await page.locator('#search').fill('/项目');
    await expect(page.locator('#empty')).toBeVisible();
    await page.locator('#search').fill('');
    await button(page, '编辑').click();
    await input(page, '管理员密码').fill('wrong');
    await button(page, '登录').click();
    await expect(page.locator('#editor-error')).toHaveText('密码不正确');
    await input(page, '管理员密码').fill(password);
    await button(page, '登录').click();
    await expect(page.locator('.link-card')).toHaveCount(2);
    await button(page, '修改密码').click();
    const next = randomUUID();
    await input(page, '当前密码').fill(password);
    await input(page, '新密码').fill(next);
    await input(page, '确认新密码').fill(next);
    await button(page, '更新密码').click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(button(page, '退出登录')).toBeVisible();
    await expect(page.locator('.private-badge')).toHaveCount(1);
  } finally {
    await app.close();
  }
});

test('new sections default to private, stale tabs cannot overwrite newer edits', async ({
  page,
  context,
}) => {
  const app = await fixture();
  try {
    await setup(page, app, randomUUID());
    const other = await context.newPage();
    await other.goto(app.url);
    await expect(other.locator('.group')).toHaveCount(2);
    await page.locator('[data-action="add-section"]:visible').click();
    await expect(page.getByRole('checkbox', { name: /私密板块/ })).toBeChecked();
    await input(page, '板块名称').fill('个人');
    await button(page, '保存').click();
    await expect(page.locator('.private-badge')).toHaveCount(3);
    await expect(page.locator('#save-state')).toHaveText('已同步');
    await button(other, '编辑板块 项目').click();
    await input(other, '板块名称').fill('错误版本');
    await button(other, '保存').click();
    await expect(other.locator('#status')).toContainText('其他页面已更新收藏');
    other.once('dialog', (dialog) => dialog.accept());
    await button(other, '重新加载').click();
    await expect(other.locator('.private-badge')).toHaveCount(3);
    await expect(other.locator('#main')).not.toContainText('错误版本');
    await expect(other.locator('#main')).toContainText('个人');
    await other.close();
  } finally {
    await app.close();
  }
});
