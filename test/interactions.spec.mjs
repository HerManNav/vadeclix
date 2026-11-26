import { expect, test } from '@playwright/test';

// A section's text, canvas and cards inherit the visual effect of a filtered ancestor.
function blurStrengthAt(locator) {
  return locator.evaluate((element) => {
    for (let node = element; node; node = node.parentElement) {
      const filter = getComputedStyle(node).filter;
      if (filter === 'blur(1.65px)') return 1;
      const reference = filter.match(/#(slide-blur-\d+)/u);
      if (reference) {
        const composite = document.getElementById(reference[1]).querySelector('feComposite');
        return Number(composite.getAttribute('k2'));
      }
    }
    return 0;
  });
}

async function scrollIntoCover(page, incomingId, fraction) {
  await page.locator(incomingId).evaluate((incoming, fraction) => {
    const outgoing = incoming.previousElementSibling.querySelector('section');
    const header = document.querySelector('.site-header').getBoundingClientRect().bottom;
    const height = outgoing.getBoundingClientRect().height;
    const pinTop = Math.min(header, innerHeight - height);
    const covered = Math.min(height, innerHeight - header) * fraction;
    const start = incoming.getBoundingClientRect().top + scrollY - height - pinTop;
    window.scrollTo({ top: start + covered, behavior: 'instant' });
  }, fraction);
}

test('loads locally without tracking and keeps the saved choice when preferences close with Escape', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL).origin;
  const external = [];
  const pageErrors = [];
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (new URL(url).origin === origin) return route.continue();
    external.push(url);
    return route.abort();
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  const banner = page.getByRole('region', { name: 'Cookies' });
  await banner.getByRole('button', { name: 'Aceptar', exact: true }).click();
  const saved = await context.cookies();
  expect(saved).toEqual([expect.objectContaining({ name: 'vadeclix_preferencia', value: 'aceptadas', path: '/' })]);
  expect(Math.round((saved[0].expires - Date.now() / 1000) / 86400)).toBe(180);

  const preferences = page.getByRole('button', { name: 'Preferencias de cookies' });
  await preferences.click();
  await expect(banner.getByRole('heading')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(preferences).toBeFocused();
  await expect(banner).toBeHidden();
  expect(await context.cookies()).toEqual(saved);

  await preferences.click();
  await banner.getByRole('link', { name: 'Más información' }).click();
  await expect(page).toHaveURL(/\/legal#cookies$/u);
  await expect(page.getByRole('heading', { name: 'Política de cookies' })).toBeInViewport();
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Contacto' }).click();
  await expect(page).toHaveURL(/#contacto$/u);
  await expect(banner).toBeHidden();
  await page.getByRole('form').getByRole('link', { name: 'política de privacidad' }).click();
  await expect(page).toHaveURL(/\/legal#privacidad$/u);
  await expect(page.getByRole('heading', { name: 'Política de privacidad' })).toBeInViewport();
  expect(await context.cookies()).toEqual(saved);
  expect(external).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('keeps the latest plan face after rapid flips and moves keyboard focus to the callback form', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#planes');
  await page.getByRole('button', { name: 'Rechazar', exact: true }).click();
  const monthly = page.getByRole('tab', { name: 'Suscripción mensual' });
  const single = page.getByRole('tab', { name: 'Pago único' });
  const monthlyPanel = page.getByRole('tabpanel', { name: 'Suscripción mensual' });

  const copies = await page.getByRole('tablist').evaluate((tabs) => {
    const [monthly, single] = tabs.querySelectorAll('button');
    return [single, monthly, single, monthly].map((button) => {
      button.click();
      return document.querySelectorAll('.flip-copy').length;
    });
  });
  expect(copies).toEqual([1, 1, 1, 1]);
  await expect(monthly).toHaveAttribute('aria-selected', 'true');
  await expect(single).toHaveAttribute('aria-selected', 'false');
  await expect(single).toHaveAttribute('tabindex', '-1');
  await expect(page.getByRole('tabpanel')).toHaveCount(1);
  await expect(page.locator('.flip-copy')).toHaveCount(0);

  await monthly.focus();
  await page.keyboard.press('Tab');
  await expect(monthlyPanel).toBeFocused();
  const interest = monthlyPanel.getByRole('link', { name: '¡Me interesa!' });
  await interest.scrollIntoViewIfNeeded();
  await interest.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#contacto$/u);
  const form = page.getByRole('form', { name: 'Te llamamos' });
  await expect(form).toBeFocused();
  await expect(form).toHaveAttribute('data-highlight');
});

test('softens the outgoing content during each cover and sharpens it when scrolling back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.locator('[data-cover]').first().waitFor({ state: 'attached' });
  await page.evaluate(() => document.fonts.ready);
  const handoffs = [
    ['#planes', ['#hero-title', '.hero-art', '.hero-end'], '#plans-title'],
    ['#plantillas', ['#plans-title', '.price-card', '.features-card'], '#examples-title'],
    ['#contacto', ['#examples-title', '.example-card'], '#contact-title'],
  ];
  for (const [incoming, outgoingDetails, incomingHeading] of handoffs) {
    const headingBlur = () => blurStrengthAt(page.locator(outgoingDetails[0]));
    const ramp = [[0, 0], [.18, .2], [.34, .4], [.5, .6], [.66, .8], [.81, 1]];
    for (const [fraction, blur] of ramp) {
      await scrollIntoCover(page, incoming, fraction);
      await expect.poll(headingBlur).toBeCloseTo(blur, 2);
    }
    for (const selector of outgoingDetails) {
      const softness = () => blurStrengthAt(page.locator(selector).first());
      await expect.poll(softness, { message: selector + ' softens behind ' + incoming }).toBe(1);
    }
    expect(await blurStrengthAt(page.locator(incomingHeading))).toBe(0);
    expect(await blurStrengthAt(page.locator('.site-header'))).toBe(0);
    expect(await blurStrengthAt(page.locator('.callback-form'))).toBe(0);
    expect(await blurStrengthAt(page.locator('.copyright'))).toBe(0);
    for (const [fraction, blur] of ramp.slice(0, -1).reverse()) {
      await scrollIntoCover(page, incoming, fraction);
      await expect.poll(headingBlur).toBeCloseTo(blur, 2);
    }
  }
  // A fast thumb drag can cross several panel boundaries before the next frame.
  await scrollIntoCover(page, '#planes', .58);
  await expect.poll(() => blurStrengthAt(page.locator('#hero-title'))).toBe(.7);
  await scrollIntoCover(page, '#contacto', .58);
  await expect.poll(() => blurStrengthAt(page.locator('#examples-title'))).toBe(.7);
  await expect.poll(() => blurStrengthAt(page.locator('#hero-title'))).toBe(0);
  expect(await blurStrengthAt(page.locator('#plans-title'))).toBe(0);
  await scrollIntoCover(page, '#planes', .58);
  await expect.poll(() => blurStrengthAt(page.locator('#hero-title'))).toBe(.7);
  await expect.poll(() => blurStrengthAt(page.locator('#examples-title'))).toBe(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => blurStrengthAt(page.locator('#hero-title'))).toBe(0);
});

test('keeps plans clear during keyboard navigation and leaves space after the cards', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Checks transition geometry at the desktop viewport.');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Rechazar', exact: true }).click();
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  const plans = page.getByRole('region', { name: 'Elige tu plan web' });
  const cards = plans.getByRole('tabpanel');
  const templates = page.getByRole('region', { name: 'Así podría ser tu web.' });
  const padding = await cards.evaluate((panel) => panel.closest('section').getBoundingClientRect().bottom - panel.getBoundingClientRect().bottom);
  expect(padding).toBeGreaterThan(150);

  const interest = cards.getByRole('link', { name: '¡Me interesa!' });
  await plans.getByRole('tab', { name: 'Suscripción mensual' }).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(interest.and(page.locator(':focus-visible'))).toBeFocused();
  // Let the keyboard focus handler place the link before scrolling over it.
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await scrollIntoCover(page, '#plantillas', .55);
  await expect(interest).toBeFocused();
  await expect.poll(() => blurStrengthAt(interest)).toBe(0);
  await expect(plans).toHaveCSS('transform', 'none');
  await interest.blur();
  await expect.poll(() => blurStrengthAt(interest)).toBeGreaterThan(.2);
  await expect(templates.locator('.example-type')).toHaveText(['Floristería', 'Reparación de calzado', 'Tienda de maquetas']);
});

