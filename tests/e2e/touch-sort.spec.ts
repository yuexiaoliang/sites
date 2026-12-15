import { boxOf, test, expect, settled } from '../helpers/board.ts';
for (const kind of ['link', 'section'])
  test(`mobile scrolling from a ${kind} grip never starts a drag or saves a new order`, async ({
    collectionApi,
    page,
  }, testInfo) => {
    test.skip(
      !testInfo.project.use.hasTouch,
      'Native touch scrolling is exercised in the mobile project.',
    );
    const original = JSON.stringify(collectionApi.saved);
    const selector = kind === 'link' ? '[data-grip="before-0"]' : '[data-section-grip="before"]';
    const box = await boxOf(page.locator(selector));
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const input = await page.context().newCDPSession(page);
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    for (const dy of [20, 50, 100, 150])
      await input.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: point.x + 2, y: point.y - dy }],
      });
    const dragging = await page.evaluate(
      () =>
        document.body.classList.contains('is-dragging') ||
        Boolean(document.querySelector('.section-sorter')),
    );
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect(dragging).toBe(false);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(20);
    expect(collectionApi.writes).toHaveLength(0);
    expect(JSON.stringify(collectionApi.saved)).toBe(original);
  });

for (const kind of ['link', 'section'])
  test(`mobile long press intentionally picks up a ${kind} and keeps dragging usable`, async ({
    collectionApi,
    page,
  }, testInfo) => {
    test.skip(
      !testInfo.project.use.hasTouch,
      'Native long press is exercised in the mobile project.',
    );
    const selector = kind === 'link' ? '[data-grip="before-0"]' : '[data-section-grip="before"]';
    const active = page.locator(kind === 'link' ? '.drag-ghost' : '.section-sorter');
    const box = await boxOf(page.locator(selector));
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const input = await page.context().newCDPSession(page);
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await expect(active).toHaveCount(0);
    await expect(active).toBeVisible();
    const scrollBefore = await page.evaluate(() => scrollY);
    const destination = await boxOf(
      page.locator(kind === 'link' ? '[data-link-id="before-2"]' : '[data-sort-section="after"]'),
    );
    const end = {
      x: kind === 'link' ? point.x : destination.x + destination.width / 2,
      y: destination.y + destination.height * 0.75,
    };
    for (const ratio of [0.2, 0.5, 1])
      await input.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [
          { x: point.x + (end.x - point.x) * ratio, y: point.y + (end.y - point.y) * ratio },
        ],
      });
    expect(await page.evaluate(() => scrollY)).toBe(scrollBefore);
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(active).toHaveCount(0);
    await expect(page.locator('#save-state')).toHaveText('已同步');
    if (kind === 'link') expect(collectionApi.saved.sections[0].links[2].id).toBe('before-0');
    else expect(collectionApi.saved.sections[2].id).toBe('before');
    expect(collectionApi.writes).toHaveLength(1);
  });

for (const kind of ['link', 'section'])
  test(`mobile releasing a held ${kind} without moving never changes order or scrolls the page`, async ({
    collectionApi,
    page,
  }, testInfo) => {
    test.skip(
      !testInfo.project.use.hasTouch,
      'Native hold and release is exercised in the mobile project.',
    );
    const original = JSON.stringify(collectionApi.saved),
      scrollBefore = await page.evaluate(() => scrollY);
    const box = await boxOf(
      page.locator(kind === 'link' ? '[data-grip="before-0"]' : '[data-section-grip="before"]'),
    );
    const input = await page.context().newCDPSession(page);
    await input.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
    });
    await expect(page.locator(kind === 'link' ? '.drag-ghost' : '.section-sorter')).toBeVisible();
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.locator('.drag-ghost,.section-sorter')).toHaveCount(0);
    await settled(page);
    expect(await page.evaluate(() => scrollY)).toBe(scrollBefore);
    expect(JSON.stringify(collectionApi.saved)).toBe(original);
    expect(collectionApi.writes).toHaveLength(0);
  });

for (const kind of ['link', 'section'])
  test(`mobile releasing or cancelling a ${kind} before the hold completes never starts a delayed drag`, async ({
    collectionApi,
    page,
  }, testInfo) => {
    test.skip(
      !testInfo.project.use.hasTouch,
      'Native touch cancellation is exercised in the mobile project.',
    );
    await page.clock.install();
    const box = await boxOf(
      page.locator(kind === 'link' ? '[data-grip="before-0"]' : '[data-section-grip="before"]'),
    );
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const input = await page.context().newCDPSession(page);
    for (const type of ['touchEnd', 'touchCancel'] as const) {
      await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await input.send('Input.dispatchTouchEvent', { type, touchPoints: [] });
      await page.clock.fastForward(800);
      await expect(page.locator('.drag-ghost,.section-sorter')).toHaveCount(0);
      expect(collectionApi.writes).toHaveLength(0);
    }
  });

test('native long press keeps the picked section attached through popup creation and release', async ({
  collectionApi,
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Touch input is covered by the mobile project.');
  await page
    .locator('[data-section-id="before"]')
    .evaluate((node) => node.scrollIntoView({ block: 'start', behavior: 'instant' }));
  const handle = await boxOf(page.locator('[data-section-grip="before"]'));
  const point = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 };
  const input = await page.context().newCDPSession(page);
  await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await expect(page.locator('.section-sorter')).toHaveCount(0);
  await expect(page.locator('.section-sorter')).toBeVisible();
  await settled(page);
  const destination = await boxOf(page.locator('[data-sort-section="after"]'));
  await input.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: destination.x + destination.width / 2, y: destination.y + destination.height / 2 },
    ],
  });
  await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.locator('.section-sorter')).toHaveCount(0);
  await expect(page.locator('#main > .group').nth(2)).toHaveAttribute('data-section-id', 'before');
  await expect(page.locator('#save-state')).toHaveText('已同步');
  expect(collectionApi.saved.sections.slice(0, 3).map((s) => s.id)).toEqual([
    'target',
    'after',
    'before',
  ]);
  await input.detach();
});
