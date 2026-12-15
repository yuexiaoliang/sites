import { boxOf, test, expect, settled } from '../helpers/board.ts';
import { normalizeEngines } from '../../src/shared/search.ts';
test('a slash prefix filters across categories and opens matching links without a web search', async ({
  page,
}) => {
  await page.locator('#tabs [data-section="before"]').click();
  await page.locator('#search-engine').selectOption('bing');
  await page.evaluate(() => {
    window.openedUrls = [];
    window.open = (url) => {
      window.openedUrls.push(String(url));
      return null;
    };
  });
  await page.locator('#search').fill('/正在整理 1');
  await expect(page.locator('#main .link-card')).toHaveCount(1);
  await page.locator('#search').press('Enter');
  expect(await page.evaluate(() => window.openedUrls.at(-1))).toBe('https://example.com/target/0');
  await page.locator('#search').press('Control+Enter');
  expect(await page.evaluate(() => window.openedUrls)).toEqual([
    'https://example.com/target/0',
    'https://example.com/target/0',
  ]);
});

test('web search never filters or rerenders the collection and always uses the selected engine', async ({
  collectionApi,
  page,
}) => {
  await page.locator('#tabs [data-section="before"]').click();
  await settled(page);
  await page.evaluate(() => {
    window.openedUrls = [];
    window.open = (url) => {
      window.openedUrls.push(String(url));
      return null;
    };
    window.originalCards = [...document.querySelectorAll('#main .link-card')];
    window.boardMutations = 0;
    new MutationObserver((mutations) => {
      window.boardMutations += mutations.length;
    }).observe(document.querySelector('#main')!, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true,
    });
  });
  const input = page.getByRole('searchbox', { name: '搜索网页', exact: true });
  await expect(page.locator('.search__modes, [data-action="search-mode"]')).toHaveCount(0);
  await input.fill('正在整理 1');
  await expect(page.locator('#main .link-card')).toHaveCount(24);
  await expect(page.locator('#tabs [data-section="before"]')).toHaveAttribute(
    'aria-current',
    'true',
  );
  const urls = {
    google: 'https://www.google.com/search?q=',
    bing: 'https://www.bing.com/search?q=',
    baidu: 'https://www.baidu.com/s?wd=',
    duckduckgo: 'https://duckduckgo.com/?q=',
  };
  for (const [engine, prefix] of Object.entries(urls)) {
    await page.getByRole('combobox', { name: '搜索引擎', exact: true }).selectOption(engine);
    if (engine === 'google') await input.press('Enter');
    else await page.getByRole('button', { name: '搜索网页', exact: true }).click();
    expect(await page.evaluate(() => window.openedUrls.at(-1))).toBe(
      prefix + encodeURIComponent('正在整理 1'),
    );
  }
  await page.getByRole('button', { name: '清空输入', exact: true }).click();
  await expect(input).toBeEmpty();
  await expect(input).toBeFocused();
  await expect(page.locator('#main .link-card')).toHaveCount(24);
  expect(await page.evaluate(() => window.boardMutations)).toBe(0);
  expect(
    await page.evaluate(() =>
      [...document.querySelectorAll('#main .link-card')].every(
        (node, index) => node === window.originalCards[index],
      ),
    ),
  ).toBe(true);
  expect(collectionApi.writes).toHaveLength(0);
});