test('reveals the preceding panel when tabbing back from contact', async ({ page, browserName }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#contacto');
  await page.getByRole('button', { name: 'Rechazar', exact: true }).click();
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = 'auto';
    document.getElementById('contacto').scrollIntoView({ behavior: 'instant' });
  });
  await page.getByRole('link', { name: /Teléfono \/ WhatsApp/u }).focus();
  await page.keyboard.press('Shift+Tab');
  let target = page.locator('.example-card').last();
  const panel = page.getByRole('tabpanel');
  // Mobile WebKit's default keyboard navigation skips links and reaches the tab panel.
  if (browserName === 'webkit' && await panel.evaluate((element) => document.activeElement === element)) {
    await page.keyboard.press('Shift+Tab');
    target = page.getByRole('tab', { name: 'Suscripción mensual' });
  }
  await expect(target).toBeFocused();
  await expect.poll(() => target.evaluate((control) => {
    const rect = control.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return control.contains(hit);
  })).toBe(true);
});

test('keeps one-to-one section movement in both directions with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Rechazar', exact: true }).click();

  for (const id of ['planes', 'plantillas', 'contacto']) {
    const samples = await page.locator(`#${id}`).evaluate(async (incoming) => {
      await document.fonts.ready;
      const header = document.querySelector('.site-header');
      const outgoing = incoming.previousElementSibling.querySelector('section');
      const handoff = incoming.offsetTop - header.offsetHeight;
      const distances = [-60, -20, -4, -1, 0, 1, 4, 20, 60];
      const positions = [...distances, ...distances.slice(0, -1).reverse()];
      const frames = [];
      for (const distance of positions) {
        window.scrollTo({ top: handoff + distance, behavior: 'instant' });
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        frames.push({ scroll: window.scrollY, top: outgoing.getBoundingClientRect().top });
      }
      return frames;
    });

    for (const [index, next] of samples.slice(1).entries()) {
      const previous = samples[index];
      const scrollDelta = next.scroll - previous.scroll;
      expect(scrollDelta).not.toBe(0);
      const movement = previous.top - next.top;
      expect(Math.abs(movement - scrollDelta), `${id} at scroll position ${next.scroll}`).toBeLessThanOrEqual(1);
    }
  }
});

