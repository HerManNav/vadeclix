import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const logo = '/assets/brand.svg';
const gif = '/brand-assets/vadeclix-fiel.gif';

async function requireWorkerMap(page) {
  test.skip(!await page.evaluate(() => typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function'),
    'The browser uses the static poster because it has no transferable canvas.');
}

test('uses the same Fiel mark in the navigation, footer and favicon', async ({ page }) => {
  for (const [url, size] of [['/', 2], ['/legal', 1]]) {
    await page.goto(url);
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', logo);
    const marks = page.locator('.brand img');
    await expect(marks).toHaveCount(size);
    for (const mark of await marks.all()) {
      await expect(mark).toHaveAttribute('src', logo);
      expect(await mark.evaluate(async (img) => {
        await img.decode();
        return img.naturalWidth > 0;
      })).toBe(true);
    }
  }
});

test('the 1080-pixel marketing GIF matches the live logo and preserves its transparent corners', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Compares the same shared logo files once.');
  await page.route(`**${gif}`, (route) => route.fulfill({
    path: fileURLToPath(new URL(`..${gif}`, import.meta.url)),
    contentType: 'image/gif',
  }));
  await page.goto('/');
  const comparison = await page.evaluate(async ({ logo, gif }) => {
    async function pixels(url) {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1080;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return { image, values: context.getImageData(0, 0, canvas.width, canvas.height).data };
    }

    const [source, exported] = await Promise.all([pixels(logo), pixels(gif)]);
    const width = exported.image.naturalWidth;
    const height = exported.image.naturalHeight;
    const lastPixel = width * height - 1;
    const corners = [0, width - 1, lastPixel - width + 1, lastPixel].map((index) => exported.values[index * 4 + 3]);
    let coverageChanges = 0;
    let opaquePixels = 0;
    let channelError = 0;
    for (let index = 0; index < source.values.length; index += 4) {
      if ((source.values[index + 3] >= 128) !== (exported.values[index + 3] >= 128)) coverageChanges++;
      // GIF allows one transparent color. Compare solid fills separately from the antialiased SVG edge.
      if (source.values[index + 3] === 255 && exported.values[index + 3] === 255) {
        opaquePixels++;
        for (let channel = 0; channel < 3; channel++) {
          channelError += Math.abs(source.values[index + channel] - exported.values[index + channel]);
        }
      }
    }
    return { width, height, corners, coverageError: coverageChanges / (1080 * 1080), meanChannelError: channelError / (opaquePixels * 3) };
  }, { logo, gif });
  expect(comparison).toMatchObject({ width: 1080, height: 1080, corners: [0, 0, 0, 0] });
  expect(comparison.coverageError).toBeLessThan(.003);
  expect(comparison.meanChannelError).toBeLessThan(1.5);
});

test('the fallback map matches the rendered resting view, including the landmark silhouettes', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Compares the shared map asset against the reference projection once.');
  await page.goto('/');
  const comparison = await page.locator('.map-fallback').evaluate(async (image) => {
    await image.decode();
    const { paintCity } = await import('/city-map.js');
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    const fallback = context.getImageData(0, 0, canvas.width, canvas.height).data;

    function renderFrame(yaw) {
      paintCity(canvas, yaw, 1.25);
      return context.getImageData(0, 0, canvas.width, canvas.height).data;
    }

    function distanceFromFallback(frame, x = 0, y = 0, width = canvas.width, height = canvas.height) {
      let difference = 0;
      for (let row = y; row < y + height; row++) {
        const start = (row * canvas.width + x) * 4;
        const end = start + width * 4;
        for (let index = start; index < end; index++) {
          difference += Math.abs(frame[index] - fallback[index]);
        }
      }
      return difference / (width * height * 4);
    }

    const restingFrame = renderFrame(undefined);
    // A missing landmark can disappear into the average across the full tile.
    // Sample its silhouette separately in the 900 × 650 fallback.
    const landmarks = [
      { name: 'Font Màgica', rect: [208, 389, 39, 30] },
      { name: 'Camp Nou', rect: [111, 308, 58, 43] },
      { name: 'Park Güell', rect: [398, 205, 59, 38] },
      { name: 'Tres Xemeneies', rect: [738, 191, 59, 98] },
    ];
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
      restingError: distanceFromFallback(restingFrame),
      rotatedError: distanceFromFallback(renderFrame(.2)),
      landmarkErrors: landmarks.map(({ name, rect }) => ({ name, error: distanceFromFallback(restingFrame, ...rect) })),
    };
  });
  expect(comparison).toMatchObject({ width: 900, height: 650 });
  expect(comparison.restingError).toBeLessThan(5);
  expect(comparison.rotatedError).toBeGreaterThan(comparison.restingError * 2);
  for (const { name, error } of comparison.landmarkErrors) {
    // Allow local variation from lossy WebP compression around thin outlines.
    expect(error, name).toBeLessThan(8);
  }
});