test('adding or removing the slash filters or restores the category without a filter control', async ({
  collectionApi,
  page,
}) => {
  await page.locator('#tabs [data-section="before"]').click();
  await page.locator('#search-engine').selectOption('bing');
  await page.locator('#search').fill('正在整理');
  await page.locator('#search').fill('/正在整理');
  await expect(page.locator('#main .link-card')).toHaveCount(6);
  await expect(page.getByRole('combobox', { name: '搜索引擎' })).toBeHidden();
  await expect(page.locator('#search-filter-mark')).toBeVisible();
  await expect(page.locator('#search')).toHaveValue('/正在整理');
  await page.locator('#search').fill('正在整理');
  await expect(page.locator('#main .link-card')).toHaveCount(24);
  await expect(page.locator('#main .group')).toHaveAttribute('data-section-id', 'before');
  await expect(page.locator('#search')).toHaveValue('正在整理');
  await page.locator('#search').fill('/没有这样的收藏');
  await page.evaluate(() => {
    window.openedUrls = [];
    window.open = (url) => {
      window.openedUrls.push(String(url));
      return null;
    };
  });
  await page.locator('#search').press('Enter');
  expect(await page.evaluate(() => window.openedUrls)).toEqual([]);
  await expect(page.locator('#empty')).toContainText('没有找到匹配的收藏');
  await expect(page.getByRole('button', { name: '打开首个匹配链接' })).toBeDisabled();
  await page.getByRole('button', { name: '清空输入' }).click();
  await expect(page.locator('#main .link-card')).toHaveCount(24);
  await page.reload();
  await expect(page.locator('#search-engine')).toHaveValue('bing');
  await expect(page.locator('#search')).toBeEmpty();
  await expect(page.locator('#main .link-card')).toHaveCount(54);
  await expect(
    page.locator(
      '#search-engine option[value="bookmarks"], .search__modes, [data-action="search-mode"]',
    ),
  ).toHaveCount(0);
  expect(collectionApi.writes).toHaveLength(0);
});

test('Chinese composition and blank input cannot accidentally submit a search', async ({
  collectionApi,
  page,
}) => {
  await page.evaluate(() => {
    window.openedUrls = [];
    window.open = (url) => {
      window.openedUrls.push(String(url));
      return null;
    };
  });
  await page.locator('#search').fill('中文输入');
  await page.locator('#search').evaluate((node: HTMLInputElement) => {
    node.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    node.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        isComposing: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    node.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    node.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
  });
  expect(await page.evaluate(() => window.openedUrls)).toEqual([]);
  await page.locator('#search').press('Enter');
  expect(await page.evaluate(() => window.openedUrls)).toEqual([
    `https://www.google.com/search?q=${encodeURIComponent('中文输入')}`,
  ]);
  await page.locator('#search').fill('   ');
  await page.locator('#search').press('Enter');
  await expect(page.getByRole('button', { name: '搜索网页', exact: true })).toBeDisabled();
  expect(await page.evaluate(() => window.openedUrls.length)).toBe(1);
  await page.locator('#search').press('Escape');
  await expect(page.locator('#search')).toBeEmpty();
  await expect(page.locator('#main .link-card')).toHaveCount(54);
  expect(collectionApi.writes).toHaveLength(0);
});