test('keeps the end of a tall plan readable after switching tabs and resizing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#planes');
  await page.getByRole('button', { name: 'Rechazar', exact: true }).click();
  const plans = page.locator('.plans');
  async function checkLastFeature() {
    const height = await plans.evaluate((section) => section.getBoundingClientRect().height);
    expect(height).toBeGreaterThan(page.viewportSize().height);
    // Just after the gallery starts to cover it, a tall panel must pin at its bottom edge.
    await page.locator('#plantillas').evaluate((gallery) => {
      window.scrollBy({ top: gallery.getBoundingClientRect().top - innerHeight + 12, behavior: 'instant' });
    });
    await expect.poll(() => plans.evaluate((section) => Math.abs(section.getBoundingClientRect().bottom - innerHeight))).toBeLessThanOrEqual(1);
    const lastFeature = page.getByRole('tabpanel').locator('.features li').last();
    await expect.poll(() => lastFeature.evaluate((item) => {
      const rect = item.getBoundingClientRect();
      return item.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2));
    })).toBe(true);
    return height;
  }
  const monthlyHeight = await checkLastFeature();
  await page.locator('#planes').evaluate((slide) => slide.scrollIntoView({ behavior: 'instant' }));
  await page.getByRole('tab', { name: 'Pago único' }).click();
  await expect(page.locator('.flip-copy')).toHaveCount(0);
  expect(await checkLastFeature()).toBeLessThan(monthlyHeight);
  await page.setViewportSize({ width: 560, height: 420 });
  await checkLastFeature();
});

test('focuses an optional field rejected by the server and sends a corrected callback', async ({ page }) => {
  await page.goto('/#contacto');
  await page.getByRole('button', { name: 'Rechazar', exact: true }).click();
  const form = page.getByRole('form', { name: 'Te llamamos' });
  const details = form.locator('details');
  const comments = form.getByLabel('Comentarios');
  const submit = form.getByRole('button', { name: 'Quiero que me llaméis' });

  await form.getByLabel('Nombre', { exact: true }).fill('Núria Prueba');
  await form.getByLabel('Teléfono').fill('612345678');
  await form.getByLabel('Correo electrónico').fill('nuria@example.com');
  // Send an oversized value through the real HTTP validation while the optional fields are collapsed.
  await comments.evaluate((field) => { field.value = 'x'.repeat(1001); });
  await submit.click();
  await expect(details).toHaveAttribute('open');
  await expect(comments).toBeFocused();
  await expect(comments).toHaveAccessibleDescription(/hasta 1000 caracteres/u);
  await expect(form.getByRole('status')).toHaveText('Revisa los campos marcados.');
  await expect(form.getByLabel('Correo electrónico')).toHaveValue('nuria@example.com');

  await comments.fill('Llamadme por la tarde.');
  await expect(comments).toHaveAttribute('aria-invalid', 'false');
  await submit.click();
  await expect(form.getByRole('status')).toHaveText(/Solicitud recibida/u);
  await expect(details).not.toHaveAttribute('open');
  await expect(comments).toHaveValue('');
});

