import { boxOf, test, expect, settled } from '../helpers/board.ts';
test('native horizontal swipes change engines once and preserve the search input', async ({
  collectionApi,
  page,
}, testInfo) => {
  test.skip(
    !testInfo.project.use.hasTouch,
    'Native touch gesture is exercised in the mobile project.',
  );
  const input = page.locator('#search');
  await input.fill('保留这些关键词');
  const cdp = await page.context().newCDPSession(page),
    box = await boxOf(page.locator('#search-scope'));
  const y = box.y + box.height / 2;
  async function swipe(from: number, to: number) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: from, y }],
    });
    for (const ratio of [0.25, 0.5, 1])
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: from + (to - from) * ratio, y: y + 1 }],
      });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  await swipe(box.x + box.width - 16, box.x + 16);
  await expect(page.locator('#search-engine')).toHaveValue('bing');
  await expect(input).toHaveValue('保留这些关键词');
  await expect(input).toBeFocused();
  await expect(page.locator('#main .link-card')).toHaveCount(54);
  await swipe(box.x + 16, box.x + box.width - 16);
  await expect(page.locator('#search-engine')).toHaveValue('google');
  expect(collectionApi.writes).toHaveLength(0);
});

test('vertical scrolling and cancelled native gestures leave the selected engine unchanged', async ({
  collectionApi,
  page,
}, testInfo) => {
  test.skip(
    !testInfo.project.use.hasTouch,
    'Native touch gesture is exercised in the mobile project.',
  );
  const cdp = await page.context().newCDPSession(page),
    box = await boxOf(page.locator('#search-scope'));
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: x + 18, y: y + 1 }],
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await expect(page.locator('#search-engine')).toHaveValue('google');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (const dy of [15, 35, 65])
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + 1, y: y - dy }],
    });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.locator('#search-engine')).toHaveValue('google');
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(10);
  expect(collectionApi.writes).toHaveLength(0);
});

test('shortcut guidance appears once on focus without moving the page and dismisses itself', async ({
  collectionApi,
  page,
}) => {
  await settled(page);
  await expect(page.locator('.search__kbd')).toHaveCount(0);
  await expect(page.getByRole('tooltip')).toBeHidden();
  const geometry = () =>
    page.evaluate(() =>
      ['#search-form', '#search', '#main'].map((selector) => {
        const r = document.querySelector(selector)!.getBoundingClientRect();
        return [r.x, r.y, r.width, r.height];
      }),
    );
  const before = await geometry();
  await page.locator('#search').focus();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await expect(page.getByRole('tooltip')).toContainText('筛选收藏');
  expect(await geometry()).toEqual(before);
  await expect(page.getByRole('tooltip')).toBeHidden({ timeout: 6500 });
  await page.reload();
  await page.locator('#search').focus();
  await expect(page.getByRole('tooltip')).toBeHidden();
  expect(collectionApi.writes).toHaveLength(0);
});

test('hover guidance can be revisited, dismissed without clearing text, and respects reduced motion', async ({
  collectionApi,
  page,
}, testInfo) => {
  test.skip(Boolean(testInfo.project.use.hasTouch), 'Hover guidance is exercised on desktop.');
  const input = page.locator('#search'),
    tooltip = page.getByRole('tooltip');
  await input.fill('保留关键词');
  await expect(tooltip).toBeHidden();
  await input.hover();
  await expect(tooltip).toBeVisible();
  await tooltip.hover();
  await expect(tooltip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tooltip).toBeHidden();
  await expect(input).toHaveValue('保留关键词');
  await expect(input).toBeFocused();
  await page.mouse.move(1, 1);
  await input.hover();
  await expect(tooltip).toBeVisible();
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await expect(tooltip).toBeHidden();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await input.hover();
  await expect(tooltip).toBeVisible();
  expect(
    await page.locator('#search-shortcuts').evaluate((node) => node.getAnimations().length),
  ).toBe(0);
  await input.fill('继续输入');
  await expect(tooltip).toBeHidden();
  expect(collectionApi.writes).toHaveLength(0);
});