test('keeps building brightness steady through the rotation angles that used to flash', async ({ page }) => {
  await page.goto('/');
  const samples = await page.evaluate(async () => {
    const { paintCity } = await import('/city-map.js');
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });

    // These crops use backing pixels at density 1.5. Across this angular step
    // every building moves much less than one pixel, even at the map's edge.
    const regions = [
      { name: 'Sagrada Família spires', yaw: -.3191003, rect: [568, 234, 66, 108] },
      { name: 'Torre Glòries façade', yaw: -.1009341, rect: [721, 300, 39, 84] },
      { name: 'City at the turn', yaw: 0, rect: [50, 160, 1020, 525] },
      // Neighboring rooftops used to swap draw order in each waterfront cluster.
      { name: 'Western rooftops during the entrance', yaw: .02037483, rect: [369, 429, 13, 24] },
      { name: 'Central rooftops', yaw: -.04981386, rect: [521, 450, 17, 21] },
      { name: 'Eastern rooftops', yaw: -.04819094, rect: [745, 428, 17, 24] },
      { name: 'City from the east', yaw: Math.PI / 2, rect: [50, 60, 980, 680] },
      { name: 'City from the inland side', yaw: Math.PI, rect: [50, 60, 980, 680] },
      { name: 'City from the west', yaw: -Math.PI / 2, rect: [50, 60, 980, 680] },
    ];
    function brightness(frame, index) {
      return .2126 * frame[index] + .7152 * frame[index + 1] + .0722 * frame[index + 2];
    }
    return regions.map(({ name, yaw, rect }) => {
      function pixels(angle) {
        paintCity(canvas, angle, 1.5);
        return context.getImageData(...rect).data;
      }

      const before = pixels(yaw - .000002);
      const at = pixels(yaw);
      const after = pixels(yaw + .000002);
      let solidPixels = 0;
      let flashes = 0;
      for (let i = 0; i < before.length; i += 4) {
        if (before[i + 3] < 240) continue;
        solidPixels++;
        const initial = brightness(before, i);
        if (Math.max(Math.abs(brightness(at, i) - initial), Math.abs(brightness(after, i) - initial)) > 12) flashes++;
      }
      return { name, fraction: flashes / solidPixels };
    });
  });

  for (const { name, fraction } of samples) {
    expect(fraction, name).toBeLessThan(.005);
  }
});

test('keeps the worker map rotating during visible scroll and pauses it when covered', async ({ page }) => {
  await requireWorkerMap(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    window.mapDraws = 0;
    window.mapCommands = [];
    window.mapScrollModes = [];
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (message, ...args) {
      if (message === 'resume' || message === 'pause') window.mapCommands.push(message);
      if (message.type === 'scroll') window.mapScrollModes.push(message.active);
      return send.call(this, message, ...args);
    };
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.matches('.city-map')) window.mapDraws++;
      return clear.apply(this, args);
    };
  });
  await page.goto('/');
  await expect(page.locator('.city-map')).toHaveAttribute('data-rendered', 'true');
  const compact = await page.evaluate(() => matchMedia('(pointer: coarse), (max-width: 48rem)').matches);
  await expect.poll(() => page.locator('.city-map').evaluate(async (canvas) => {
    const bitmap = await createImageBitmap(canvas);
    const { width } = bitmap;
    bitmap.close();
    return width;
  })).toBe(compact ? 720 : 1080);

  const animated = await page.locator('.city-map').evaluate(async (canvas) => {
    window.mapCommands.length = 0;
    let firstFrame;
    let changed = false;
    // Sample while moving down and back. The visible map must keep changing.
    for (const y of [5, 20, 35, 50, 65, 80, 65, 50, 35, 20, 5]) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const frame = canvas.toDataURL();
      firstFrame ??= frame;
      changed ||= frame !== firstFrame;
    }
    return changed;
  });
  await expect(page.locator('.city-map')).toBeInViewport();
  expect(animated).toBe(true);
  expect(await page.evaluate(() => window.mapCommands)).toEqual([]);
  expect(await page.evaluate(() => window.mapDraws)).toBe(0);
  await expect.poll(() => page.evaluate(() => window.mapScrollModes)).toEqual(compact ? [true, false] : []);

  await test.step('keep the worker paused under the plans slide until the map is uncovered', async () => {
    await page.evaluate(() => {
      window.mapCommands.length = 0;
      const edge = document.querySelector('#planes').getBoundingClientRect().top;
      const header = document.querySelector('.site-header').getBoundingClientRect().bottom;
      window.scrollBy({ top: edge - header + 4, behavior: 'instant' });
    });
    await expect(page.locator('.city-map')).toBeInViewport();
    expect(await page.evaluate(() => {
      const mapTop = document.querySelector('.hero-art').getBoundingClientRect().top;
      const header = document.querySelector('.site-header').getBoundingClientRect().bottom;
      return document.querySelector('#planes').getBoundingClientRect().top <= Math.max(header, mapTop);
    })).toBe(true);
    await expect.poll(() => page.evaluate(() => window.mapCommands)).toEqual(['pause']);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.mapCommands)).toEqual(['pause']);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect.poll(() => page.evaluate(() => window.mapCommands)).toEqual(['pause', 'resume']);
  });
});