test('the search controls fit a small phone with usable touch targets in both modes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator('#search-engine').selectOption('duckduckgo');
  await page.locator('#search').fill('正在整理');
  const web = await page.locator('#search-form').evaluate((node) => {
    const input = node.querySelector('input')!.getBoundingClientRect();
    const clear = node.querySelector('#search-clear')!.getBoundingClientRect(),
      submit = node.querySelector('#search-submit')!.getBoundingClientRect();
    return {
      height: node.getBoundingClientRect().height,
      inputWidth: input.width,
      overlaps: input.right > clear.left || clear.right > submit.left,
      clearWidth: clear.width,
      submitWidth: submit.width,
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  expect(web.overflow).toBe(false);
  expect(web.overlaps).toBe(false);
  expect(web.inputWidth).toBeGreaterThanOrEqual(80);
  expect(web.clearWidth).toBeGreaterThanOrEqual(44);
  expect(web.submitWidth).toBeGreaterThanOrEqual(44);
  await page.locator('#search').fill('/正在整理');
  await expect(page.locator('#main .link-card')).toHaveCount(6);
  const local = await boxOf(page.locator('#search-form'));
  expect(local.height).toBe(web.height);
  await page.getByRole('button', { name: '清空输入' }).click();
  await expect(page.locator('#search')).toBeFocused();
  await expect(page.locator('#main .link-card')).toHaveCount(54);
});

test('search geometry stays fixed across slash entry, clearing, and different engine names', async ({
  collectionApi,
  page,
}) => {
  collectionApi.saved.searchEngines = [
    ...normalizeEngines(),
    {
      id: 'long-name',
      name: '这是一个很长的自定义搜索引擎名称',
      url: 'https://example.com/?q={query}',
    },
  ];
  await page.reload();
  for (const width of [1100, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.locator('#search').fill('');
    await settled(page);
    const initial = await page.locator('#search').evaluate((node: HTMLInputElement) => {
      const r = node.getBoundingClientRect();
      return { x: r.x, width: r.width };
    });
    const frames = await page.locator('#search').evaluate(async (node: HTMLInputElement) => {
      const frames = [];
      for (const value of ['/', '/正在整理', '正在整理', '', '   ']) {
        node.value = value;
        node.dispatchEvent(new Event('input', { bubbles: true }));
        for (let i = 0; i < 3; i += 1) {
          const r = node.getBoundingClientRect();
          frames.push({ x: r.x, width: r.width });
          await new Promise(requestAnimationFrame);
        }
      }
      return frames;
    });
    for (const frame of frames) {
      expect(Math.abs(frame.x - initial.x)).toBeLessThan(0.5);
      expect(Math.abs(frame.width - initial.width)).toBeLessThan(0.5);
    }
    for (const engine of ['duckduckgo', 'long-name', 'google']) {
      await page.locator('#search-engine').selectOption(engine);
      const rect = await boxOf(page.locator('#search'));
      expect(Math.abs(rect.x - initial.x)).toBeLessThan(0.5);
      expect(Math.abs(rect.width - initial.width)).toBeLessThan(0.5);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(
      false,
    );
  }
  expect(collectionApi.writes).toHaveLength(0);
});

test('arrow keys cycle through the filter and every configured engine, preserving the search selection', async ({
  collectionApi,
  page,
}) => {
  collectionApi.saved.searchEngines = [
    ...normalizeEngines(),
    { id: 'custom-cycle', name: '自定义搜索', url: 'https://example.com/?q={query}' },
  ];
  await page.reload();
  const input = page.locator('#search');
  await input.fill('正在整理 关键词');
  await input.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 5));
  for (const engine of ['bing', 'baidu', 'duckduckgo', 'custom-cycle']) {
    await input.press('ArrowDown');
    await expect(page.locator('#search-engine')).toHaveValue(engine);
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('正在整理 关键词');
    expect(
      await input.evaluate((node: HTMLInputElement) => [node.selectionStart, node.selectionEnd]),
    ).toEqual([2, 5]);
    expect(
      await page.locator('#search-provider').evaluate((node) => getComputedStyle(node).opacity),
    ).toBe('1');
    await expect(page.locator('#main .link-card')).toHaveCount(54);
  }
  await input.press('ArrowDown');
  await expect(input).toHaveValue('/正在整理 关键词');
  await expect(input).toBeFocused();
  expect(
    await input.evaluate((node: HTMLInputElement) => [node.selectionStart, node.selectionEnd]),
  ).toEqual([3, 6]);
  await expect(page.locator('#main .link-card')).toHaveCount(0);
  await input.press('ArrowDown');
  await expect(input).toHaveValue('正在整理 关键词');
  await expect(page.locator('#search-engine')).toHaveValue('google');
  expect(
    await input.evaluate((node: HTMLInputElement) => [node.selectionStart, node.selectionEnd]),
  ).toEqual([2, 5]);
  await expect(page.locator('#main .link-card')).toHaveCount(54);
  await input.press('ArrowUp');
  await expect(input).toHaveValue('/正在整理 关键词');
  await input.press('ArrowUp');
  await expect(page.locator('#search-engine')).toHaveValue('custom-cycle');
  await input.press('ArrowRight');
  expect(
    await input.evaluate((node: HTMLInputElement) => [node.selectionStart, node.selectionEnd]),
  ).toEqual([5, 5]);
  await input.evaluate((node: HTMLInputElement) =>
    node.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        isComposing: true,
        bubbles: true,
        cancelable: true,
      }),
    ),
  );
  await expect(page.locator('#search-engine')).toHaveValue('custom-cycle');
  await input.fill('/正在整理');
  await input.press('ArrowDown');
  await expect(input).toHaveValue('正在整理');
  await expect(page.locator('#search-engine')).toHaveValue('google');
  await input.press('ArrowUp');
  await expect(page.locator('#main .link-card')).toHaveCount(6);
  await page.reload();
  await expect(page.locator('#search-engine')).toHaveValue('google');
  expect(collectionApi.writes).toHaveLength(0);
});

