import { expect, test } from '@playwright/test';

test.use({
  reducedMotion: 'no-preference',
  launchOptions: {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    ignoreDefaultArgs: ['--hide-scrollbars'],
    args: ['--disable-features=OverlayScrollbar,OverlayScrollbars,FluentOverlayScrollbar'],
  },
});

async function watchSlides(page) {
  await page.goto('/');
  return page.evaluateHandle(async () => {
    await document.fonts.ready;
    const slides = [...document.querySelectorAll('main .page-slide > section')];
    const headings = slides.map((slide) => document.getElementById(slide.getAttribute('aria-labelledby')));
    const headingOffsets = headings.map((heading, i) => heading.getBoundingClientRect().top - slides[i].getBoundingClientRect().top);
    const stats = { maxPositionError: 0, maxJump: 0, down: {}, up: {} };
    let previousY = scrollY;
    let previousTops = slides.map((slide) => slide.getBoundingClientRect().top);

    function sample() {
      const y = scrollY;
      const delta = y - previousY;
      const rects = slides.map((slide) => slide.getBoundingClientRect());
      const headerBottom = document.querySelector('.site-header').getBoundingClientRect().bottom;
      for (const [i, slide] of slides.entries()) {
        const rect = rects[i];
        const track = slide.parentElement.getBoundingClientRect();
        const style = getComputedStyle(slide);
        // A native sticky panel travels with its track, pins, then leaves at the track end.
        const expected = style.position === 'sticky'
          ? Math.min(Math.max(track.top, parseFloat(style.top)), track.bottom - rect.height)
          : track.top;
        const headingTop = headings[i].getBoundingClientRect().top;
        stats.maxPositionError = Math.max(stats.maxPositionError, Math.abs(headingTop - expected - headingOffsets[i]));

        // Even when a sample crosses either sticky boundary, the panel can move
        // between zero and the scroll distance, always in the same direction.
        const travel = previousTops[i] - rect.top;
        stats.maxJump = Math.max(stats.maxJump, Math.min(0, delta) - travel, travel - Math.max(0, delta));

        if (!i || Math.abs(delta) <= 1) continue;
        const outgoing = rects[i - 1];
        // Count a cover only while the old panel is pinned and the new panel advances.
        if (Math.abs(previousTops[i - 1] - outgoing.top) > 1 || Math.abs(travel) <= 1) continue;
        const top = Math.max(rect.top, outgoing.top, headerBottom);
        const bottom = Math.min(rect.bottom, outgoing.bottom, innerHeight);
        if (bottom - top < 20) continue;
        // Skip the independent cookie/header overlays when checking section paint order.
        const painted = document.elementsFromPoint(innerWidth / 2, (top + bottom) / 2)
          .map((element) => element.closest('.page-slide > section')).find(Boolean);
        if (painted === slide) stats[delta > 0 ? 'down' : 'up'][headings[i].id] = true;
      }
      previousY = y;
      previousTops = rects.map((rect) => rect.top);
    }

    window.addEventListener('scroll', sample, { passive: true });
    return stats;
  });
}

async function expectSmoothOverlap(stats) {
  const result = await stats.jsonValue();
  expect(result.maxPositionError, 'heading follows the native panel position').toBeLessThanOrEqual(1);
  expect(result.maxJump, 'no overshoot or motion against the scroll direction').toBeLessThanOrEqual(1);
  const handoffs = { 'plans-title': true, 'examples-title': true, 'contact-title': true };
  expect(result.down, 'each incoming section paints over the outgoing section').toEqual(handoffs);
  expect(result.up, 'reversing the gesture uncovers each previous section').toEqual(handoffs);
}

test.describe('desktop scrollbar', () => {
  test.skip(({ browserName, hasTouch }) => browserName !== 'chromium' || hasTouch, 'Requires a desktop Chromium scrollbar.');

  test('keeps content aligned while the native scrollbar thumb is dragged down and back', async ({ page }) => {
    const stats = await watchSlides(page);
    const { width, height, contentWidth, contentHeight } = await page.evaluate(() => ({
      width: innerWidth, height: innerHeight,
      contentWidth: document.documentElement.clientWidth, contentHeight: document.documentElement.scrollHeight,
    }));
    expect(width - contentWidth).toBeGreaterThan(0);
    const x = (width + contentWidth) / 2;
    const thumbCenter = height * height / contentHeight / 2;
    await page.mouse.move(x, thumbCenter);
    await page.mouse.down();
    try {
      await page.mouse.move(x, height - 2, { steps: 60 });
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(contentHeight - height - 2);
      await page.mouse.move(x, thumbCenter, { steps: 60 });
      await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(2);
    } finally {
      await page.mouse.up();
    }
    await expectSmoothOverlap(stats);
  });
});

test.describe('touch scrolling', () => {
  test.skip(({ browserName, hasTouch }) => browserName !== 'chromium' || !hasTouch, 'Touch input uses the Chromium DevTools Protocol.');

  test('tracks native touch swipes to the footer and back with the cookie notice open', async ({ page }) => {
    const stats = await watchSlides(page);
    await expect(page.getByRole('region', { name: 'Cookies' })).toBeVisible();
    const cdp = await page.context().newCDPSession(page);
    const { width, height } = page.viewportSize();
    const maxSwipes = await page.evaluate(() => Math.ceil(document.documentElement.scrollHeight / (innerHeight * .35)) + 2);
    const touchPoints = (y) => [{ x: width * .45, y: height * y }];
    async function swipe(start, end) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touchPoints(start) });
      for (let step = 1; step <= 12; step++) {
        const y = start + (end - start) * step / 12;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touchPoints(y) });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    for (const down of [true, false]) {
      const distanceToEdge = () => page.evaluate((down) => {
        const root = document.scrollingElement;
        return down ? root.scrollHeight - root.clientHeight - root.scrollTop : root.scrollTop;
      }, down);
      for (let attempt = 0; attempt < maxSwipes && await distanceToEdge() > 2; attempt++) {
        if (down) await swipe(.75, .15);
        else await swipe(.15, .75);
      }
      await expect.poll(distanceToEdge).toBeLessThanOrEqual(2);
    }
    await expectSmoothOverlap(stats);
  });
});