test('briefly flashes the form panel and submit button on success', async ({ page }) => {
  await page.goto('/#contacto');
  await page.getByRole('button', { name: 'Rechazar', exact: true }).click();
  const form = page.getByRole('form', { name: 'Te llamamos' });

  for (const reducedMotion of ['reduce', 'no-preference']) {
    await page.emulateMedia({ reducedMotion });
    await form.getByLabel('Nombre', { exact: true }).fill('Prueba de confirmación');
    await form.getByLabel('Teléfono').fill('612345678');
    await form.getByLabel('Correo electrónico').fill('confirmacion@example.com');

    const animations = await form.evaluate((element) => new Promise((resolve) => {
      const status = element.querySelector('[role="status"]');
      const observer = new MutationObserver(() => {
        if (status.dataset.state !== 'success' || !status.textContent) return;
        observer.disconnect();
        const durations = (target) => target.getAnimations().map((animation) => animation.effect.getComputedTiming().activeDuration);
        resolve({
          panel: durations(element),
          button: durations(element.querySelector('button[type="submit"]')),
          confirmation: durations(status),
          fields: [...element.querySelectorAll('input, textarea')].flatMap(durations),
        });
      });
      observer.observe(status, { childList: true });
      element.requestSubmit();
    }));
    expect(animations).toEqual({
      panel: reducedMotion === 'reduce' ? [] : [560],
      button: reducedMotion === 'reduce' ? [] : [420],
      confirmation: [],
      fields: [],
    });
    await expect(form.getByLabel('Correo electrónico')).toHaveValue('');
  }
});

test('uses native contact autocomplete and removes old site-stored phone data', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vadeclix_callback_phone', '+34 600 000 001'));
  await page.goto('/#contacto');
  await page.getByRole('button', { name: 'Rechazar', exact: true }).click();
  const form = page.getByRole('form', { name: 'Te llamamos' });
  const name = form.getByLabel('Nombre', { exact: true });
  const phone = form.getByLabel('Teléfono', { exact: true });
  const email = form.getByLabel('Correo electrónico', { exact: true });

  await expect(form).toHaveAttribute('autocomplete', 'on');
  await expect(name).toHaveAttribute('autocomplete', 'name');
  await expect(phone).toHaveAttribute('autocomplete', 'tel');
  await expect(phone).toHaveAttribute('type', 'tel');
  await expect(email).toHaveAttribute('autocomplete', 'email');
  await expect(form.getByRole('checkbox')).toHaveCount(0);
  await expect(phone).toHaveValue('');
  expect(await page.evaluate(() => localStorage.getItem('vadeclix_callback_phone'))).toBeNull();

  await name.fill('Prueba de autocompletado');
  await phone.fill('+34 600 000 001');
  await email.fill('prueba@example.com');
  await form.getByRole('button', { name: 'Quiero que me llaméis' }).click();
  await expect(form.getByRole('status')).toHaveText(/Solicitud recibida/u);
  await expect(phone).toHaveValue('');
  expect(await page.evaluate(() => localStorage.getItem('vadeclix_callback_phone'))).toBeNull();
});

test('prevents duplicate callback submissions while a request is pending', async ({ page }) => {
  await page.goto('/#contacto');
  await page.getByRole('button', { name: 'Rechazar', exact: true }).click();
  const form = page.getByRole('form', { name: 'Te llamamos' });
  const submit = form.getByRole('button', { name: /Quiero que me llaméis|Enviando/u });
  await form.getByLabel('Nombre', { exact: true }).fill('Jordi Prueba');
  await form.getByLabel('Teléfono').fill('612345678');
  await form.getByLabel('Correo electrónico').fill('jordi@example.com');

  let count = 0;
  let release;
  const pending = new Promise((resolve) => { release = resolve; });
  await page.route('**/solicitudes', async (route) => {
    count++;
    await pending;
    await route.continue();
  });
  try {
    await submit.click();
    await expect(submit).toBeDisabled();
    await expect(submit).toHaveText('Enviando…');
    await expect(submit).toHaveCSS('opacity', '1');
    await expect.poll(() => count).toBe(1);
    await form.evaluate((element) => { element.requestSubmit(); });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    release();
    await expect(form.getByRole('status')).toHaveText(/Solicitud recibida/u);
    await expect(submit).toBeEnabled();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(count).toBe(1);
  } finally {
    release();
  }
});
