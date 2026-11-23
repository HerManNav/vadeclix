import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

async function dismissCookies(page) {
  await page.getByRole('button', { name: 'Rechazar', exact: true }).click();
}

test('shows the Spanish landing page and stores a reversible cookie choice', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Tu negocio,.*en la web\./su);
  expect(await context.cookies()).toHaveLength(0);
  const banner = page.getByRole('region', { name: 'Cookies' });
  await expect(banner).toBeVisible();
  await dismissCookies(page);
  await expect(banner).toBeHidden();
  expect(await context.cookies()).toEqual([expect.objectContaining({ name: 'vadeclix_preferencia', value: 'rechazadas' })]);

  await page.reload();
  await expect(banner).toBeHidden();
  const preferences = page.getByRole('button', { name: 'Preferencias de cookies' });
  await preferences.click();
  await expect(banner.getByRole('heading')).toBeFocused();
  await page.getByRole('button', { name: 'Aceptar', exact: true }).click();
  await expect(banner).toBeHidden();
  await expect(preferences).toBeFocused();
  expect(await context.cookies()).toEqual([expect.objectContaining({ name: 'vadeclix_preferencia', value: 'aceptadas' })]);
  await page.reload();
  await expect(banner).toBeHidden();
});

test('switches plans with pointer and keyboard and links to contact', async ({ page }) => {
  await page.goto('/');
  await dismissCookies(page);
  await page.getByRole('link', { name: 'Ver planes' }).click();
  await expect(page).toHaveURL(/#planes$/u);
  const monthly = page.getByRole('tab', { name: 'Suscripción mensual' });
  const single = page.getByRole('tab', { name: 'Pago único' });
  const monthlyPanel = page.getByRole('tabpanel', { name: 'Suscripción mensual' });
  await expect(monthly).toHaveAttribute('aria-selected', 'true');
  await expect(monthlyPanel.getByText('25 €', { exact: true })).toBeVisible();
  await expect(monthlyPanel.getByText('Primer mes gratis*')).toBeVisible();
  await expect(monthlyPanel.getByText('0 € de coste inicial')).toBeVisible();

  await single.click();
  await expect(single).toHaveAttribute('aria-selected', 'true');
  const singlePanel = page.getByRole('tabpanel', { name: 'Pago único' });
  await expect(singlePanel.getByText('100 €', { exact: true })).toBeVisible();
  await expect(monthlyPanel).toBeHidden();
  await single.focus();
  await single.press('ArrowLeft');
  await expect(monthly).toBeFocused();
  await expect(monthly).toHaveAttribute('aria-selected', 'true');
  await monthly.press('End');
  await expect(single).toBeFocused();
  await singlePanel.getByRole('link').click();
  await expect(page).toHaveURL(/#contacto$/u);
});

test('keeps navigation visible and opens FAQ, contact channels and legal information', async ({ page }) => {
  await page.goto('/');
  await dismissCookies(page);
  const header = page.getByRole('banner');
  await header.getByRole('link', { name: 'Contacto' }).click();
  await expect(page).toHaveURL(/#contacto$/u);
  await expect(page.getByRole('link', { name: /623 055 696/u })).toHaveAttribute('href', 'tel:+34623055696');
  await expect(page.getByRole('link', { name: /clientes@vadeclix.es/u })).toHaveAttribute('href', 'mailto:clientes@vadeclix.es');
  expect((await header.boundingBox()).y).toBe(0);
  await header.getByRole('link', { name: /^(Preguntas frecuentes|Dudas)$/u }).click();
  await expect(page).toHaveURL(/#preguntas$/u);
  await page.getByText('¿Hay permanencia?', { exact: true }).click();
  await expect(page.getByText(/Puedes cancelar la suscripción/u)).toBeVisible();
  await page.getByRole('link', { name: 'Términos y condiciones' }).click();
  await expect(page).toHaveURL(/\/legal#condiciones$/u);
  await expect(page.getByRole('heading', { name: 'Política de privacidad' })).toBeVisible();
});

test('validates and submits exactly the requested callback fields', async ({ page }) => {
  await page.goto('/#contacto');
  await dismissCookies(page);
  const form = page.getByRole('form', { name: 'Pide que te llamemos' });
  const submit = form.getByRole('button', { name: 'Quiero que me llaméis' });
  const name = form.getByRole('textbox', { name: 'Nombre', exact: true });
  const phone = form.getByRole('textbox', { name: 'Teléfono' });
  await submit.click();
  await expect(name).toBeFocused();
  await expect(name).toHaveAccessibleDescription('Introduce un nombre.');
  await name.fill('Núria Soler');
  await phone.fill('ABC');
  await submit.click();
  await expect(phone).toBeFocused();
  await expect(phone).toHaveAttribute('aria-invalid', 'true');
  await phone.fill('+34 612 345 678');
  await form.getByText('Cuéntanos más', { exact: false }).first().click();
  await form.getByLabel('Sector').fill('Comercio');
  await form.getByLabel('Nombre de la empresa').fill('Tienda de prueba');
  await form.getByLabel('Comentarios').fill('Llamadme por la tarde.');
  const result = page.waitForResponse((response) => response.url().endsWith('/solicitudes') && response.status() === 201);
  await submit.click();
  const body = new URLSearchParams((await result).request().postData());
  expect(Object.fromEntries(body)).toEqual({ name: 'Núria Soler', phone: '+34 612 345 678', sector: 'Comercio', company: 'Tienda de prueba', comments: 'Llamadme por la tarde.' });
  await expect(form.getByRole('status')).toHaveText(/Solicitud recibida/u);
  await expect(name).toHaveValue('');
  await expect(form.getByLabel('Comentarios')).toBeHidden();
});

test('preserves entered data after a network failure', async ({ page }) => {
  await page.goto('/#contacto');
  await dismissCookies(page);
  await page.route('**/solicitudes', (route) => route.abort());
  const form = page.getByRole('form', { name: 'Pide que te llamemos' });
  const name = form.getByRole('textbox', { name: 'Nombre', exact: true });
  await name.fill('Núria Soler');
  await form.getByLabel('Teléfono').fill('612345678');
  const submit = form.getByRole('button', { name: 'Quiero que me llaméis' });
  await submit.click();
  await expect(form.getByRole('status')).toHaveText(/No hemos podido confirmar el envío/u);
  await expect(name).toHaveValue('Núria Soler');
  await expect(submit).toBeEnabled();
});

test('posts a native callback and shows both prices and the map with JavaScript disabled', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.getByText('25 €', { exact: true })).toBeVisible();
    await expect(page.getByText('100 €', { exact: true })).toBeVisible();
    await expect(page.locator('.map-fallback')).toBeVisible();
    await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Jordi Soler');
    await page.getByLabel('Teléfono').fill('612345678');
    await page.getByRole('button', { name: 'Quiero que me llaméis' }).click();
    await expect(page).toHaveURL(/\/solicitud-recibida$/u);
    await expect(page.getByRole('heading', { name: 'Solicitud recibida' })).toBeVisible();
  } finally { await context.close(); }
});

test('renders the decorative map, rotates it and blurs it as the plans slide into view', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const canvas = page.locator('.city-map');
  await expect(canvas).toHaveAttribute('data-rendered', 'true');
  const render = () => canvas.evaluate((element) => element.toDataURL());
  const firstFrame = await render();
  await expect.poll(render).not.toBe(firstFrame);
  const art = page.locator('.hero-art');
  await expect(art).toHaveAttribute('aria-hidden', 'true');
  await expect(art).toHaveCSS('pointer-events', 'none');
  await page.evaluate(() => window.scrollTo({ top: 350, behavior: 'instant' }));
  await expect.poll(() => art.evaluate((element) => Number(getComputedStyle(element).opacity))).toBeLessThan(.9);
  await expect.poll(() => art.evaluate((element) => Number.parseFloat(element.style.getPropertyValue('--map-blur')))).toBeGreaterThan(0);
  await expect.poll(() => art.evaluate((element) => Number.parseFloat(element.style.getPropertyValue('--map-shift')))).toBeGreaterThan(0);
});

test('uses the static fallback and native anchor scrolling with reduced motion', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.map-fallback')).toBeVisible();
  expect(await page.locator('.map-fallback').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator('.city-map')).not.toHaveAttribute('data-rendered');
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
});

test('passes automated WCAG checks on the landing page and legal page', async ({ page }) => {
  for (const url of ['/', '/legal']) {
    await page.goto(url);
    if (url === '/') await expect(page.getByRole('region', { name: 'Cookies' })).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map(({ id, nodes }) => ({ id, selectors: nodes.map(({ target }) => target) }))).toEqual([]);
  }
});

test('fits narrow phones, tablets and desktop without overflow or a displaced logo', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'This test sets every viewport explicitly.');
  for (const width of [320, 360, 390, 600, 720, 721, 768, 820, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const layout = await page.evaluate(() => {
      const logo = document.querySelector('.site-header .brand').getBoundingClientRect();
      const nav = document.querySelector('.site-nav').getBoundingClientRect();
      return { center: logo.left + logo.width / 2, gap: nav.left - logo.right, scrollWidth: document.documentElement.scrollWidth };
    });
    expect(layout.scrollWidth, `${width}px overflow`).toBe(width);
    expect(layout.center, `${width}px logo center`).toBeCloseTo(width / 2, 0);
    expect(layout.gap, `${width}px nav spacing`).toBeGreaterThanOrEqual(4);
  }
});