test('starts the map even if a touch is held when the worker becomes ready', async ({ page }) => {
  await requireWorkerMap(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args);
        this.addEventListener('message', (event) => {
          if (event.data !== 'ready' || window.releaseWorker) return;
          event.stopImmediatePropagation();
          window.releaseWorker = () => this.dispatchEvent(new MessageEvent('message', { data: 'ready' }));
        });
      }
    };
  });
  await page.goto('/');
  await page.waitForFunction(() => window.releaseWorker);
  const canvas = page.locator('.city-map');
  await page.dispatchEvent('body', 'touchstart', { touches: [{ identifier: 1, clientX: 60, clientY: 90 }] });
  await page.evaluate(() => window.releaseWorker());
  await expect(canvas).toHaveAttribute('data-rendered', 'true');
  await page.dispatchEvent('body', 'touchend', { touches: [] });
});

test('drags the map through a half turn with the primary pointer and returns to rest', async ({ page, context, baseURL, browserName, hasTouch }) => {
  await requireWorkerMap(page);
  test.skip(hasTouch && browserName !== 'chromium', 'Native touch sequences use the Chromium DevTools Protocol.');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await context.addCookies([{ name: 'vadeclix_preferencia', value: 'rechazadas', url: baseURL }]);
  await page.goto('/');
  const canvas = page.locator('.city-map[data-rendered]');
  await expect(canvas).toBeVisible();
  const bounds = await canvas.boundingBox();
  const x = Math.round(bounds.x + bounds.width * (hasTouch ? .025 : .16));
  const y = Math.round(bounds.y + bounds.height * .56);
  const frame = () => canvas.evaluate((element) => {
    const thumb = document.createElement('canvas');
    thumb.width = 64;
    thumb.height = 46;
    const ctx = thumb.getContext('2d');
    ctx.drawImage(element, 0, 0, 64, 46);
    return Array.from(ctx.getImageData(0, 0, 64, 46).data);
  });
  const difference = (a, b) => a.reduce((sum, pixel, index) => sum + Math.abs(pixel - b[index]), 0) / a.length;
  const cdp = hasTouch ? await context.newCDPSession(page) : null;
  const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
  });
  const move = (x) => hasTouch ? touch('touchMove', x) : page.mouse.move(x, y);
  if (hasTouch) {
    await touch('touchStart', x);
    await move(x + 14);
  } else {
    await page.mouse.move(x, y);
    for (const button of ['right', 'middle']) {
      await page.mouse.down({ button });
      await move(x + 35);
      await expect(canvas).not.toHaveAttribute('data-grabbed');
      const automatic = await frame();
      await expect.poll(async () => difference(await frame(), automatic)).toBeGreaterThan(0);
      await page.mouse.up({ button });
      await move(x);
    }
    await page.mouse.down();
  }
  await expect(canvas).toHaveAttribute('data-grabbed', '');
  await move(x);
  await page.waitForTimeout(100);
  const start = await frame();
  const turnWidth = bounds.width * (hasTouch ? 1.9 : 1.6);
  const dragTo = (turns) => move(x + turnWidth * turns);
  let previous = start;
  for (const turns of [.25, .5, .25, 0]) {
    await dragTo(turns);
    await expect.poll(async () => difference(await frame(), previous)).toBeGreaterThan(5);
    previous = await frame();
  }
  // Dragging back to the starting point restores the initial view.
  expect(difference(previous, start)).toBeLessThan(10);

  await dragTo(.5);
  await expect.poll(async () => difference(await frame(), start)).toBeGreaterThan(5);
  const held = await frame();
  await page.waitForTimeout(240);
  expect(difference(await frame(), held)).toBe(0);
  expect(await page.evaluate(() => scrollY)).toBe(0);

  // The worker draws a resting frame before starting the loop again.
  await page.evaluate(async () => {
    const map = document.querySelector('.city-map');
    const rest = document.createElement('canvas');
    const { paintCity } = await import('/city-map.js');
    const bitmap = await createImageBitmap(map);
    paintCity(rest, undefined, bitmap.width / 720);
    const thumbnail = document.createElement('canvas');
    thumbnail.width = 96;
    thumbnail.height = 68;
    const ctx = thumbnail.getContext('2d');
    const pixels = (surface) => {
      ctx.clearRect(0, 0, 96, 68);
      ctx.drawImage(surface, 0, 0, 96, 68);
      return ctx.getImageData(0, 0, 96, 68).data;
    };
    const resting = pixels(rest);
    const distanceFromRest = () => pixels(map).reduce((sum, value, index) => sum + Math.abs(value - resting[index]), 0) / resting.length;
    const heldDistance = distanceFromRest();
    window.returnDistance = { from: heldDistance, closest: heldDistance, nearRestAt: null };
    const until = performance.now() + 2400;
    function sample(time) {
      const distance = distanceFromRest();
      window.returnDistance.closest = Math.min(window.returnDistance.closest, distance);
      if (distance < 5.5) window.returnDistance.nearRestAt ??= time;
      if (performance.now() < until) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  const releasedAt = await page.evaluate(() => performance.now());
  if (hasTouch) await touch('touchEnd');
  else await page.mouse.up();
  await expect(canvas).not.toHaveAttribute('data-grabbed');
  await expect.poll(() => page.evaluate(() => window.returnDistance.closest)).toBeLessThan(5.5);
  const distance = await page.evaluate(() => window.returnDistance);
  expect(distance.from).toBeGreaterThan(distance.closest + 1.5);
  expect(distance.nearRestAt - releasedAt).toBeGreaterThan(650);
  const resumed = await frame();
  await expect.poll(async () => difference(await frame(), resumed)).toBeGreaterThan(0);
});

test('scrolls normally when a vertical swipe begins on the map', async ({ page, context, baseURL, browserName, hasTouch }) => {
  test.skip(!hasTouch || browserName !== 'chromium', 'Native touch sequences use the Chromium DevTools Protocol.');
  await requireWorkerMap(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await context.addCookies([{ name: 'vadeclix_preferencia', value: 'rechazadas', url: baseURL }]);
  await page.goto('/');
  const canvas = page.locator('.city-map[data-rendered]');
  await expect(canvas).toBeVisible();
  const bounds = await canvas.boundingBox();
  const x = Math.round(bounds.x + bounds.width / 2);
  const y = Math.round(bounds.y + bounds.height / 2);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let step = 1; step <= 8; step++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - step * 18 }] });
  }
  await expect(canvas).not.toHaveAttribute('data-grabbed');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(50);
});

