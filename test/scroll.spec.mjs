import { expect, test } from '@playwright/test';

test.use({
  reducedMotion: 'no-preference',
  launchOptions: {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    ignoreDefaultArgs: ['--hide-scrollbars'],
    args: ['--disable-features=OverlayScrollbar,OverlayScrollbars,FluentOverlayScrollbar'],
  },
});

// A heading's viewport top + scrollY must stay at its document position during
// manual scrolling. Sampling scroll events also catches movement between stops.
async function watchHeadings(page) {
  await page.goto('/');
  return page.evaluateHandle(async () => {
    await document.fonts.ready;
    const headings = [...document.querySelectorAll('main h1, main h2')];
    const original = headings.map((heading) => heading.getBoundingClientRect().top + scrollY);
    const stats = { maxDrift: 0, seen: {} };
    window.addEventListener('scroll', () => {
      for (const [index, heading] of headings.entries()) {
        const rect = heading.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > innerHeight) continue;
        stats.seen[heading.id] = true;
        const drift = Math.abs(rect.top + scrollY - original[index]);
        stats.maxDrift = Math.max(stats.maxDrift, drift);
      }
    }, { passive: true });
    return stats;
  });
}

test.describe('desktop scrollbar', () => {
  test.skip(({ browserName, hasTouch }) => browserName !== 'chromium' || hasTouch, 'Requires a desktop Chromium scrollbar.');

  test('keeps content aligned while the native scrollbar thumb is dragged down and back', async ({ page }) => {
    const stats = await watchHeadings(page);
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
    expect((await stats.jsonValue()).maxDrift).toBeLessThanOrEqual(1);
  });
});

test.describe('touch scrolling', () => {
  test.skip(({ browserName, hasTouch }) => browserName !== 'chromium' || !hasTouch, 'Touch input uses the Chromium DevTools Protocol.');

  test('tracks native touch swipes to the footer and back with the cookie notice open', async ({ page }) => {
    const stats = await watchHeadings(page);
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
    const result = await stats.jsonValue();
    expect(result.seen).toMatchObject({ 'plans-title': true, 'examples-title': true, 'contact-title': true });
    expect(result.maxDrift).toBeLessThanOrEqual(1);
  });
});
