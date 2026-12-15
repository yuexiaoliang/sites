import { randomUUID } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';
import { boxOf } from '../helpers/board.ts';
import { fixture } from '../helpers/collection.ts';

test.use({ locale: 'en-GB' });

async function chooseLanguage(page: Page, name: string) {
  const trigger = page.locator('#language');
  await trigger.click();
  await page.getByRole('menuitemradio', { name, exact: true }).click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toHaveAccessibleDescription(name);
}

test('the language picker works before sign-in, persists and controls server and form errors', async ({
  page,
}) => {
  const app = await fixture();
  try {
    await page.goto(app.url);
    const picker = page.locator('#language');
    await expect(picker).toHaveAccessibleName('Language');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle('Sites');
    await expect(page.locator('#welcome h2')).toHaveText('Set an admin password');
    await chooseLanguage(page, '简体中文');
    await expect(page.locator('#welcome h2')).toHaveText('设置管理员密码');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      'href',
      '/site.zh-CN.webmanifest',
    );
    await page.reload();
    await expect(page).toHaveTitle('网址导航');
    await expect(picker).toHaveAccessibleDescription('简体中文');
    await page.locator('#welcome button').click();
    const password = randomUUID();
    await page.getByLabel('一次性设置码').fill('incorrect');
    await page.getByLabel('新密码', { exact: true }).fill(password);
    await page.getByLabel('确认新密码').fill(password);
    const request = page.waitForResponse((r) => r.url().endsWith('/api/setup'));
    await page.locator('#editor-save').click();
    expect((await request).headers()['content-language']).toBe('zh-CN');
    await expect(page.locator('#editor-error')).toHaveText('设置码不正确');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await chooseLanguage(page, 'English');
    await page.locator('#welcome button').click();
    await page.locator('#editor-save').click();
    await expect(page.locator('#editor-error')).toHaveText('One-time setup code is required.');
    await page.getByLabel('One-time setup code').fill('wrong');
    await page.getByLabel('New password', { exact: true }).fill(password);
    await page.getByLabel('Confirm new password').fill(password);
    await page.locator('#editor-save').click();
    await expect(page.locator('#editor-error')).toHaveText('Incorrect setup code.');
    await page.getByLabel('One-time setup code').fill(app.code);
    await page.locator('#editor-save').click();
    await expect(page.locator('#save-state')).toHaveText('Synced');
    await expect(page.locator('.private-badge')).toHaveText(['Private', 'Private']);
    await expect(page.locator('[data-link-id="doc"] .card-meta strong')).toHaveText('项目文档');
    await page.getByRole('button', { name: 'Edit section 项目', exact: true }).click();
    await expect(page.locator('#editor-description')).toHaveText('Contains 1 link');
    await expect(page.getByRole('checkbox', { name: /Private section/ })).toBeChecked();
  } finally {
    await app.close();
  }
});