test('Android long press on the engine opens guidance before the native picker takes over', async ({
  collectionApi,
  page,
}, testInfo) => {
  test.skip(
    !testInfo.project.use.hasTouch,
    'Native touch gesture is exercised in the mobile project.',
  );
  const cdp = await page.context().newCDPSession(page),
    box = await boxOf(page.locator('#search-engine'));
  await cdp.send('Input.synthesizeTapGesture', {
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
    duration: 850,
    gestureSourceType: 'touch',
  });
  await settled(page);
  await expect(page.getByRole('tooltip')).toBeVisible();
  await expect(page.locator('#search-engine')).toHaveValue('google');
  expect(collectionApi.writes).toHaveLength(0);
});

test('mobile long press stays available while filtering bookmarks', async ({
  collectionApi,
  page,
}, testInfo) => {
  test.skip(
    !testInfo.project.use.hasTouch,
    'Native touch gesture is exercised in the mobile project.',
  );
  await page.locator('#search').fill('/正在整理');
  const cdp = await page.context().newCDPSession(page),
    box = await boxOf(page.locator('#search-scope'));
  await cdp.send('Input.synthesizeTapGesture', {
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
    duration: 850,
    gestureSourceType: 'touch',
  });
  await settled(page);
  await expect(page.getByRole('tooltip')).toBeVisible({ timeout: 1000 });
  await expect(page.locator('#search')).toHaveValue('/正在整理');
  await expect(page.locator('#main .link-card')).toHaveCount(6);
  expect(collectionApi.writes).toHaveLength(0);
});

for (const cancelFirst of [false, true])
  test(`Android context-menu long press survives pointer cancellation ${cancelFirst ? 'before' : 'after'} recognition`, async ({
    collectionApi,
    page,
  }, testInfo) => {
    test.skip(
      !testInfo.project.use.hasTouch,
      'Android browser takeover is exercised in the mobile project.',
    );
    const cdp = await page.context().newCDPSession(page),
      box = await boxOf(page.locator('#search-engine'));
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
    });
    if (cancelFirst)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    // Android can recognise a long press before our timer, then cancel pointer events.
    const prevented = await page.locator('#search-engine').evaluate((node) => {
      const event = new PointerEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        pointerType: 'touch',
      });
      node.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(prevented).toBe(true);
    await expect(page.getByRole('tooltip')).toBeVisible({ timeout: 1000 });
    if (!cancelFirst)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await settled(page);
    await expect(page.getByRole('tooltip')).toBeVisible({ timeout: 1000 });
    await expect(page.locator('#search-engine')).toHaveValue('google');
    expect(await page.locator('#search-engine').evaluate((node) => node.matches(':open'))).toBe(
      false,
    );
    expect(collectionApi.writes).toHaveLength(0);
  });

test('native long press shows compact guidance without switching engines or losing the query', async ({
  collectionApi,
  page,
}, testInfo) => {
  test.skip(!testInfo.project.use.hasTouch, 'Long press guidance is exercised on mobile.');
  await page.setViewportSize({ width: 320, height: 568 });
  const input = page.locator('#search');
  await input.fill('保留这些关键词');
  await expect(page.getByRole('tooltip')).toBeHidden();
  const cdp = await page.context().newCDPSession(page),
    box = await boxOf(page.locator('#search-scope'));
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
  });
  await expect(page.getByRole('tooltip')).toBeVisible();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await settled(page);
  await expect(page.getByRole('tooltip')).toBeVisible();
  await expect(page.locator('.search-help__items .search-help__touch')).toBeVisible();
  await expect(page.locator('p.search-help__touch')).toBeVisible();
  await expect(page.locator('p.search-help__keyboard')).toBeHidden();
  await expect(page.locator('#search-engine')).toHaveValue('google');
  await expect(input).toHaveValue('保留这些关键词');
  await expect(input).toBeFocused();
  const bounds = await page.getByRole('tooltip').evaluate((node) => {
    const r = node.getBoundingClientRect();
    return {
      left: r.left,
      right: r.right,
      bottom: r.bottom,
      width: innerWidth,
      height: innerHeight,
    };
  });
  expect(bounds.left).toBeGreaterThanOrEqual(0);
  expect(bounds.right).toBeLessThanOrEqual(bounds.width);
  expect(bounds.bottom).toBeLessThanOrEqual(bounds.height);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).toBeHidden();
  await expect(input).toHaveValue('保留这些关键词');
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await expect
    .poll(() => page.locator('#search-engine').evaluate((node) => node.matches(':open')))
    .toBe(true);
  await page.keyboard.press('Escape');
  expect(collectionApi.writes).toHaveLength(0);
});