test('one engine cycles with the filter and only its marker slash is added or removed', async ({
  collectionApi,
  page,
}) => {
  collectionApi.saved.searchEngines = [
    { id: 'only', name: '唯一引擎', url: 'https://example.com/?q={query}' },
  ];
  await page.reload();
  const input = page.locator('#search');
  await page.keyboard.press('/');
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('/');
  await input.press('ArrowDown');
  await expect(input).toBeEmpty();
  await expect(input).toHaveAccessibleName('搜索网页');
  await input.press('ArrowUp');
  await expect(input).toHaveValue('/');
  await input.fill('//org/repo  ');
  await input.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 5, 'backward'));
  await input.press('ArrowDown');
  await expect(input).toHaveValue('/org/repo  ');
  await expect(input).toHaveAccessibleName('搜索网页');
  expect(
    await input.evaluate((node: HTMLInputElement) => [
      node.selectionStart,
      node.selectionEnd,
      node.selectionDirection,
    ]),
  ).toEqual([1, 4, 'backward']);
  await page.keyboard.insertText('new');
  await expect(input).toHaveValue('/new/repo  ');
  await expect(input).toHaveAccessibleName('搜索网页');
  await input.press('ArrowDown');
  await expect(input).toHaveValue('//new/repo  ');
  await expect(input).toHaveAccessibleName('筛选收藏');
  expect(collectionApi.writes).toHaveLength(0);
});

test('switching from one filtered link to a search engine keeps the search box in place', async ({
  page,
}) => {
  const input = page.locator('#search');
  await page.keyboard.press('/');
  await page.keyboard.insertText('正在整理 6');
  await expect(page.locator('#main a.card-link')).toHaveCount(1);
  await settled(page);
  const before = await boxOf(input);
  for (const [out, back] of [
    ['ArrowUp', 'ArrowDown'],
    ['ArrowDown', 'ArrowUp'],
  ]) {
    await input.press(out);
    await expect(input).toHaveAccessibleName('搜索网页');
    await expect(page.locator('#main a.card-link')).toHaveCount(54);
    await settled(page);
    expect((await boxOf(input)).y).toBeCloseTo(before.y, 0);
    await expect(input).toBeFocused();
    await input.press(back);
    await expect(input).toHaveValue('/正在整理 6');
  }
});

test('slash shortcut begins filtering and removing it restores web search immediately', async ({
  collectionApi,
  page,
}) => {
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('/');
  await expect(page.locator('#search')).toBeFocused();
  await expect(page.locator('#search')).toHaveValue('/');
  await page.keyboard.insertText('正在整理');
  await expect(page.locator('#main .link-card')).toHaveCount(6);
  await page.locator('#search').fill('https://example.com/path');
  await expect(page.locator('#main .link-card')).toHaveCount(54);
  await expect(page.locator('#search-provider')).toBeVisible();
  await expect(page.locator('#search-filter-mark')).toBeHidden();
  expect(collectionApi.writes).toHaveLength(0);
});