test('switching language preserves filters, selected links, notes and the saved version', async ({
  page,
}) => {
  const app = await fixture();
  try {
    const api = page.request;
    const setup = await api.post(app.url + '/api/setup', {
      headers: { Origin: app.url },
      data: { code: app.code, newPassword: randomUUID() },
    });
    expect(setup.ok()).toBe(true);
    const data = await api.get(app.url + '/api/data');
    await page.goto(app.url);
    await page.locator('[data-section="work"].tab').click();
    await page.locator('#search').fill('/项目文档');
    await page.locator('[data-action="select"]:visible').first().click();
    await page.locator('[data-select="doc"]').check();
    await expect(page.locator('#actionbar strong')).toHaveText('1 selected');
    await chooseLanguage(page, '简体中文');
    await expect(page.locator('#save-state')).toHaveText('已同步');
    await expect(page.locator('#actionbar strong')).toHaveText('已选 1 项');
    await expect(page.locator('[data-select="doc"]')).toBeChecked();
    await expect(page.locator('.tab.is-active')).toHaveAttribute('data-section', 'work');
    await expect(page.locator('#search')).toHaveValue('/项目文档');
    await expect(page.locator('.card-meta')).toContainText('测试备注');
    await chooseLanguage(page, 'English');
    await expect(page.locator('#search')).toHaveAccessibleName('Filter bookmarks');
    await page.locator('[data-action="end-selection"]').click();
    await page.locator('#search-clear').click();
    await page.locator('#search-engine').selectOption('__manage__');
    await page.getByRole('button', { name: 'Add search engine' }).click();
    await page.getByLabel('Name', { exact: true }).fill('Example');
    await page.getByLabel('Search URL', { exact: true }).fill('https://example.com');
    await page.locator('#editor-save').click();
    await expect(page.locator('#editor-error')).toContainText('Use {query}');
    await page.getByLabel('Search URL', { exact: true }).fill('https://example.com?q={query}');
    await expect(page.locator('#engine-preview')).toContainText('Design%20inspiration');
    const after = await api.get(app.url + '/api/data');
    expect(after.headers().etag).toBe(data.headers().etag);
    expect(await after.json()).toEqual(await data.json());
  } finally {
    await app.close();
  }
});

test('language switching needs no local storage and fits narrow screens', async ({
  page,
  hasTouch,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('Storage unavailable');
      },
    }),
  );
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  const picker = page.locator('#language');
  await expect(picker).toHaveAccessibleDescription('English');
  const menu = page.getByRole('menu');
  for (const [language, name] of [
    ['zh-CN', '简体中文'],
    ['en', 'English'],
  ]) {
    if (hasTouch) await picker.tap();
    else await picker.click();
    await expect(menu).toBeVisible();
    const bounds = await boxOf(menu);
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
    const option = page.getByRole('menuitemradio', { name });
    if (hasTouch) await option.tap();
    else await option.click();
    await expect(menu).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await expect(page.locator('#welcome')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
});

test('the language menu stays below the trigger and dismisses on outside click', async ({
  page,
}) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Language', exact: true });
  const menu = page.getByRole('menu', { name: 'Language', exact: true });
  await trigger.click();
  await expect(menu).toBeVisible();
  const current = page.getByRole('menuitemradio', { checked: true });
  await expect(current).toHaveText('English');
  await expect(current).toHaveCSS('outline-style', 'none');
  const button = await boxOf(trigger);
  const panel = await boxOf(menu);
  expect(panel.y).toBeGreaterThan(button.y + button.height);
  await page.keyboard.press('Escape');
  await expect(trigger).toHaveCSS('outline-style', 'solid');
  await trigger.click();
  await expect(current).toHaveCSS('outline-style', 'none');
  await current.click();
  await expect(trigger).toHaveCSS('outline-style', 'none');
  await trigger.click();
  await page.locator('h1').click();
  await expect(menu).toBeHidden();
  await trigger.click();
  await trigger.click();
  await expect(menu).toBeHidden();
  await expect(trigger).toHaveAccessibleDescription('English');
});

test('keyboard navigation previews languages without switching until selection', async ({
  page,
}) => {
  await page.goto('/');
  const trigger = page.locator('#language');
  const english = page.getByRole('menuitemradio', { name: 'English' });
  const chinese = page.getByRole('menuitemradio', { name: '简体中文' });
  await trigger.press('Enter');
  await expect(english).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(chinese).toBeFocused();
  await expect(chinese).toHaveCSS('outline-style', 'solid');
  await expect(english).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.press('ArrowDown');
  await expect(english).toBeFocused();
  await page.keyboard.press('End');
  await expect(chinese).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveAccessibleDescription('简体中文');
  await expect(trigger).toBeFocused();
  await trigger.press('Space');
  await expect(chinese).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Home');
  await expect(english).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toHaveAccessibleDescription('简体中文');
  await expect(page.locator('#search-engine')).toBeFocused();
});