test('keeps the map visible if the animation worker fails to load', async ({ page }) => {
  await requireWorkerMap(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      constructor() {
        super('/missing-worker.js', { type: 'module' });
        this.addEventListener('error', () => { window.mapWorkerFailed = true; });
      }
    };
  });
  await page.goto('/');
  await page.waitForFunction(() => window.mapWorkerFailed);
  await expect(page.locator('.map-fallback')).toBeVisible();
  await expect(page.locator('.city-map')).toBeHidden();
  await expect(page.getByRole('link', { name: 'Ver planes' })).toBeVisible();
});

test('shows the static map on browsers without transferable canvas', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.transferControlToOffscreen = undefined;
    window.Worker = class { constructor() { window.attemptedMapWorker = true; } };
  });
  await page.clock.install();
  await page.goto('/');
  await page.clock.runFor(1200);
  await expect(page.locator('.map-fallback')).toBeVisible();
  await expect(page.locator('.city-map')).toBeHidden();
  expect(await page.evaluate(() => window.attemptedMapWorker)).toBeUndefined();
});

test('restores the static artwork when motion preferences change, then resumes the canvas', async ({ page }) => {
  await requireWorkerMap(page);
  await page.goto('/');
  const canvas = page.locator('.city-map');
  const fallback = page.locator('.map-fallback');
  await expect(fallback).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(canvas).toHaveAttribute('data-rendered', 'true');
  await expect(fallback).toBeHidden();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(canvas).not.toHaveAttribute('data-rendered');
  await expect(fallback).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(canvas).toBeVisible();
  await expect(fallback).toBeHidden();
});
