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

test('keeps the copyright visible without extending the document when the cookie banner opens', async ({ page }) => {
  await page.goto('/');
  const height = () => page.evaluate(() => document.documentElement.scrollHeight);
  await page.evaluate(() => document.fonts.ready);
  const initialHeight = await height();
  const banner = page.getByRole('region', { name: 'Cookies' });
  for (const top of [0, Math.floor(initialHeight / 2)]) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), top);
    await expect(banner).toBeInViewport({ ratio: 1 });
    expect(await banner.evaluate((notice) => Math.abs(innerHeight - notice.getBoundingClientRect().bottom - 16))).toBeLessThanOrEqual(1);
  }
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  const copyright = page.getByText(/^© \d{4} vadeclix$/u);
  await expect(copyright).toBeInViewport();
  await expect.poll(async () => {
    const [notice, lastLine] = await Promise.all([banner.boundingBox(), copyright.boundingBox()]);
    return notice.y + notice.height - lastLine.y;
  }).toBeLessThan(0);
  await expect.poll(() => page.evaluate(() => document.body.lastElementChild.matches('footer'))).toBe(true);
  await dismissCookies(page);
  expect(await height()).toBe(initialHeight);
  await page.getByRole('button', { name: 'Preferencias de cookies' }).click();
  await expect(banner).toBeVisible();
  expect(await height()).toBe(initialHeight);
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
  await expect(page.getByRole('heading', { name: 'Elige tu plan web' })).toBeVisible();
  await expect(monthlyPanel.getByText('24,90 €', { exact: true })).toBeVisible();
  await expect(monthlyPanel.getByText('Primer mes gratis para nuevos clientes', { exact: true })).toBeVisible();
  await expect(monthlyPanel.getByText('0 € de coste inicial')).toBeVisible();
  await expect(monthlyPanel.getByText('IVA incluido · Sin permanencia')).toBeVisible();
  await expect(monthlyPanel.getByText(/comprar el dominio y publicar tu web/u)).toBeVisible();
  await expect(monthlyPanel.getByText(/pedir cambios durante toda la suscripción/u)).toBeVisible();
  await expect(monthlyPanel.getByText(/diseñamos y mantenemos contenido para Instagram, Facebook/u)).toBeVisible();

  await single.click();
  await expect(single).toHaveAttribute('aria-selected', 'true');
  const singlePanel = page.getByRole('tabpanel', { name: 'Pago único' });
  await expect(singlePanel.getByText('99 €', { exact: true })).toBeVisible();
  await expect(singlePanel.getByText('IVA incluido · Un solo pago')).toBeVisible();
  await expect(singlePanel.getByText('Dominio y alojamiento incluidos durante el primer año.')).toBeVisible();
  await expect(singlePanel.getByText(/Después del primer año/u)).toHaveCount(0);
  await expect(monthlyPanel).toBeHidden();
  await single.focus();
  await single.press('ArrowLeft');
  await expect(monthly).toBeFocused();
  await expect(monthly).toHaveAttribute('aria-selected', 'true');
  await monthly.press('End');
  await expect(single).toBeFocused();
  await singlePanel.getByRole('link').click();
  await expect(page).toHaveURL(/#contacto$/u);
  const form = page.getByRole('form', { name: 'Te llamamos' });
  await expect(form).toHaveAttribute('data-highlight');
  await expect(form).not.toHaveAttribute('data-highlight');
});

test('keeps navigation visible and opens FAQ, contact channels and legal information', async ({ page }) => {
  await page.goto('/');
  await dismissCookies(page);
  const header = page.getByRole('banner');
  await header.getByRole('link', { name: 'Contacto' }).click();
  await expect(page).toHaveURL(/#contacto$/u);
  const contact = page.getByRole('region', { name: '¡Hablamos!' });
  await expect(contact.getByRole('link', { name: 'Teléfono / WhatsApp +34 623 055 696' })).toHaveAttribute('href', 'https://wa.me/34623055696');
  await expect(contact.getByRole('link', { name: /623 055 696/u })).toHaveCount(1);
  await expect(page.getByRole('link', { name: /clientes@vadeclix.es/u })).toHaveAttribute('href', 'mailto:clientes@vadeclix.es');
  await expect(page.getByRole('link', { name: 'vadeclix en Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/vadeclix/');
  expect((await header.boundingBox()).y).toBe(0);
  await expect(header).toHaveCSS('background-color', 'rgb(18, 16, 26)');
  await header.getByRole('link', { name: /^(Preguntas frecuentes|Dudas)$/u }).click();
  await expect(page).toHaveURL(/#preguntas$/u);
  await page.getByText('¿Qué incluye la suscripción?', { exact: true }).click();
  await expect(page.getByText(/gratis para clientes nuevos desde el momento de entrega de la web/u)).toBeVisible();
  await page.getByText('¿Hay permanencia?', { exact: true }).click();
  await expect(page.getByText(/La siguiente mensualidad ya no se cobrará/u)).toBeVisible();
  await page.getByText('¿Puedo pasar de la suscripción al pago único?', { exact: true }).click();
  await expect(page.getByText(/Las mensualidades anteriores no se descuentan. Tu web seguirá en línea durante un año a partir del cambio/u)).toBeVisible();
  await expect(page.getByText(/Así puedes empezar con la suscripción \(coste 0\)/u)).toBeVisible();
  await page.getByText('¿Qué pasa después del primer año?', { exact: true }).click();
  await expect(page.getByText(/10 € al año más IVA. El alojamiento se paga por separado/u)).toBeVisible();
  await page.getByText('¿Puedo llevarme mi web y trasladar el dominio?', { exact: true }).click();
  await expect(page.getByText(/una copia de los archivos de tu web y pedir el traslado/u)).toBeVisible();
  await page.getByRole('link', { name: 'Términos y condiciones' }).click();
  await expect(page).toHaveURL(/\/legal$/u);
  await expect(page.getByRole('heading', { name: 'Información legal' })).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.getByRole('heading', { name: 'Política de privacidad' })).toBeVisible();
  await expect(page.getByText(/un máximo de 12 meses/u)).toBeVisible();
  await expect(page.getByText(/La entrega suele hacerse en 7 días/u)).toBeVisible();
  await expect(page.getByText(/24,90 € al mes, IVA incluido/u)).toBeVisible();
  await expect(page.getByText(/99 €, IVA incluido, e incluye el diseño de la web y un año de dominio y alojamiento/u)).toBeVisible();
  await expect(page.getByText(/vadeclix figura como titular de los dominios.*OVHcloud actúa como registrador/u)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Desistimiento en contratos a distancia' })).toBeVisible();
  await page.getByText('Modelo de comunicación de desistimiento').click();
  await expect(page.getByText(/Por la presente comunico que desisto/u)).toBeVisible();
});

test('validates and submits exactly the requested callback fields', async ({ page }) => {
  await page.goto('/#contacto');
  await dismissCookies(page);
  const form = page.getByRole('form', { name: 'Te llamamos' });
  const submit = form.getByRole('button', { name: 'Quiero que me llaméis' });
  const name = form.getByRole('textbox', { name: 'Nombre', exact: true });
  const phone = form.getByRole('textbox', { name: 'Teléfono' });
  const email = form.getByRole('textbox', { name: 'Correo electrónico' });
  await submit.click();
  await expect(name).toBeFocused();
  await expect(name).toHaveAccessibleDescription('Introduce un nombre.');
  await name.fill('Núria Soler');
  await phone.fill('ABC');
  await submit.click();
  await expect(phone).toBeFocused();
  await expect(phone).toHaveAttribute('aria-invalid', 'true');
  await phone.fill('+34 612 345 678');
  await submit.click();
  await expect(email).toBeFocused();
  await expect(email).toHaveAccessibleDescription('Introduce un correo electrónico.');
  await email.fill('no-valido');
  await submit.click();
  await expect(email).toHaveAccessibleDescription('Introduce un correo electrónico válido.');
  await email.fill('nuria@example.com');
  await form.getByText('Cuéntanos más', { exact: false }).first().click();
  await form.getByLabel('Sector').fill('Comercio');
  await form.getByLabel('Nombre del negocio').fill('Tienda de prueba');
  await expect(form.getByLabel('Comentarios')).toHaveAttribute('placeholder', /Cuéntanos un poco más sobre tu negocio/u);
  await form.getByLabel('Comentarios').fill('Llamadme por la tarde.');
  // Submit from just below the sticky header and check that the confirmation stays in view.
  await submit.evaluate((button) => {
    const headerBottom = document.querySelector('.site-header').getBoundingClientRect().bottom;
    window.scrollBy({ top: button.getBoundingClientRect().top - headerBottom - 32, behavior: 'instant' });
  });
  const result = page.waitForResponse((response) => response.url().endsWith('/solicitudes') && response.status() === 201);
  await submit.click();
  const body = new URLSearchParams((await result).request().postData());
  const submittedFields = { name: 'Núria Soler', phone: '+34 612 345 678', email: 'nuria@example.com', sector: 'Comercio', company: 'Tienda de prueba', comments: 'Llamadme por la tarde.' };
  expect(Object.fromEntries(body)).toEqual(submittedFields);
  const status = form.getByRole('status');
  await expect(status).toHaveText('Solicitud recibida. Nos pondremos en contacto contigo próximamente.');
  await expect(status).toHaveAttribute('data-state', 'success');
  await expect(form.locator('.extra-fields')).not.toHaveAttribute('open');
  for (const field of Object.keys(submittedFields)) {
    await expect(form.locator(`[name="${field}"]`)).toHaveValue('');
  }
  await expect.poll(() => status.evaluate((message) => {
    const { top, bottom } = message.getBoundingClientRect();
    return top >= document.querySelector('.site-header').getBoundingClientRect().bottom && bottom <= window.innerHeight;
  })).toBe(true);
});

test('preserves entered data after a network failure and allows a retry', async ({ page }) => {
  await page.goto('/#contacto');
  await dismissCookies(page);
  await page.route('**/solicitudes', (route) => route.abort());
  const form = page.getByRole('form', { name: 'Te llamamos' });
  const name = form.getByRole('textbox', { name: 'Nombre', exact: true });
  await name.fill('Núria Soler');
  await form.getByLabel('Teléfono').fill('612345678');
  await form.getByLabel('Correo electrónico').fill('nuria@example.com');
  const submit = form.getByRole('button', { name: 'Quiero que me llaméis' });
  await submit.click();
  await expect(form.getByRole('status')).toHaveText(/No hemos podido confirmar el envío/u);
  await expect(name).toHaveValue('Núria Soler');
  await expect(form.getByLabel('Teléfono')).toHaveValue('612345678');
  await expect(form.getByLabel('Correo electrónico')).toHaveValue('nuria@example.com');
  await expect(submit).toBeEnabled();
  await page.unroute('**/solicitudes');
  await submit.click();
  await expect(form.getByRole('status')).toHaveText(/Solicitud recibida/u);
  await expect(name).toHaveValue('');
});

test('posts a native callback and shows both prices and the map with JavaScript disabled', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.getByText('24,90 €', { exact: true })).toBeVisible();
    await expect(page.getByText('99 €', { exact: true })).toBeVisible();
    await expect(page.locator('.map-fallback')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Cookies' })).toBeHidden();
    await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Jordi Soler');
    await page.getByLabel('Teléfono').fill('612345678');
    const email = page.getByLabel('Correo electrónico', { exact: true });
    const submit = page.getByRole('button', { name: 'Quiero que me llaméis' });
    await submit.click();
    expect(await email.evaluate((input) => input.validity.valueMissing)).toBe(true);
    await expect(page).toHaveURL('/');
    await email.fill('jordi@example.com');
    await submit.click();
    await expect(page).toHaveURL(/\/solicitud-recibida$/u);
    await expect(page.getByRole('heading', { name: 'Solicitud recibida' })).toBeVisible();
    await expect(page.getByText('Nos pondremos en contacto contigo próximamente.', { exact: true })).toBeVisible();
  } finally { await context.close(); }
});

test('renders and rotates the decorative map without moving the hero during scrolling', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const canvas = page.locator('.city-map');
  if (await canvas.evaluate((element) => typeof element.transferControlToOffscreen === 'function')) {
    await expect(canvas).toHaveAttribute('data-rendered', 'true');
    const render = () => canvas.evaluate((element) => element.toDataURL());
    const firstFrame = await render();
    await expect.poll(render).not.toBe(firstFrame);
  } else {
    const poster = page.locator('img.map-fallback');
    await expect(poster).toBeVisible();
    expect(await poster.evaluate((img) => img.decode().then(() => img.naturalWidth))).toBeGreaterThan(0);
    await expect(canvas).toBeHidden();
  }
  const art = page.locator('.hero-art');
  await expect(art).toHaveAttribute('aria-hidden', 'true');
  await expect(art).toHaveCSS('pointer-events', 'none');
  await expect(art.getByText(/Sagrada Família|Torre Glòries/iu)).toHaveCount(0);
  await page.evaluate(() => window.scrollTo({ top: 350, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(350);
  await expect(page.locator('.hero')).toHaveCSS('filter', 'none');
  await expect(page.locator('.hero')).toHaveCSS('transform', 'none');
  expect(errors).toEqual([]);
});

test('keeps rotating after the entrance and suspends updates when offscreen', async ({ page }) => {
  test.skip(!await page.evaluate(() => typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function'),
    'The browser uses the static poster because it has no transferable canvas.');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const canvas = page.locator('.city-map');
  await expect(canvas).toHaveAttribute('data-rendered', 'true');
  await expect(page.getByRole('button', { name: /(?:Pausar|Reanudar) mapa/u })).toHaveCount(0);
  const frame = () => canvas.evaluate((element) => element.toDataURL());
  // The animation clock belongs to the dedicated worker.
  await page.waitForTimeout(5000);
  const firstLoopFrame = await frame();
  await expect.poll(frame).not.toBe(firstLoopFrame);
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await expect(canvas).not.toBeInViewport();
  await page.waitForTimeout(250);
  const paused = await frame();
  await page.waitForTimeout(350);
  expect(await frame()).toBe(paused);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect.poll(frame).not.toBe(paused);
});

test('flips pricing cards without a visible edge and moves dots on fine pointers', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#planes');
  await dismissCookies(page);
  const monthly = page.getByRole('tab', { name: 'Suscripción mensual' });
  const single = page.getByRole('tab', { name: 'Pago único' });
  const midpoint = await single.evaluate((tab) => {
    tab.click();
    const copy = document.querySelector('.flip-copy');
    const incoming = document.querySelector('#plan-unico .price-card');
    const delay = incoming.getAnimations()[0].effect.getTiming().delay;
    const faces = [copy, incoming].map((element) => {
      const animation = element.getAnimations()[0];
      animation.currentTime = delay - 1;
      return {
        opacity: Number(getComputedStyle(element).opacity),
        widthRatio: element.getBoundingClientRect().width / element.offsetWidth,
      };
    });
    return { inert: copy.inert, faces };
  });
  expect(midpoint.inert).toBe(true);
  for (const face of midpoint.faces) {
    expect(face.opacity).toBeLessThan(.03);
    expect(face.widthRatio).toBeGreaterThan(.4);
  }
  await expect(single).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.flip-copy')).toHaveCount(0);
  if (testInfo.project.name !== 'desktop') return;
  for (const tab of [single, monthly]) {
    if (tab === monthly) await monthly.click();
    await expect(page.locator('.flip-copy')).toHaveCount(0);
    const card = page.getByRole('tabpanel').locator('.price-card');
    await expect.poll(() => card.evaluate((element) => element.getAnimations().length)).toBe(0);
    await card.scrollIntoViewIfNeeded();
    const { x, y, width } = await card.boundingBox();
    await page.mouse.move(x + width * .63, y + 45);
    await expect(card).toHaveAttribute('data-dots');
    const pixels = () => card.locator('canvas').evaluate((element) => element.toDataURL());
    const before = await pixels();
    await page.mouse.move(x + width * .82, y + 59);
    await expect.poll(pixels).not.toBe(before);
    await page.mouse.move(5, 5);
    await expect(card).not.toHaveAttribute('data-dots');
    const interest = card.getByRole('link', { name: '¡Me interesa!' });
    await interest.hover();
    await expect.poll(() => interest.evaluate((element) => getComputedStyle(element).transform)).toBe('matrix(1, 0, 0, 1, 0, -2)');
  }
});

test('keeps section anchors visible and the FAQ attached to contact with motion enabled', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await dismissCookies(page);
  const examples = page.getByRole('region', { name: 'Así podría ser tu web.' });
  await expect(examples.getByText('Plantillas', { exact: true })).toBeVisible();
  await expect(examples.locator('figure')).toHaveCount(3);
  for (const id of ['planes', 'plantillas', 'contacto', 'ejemplos', 'preguntas']) {
    await page.goto(`/#${id}`);
    const section = id === 'ejemplos' ? 'plantillas' : id;
    const heading = page.locator(`#${section} h2`).first();
    await expect.poll(() => heading.evaluate(async (element, id) => {
      await document.fonts.ready;
      const start = scrollY;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const anchor = document.getElementById(id);
      const root = document.documentElement;
      const top = anchor.getBoundingClientRect().top + scrollY;
      const destination = Math.min(root.scrollHeight - root.clientHeight, top - parseFloat(getComputedStyle(root).scrollPaddingTop));
      const rect = element.getBoundingClientRect();
      const headerBottom = document.querySelector('.site-header').getBoundingClientRect().bottom;
      const x = Math.round(rect.left + rect.width / 2);
      const y = Math.round(rect.top + rect.height / 2);
      const hit = document.elementFromPoint(x, y);
      if (scrollY === start && Math.abs(scrollY - destination) <= 2 && rect.top >= headerBottom - 1 && element.contains(hit)) return 'ready';
      return `scroll ${start}→${scrollY}, destination ${destination}, heading at (${x}, ${y}), hit ${hit?.tagName}#${hit?.id}.${hit?.className}`;
    }, id), { message: `#${id} must settle at its visible heading` }).toBe('ready');
  }

  const samples = await page.evaluate(async () => {
    const contact = document.querySelector('.contact');
    const footer = document.querySelector('.site-footer');
    const boundary = footer.getBoundingClientRect().top + scrollY;
    const samples = [];
    for (const viewportFraction of [.6, .4, .6]) {
      window.scrollTo({ top: boundary - innerHeight * viewportFraction, behavior: 'instant' });
      await new Promise(requestAnimationFrame);
      samples.push({ footer: footer.getBoundingClientRect().top, contact: contact.getBoundingClientRect().bottom, y: scrollY });
    }
    return samples;
  });
  for (const sample of samples) {
    expect(Math.abs(sample.contact - sample.footer)).toBeLessThanOrEqual(1);
    expect(Math.abs(sample.footer + sample.y - samples[0].footer - samples[0].y)).toBeLessThanOrEqual(1);
  }
  expect(samples[1].y).toBeGreaterThan(samples[0].y + 10);
});

test('uses the static fallback and native anchor scrolling with reduced motion', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.map-fallback')).toBeVisible();
  expect(await page.locator('.map-fallback').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator('.city-map')).not.toHaveAttribute('data-rendered');
  await expect(page.getByRole('button', { name: 'Pausar mapa' })).toBeHidden();
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
});

test('opens each Plantillas demo, tries the form locally, and returns to the gallery', async ({ page, baseURL }) => {
  await page.goto('/#plantillas');
  await dismissCookies(page);
  for (const [path, brand, confirmation] of [
    ['/ca/plantillas/hobby', 'Peça Menuda', 'Prova completada'],
    ['/plantillas/floristeria', 'Malva de Mar', 'Prueba completada'],
    ['/plantillas/taller', 'Ràpid Pespunte', 'Prueba completada'],
  ]) {
    const card = page.locator(`#plantillas a[href="${path}"]`);
    await expect(card).toContainText(brand);
    await card.click();
    await expect(page).toHaveURL(new URL(path, baseURL).href);
    await expect(page).toHaveTitle(new RegExp(brand, 'u'));
    await expect(page.locator('a[href="/#plantillas"]')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const form = page.locator('[data-demo-form]');
    const submit = form.getByRole('button');
    await submit.click();
    await expect(form.locator('input[name="nombre"]')).toBeFocused();
    await form.locator('[name="nombre"]').fill('Ana de prueba');
    await form.locator('[name="email"]').fill('ana@example.com');
    await form.locator('[name="mensaje"]').fill('Consulta ficticia para probar la plantilla.');
    const submissions = [];
    const observe = (request) => {
      if (request.isNavigationRequest() || request.method() !== 'GET' || ['fetch', 'xhr'].includes(request.resourceType())) {
        submissions.push(request.url());
      }
    };
    page.on('request', observe);
    await submit.click();
    await expect(form.getByRole('status')).toContainText(confirmation);
    expect(submissions).toEqual([]);
    page.off('request', observe);
    await page.goBack();
    await expect(page).toHaveURL(new URL('/#plantillas', baseURL).href);
    await expect(card).toBeVisible();
  }
});

test('opens Peça Menuda in Catalan and keeps each showcase switch local across Back', async ({ page }) => {
  await page.goto('/#plantillas');
  await dismissCookies(page);
  const picker = page.locator('.language-menu');
  async function choose(language) {
    await picker.locator('summary').click();
    await picker.locator(`a[hreflang="${language}"]`).click();
    await expect(page.locator('html')).toHaveAttribute('lang', language);
  }
  await choose('ca');
  await expect(page).toHaveURL(/\/ca\/#plantillas$/u);

  for (const slug of ['floristeria', 'taller', 'hobby']) {
    const demo = `/plantillas/${slug}`;
    await page.locator(`#plantillas a[href="/ca${demo}"]`).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ca');
    await choose('en');
    await expect(page.locator('a[href^="mailto:"]')).toHaveAttribute('href', /\.(es|com)$/u);
    const form = page.locator('[data-demo-form]');
    await form.locator('[name="nombre"]').fill('Test visitor');
    await form.locator('[name="email"]').fill('visitor@example.com');
    await form.locator('[name="mensaje"]').fill('Sample message.');
    await form.getByRole('button').click();
    await expect(form.getByRole('status')).toContainText('Demo complete');
    await page.goBack();
    await expect(page).toHaveURL(/\/ca\/#plantillas$/u);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ca');
  }

  await choose('es');
  const first = page.locator('#plantillas .example-card').first();
  await expect(first).toHaveAttribute('href', '/ca/plantillas/hobby');
  await first.click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ca');
  await choose('es');
  await page.goBack();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page).toHaveURL(/\/#plantillas$/u);
});

test('keeps showcase navigation pinned and section links below it', async ({ page }) => {
  for (const [slug, fragment, paper] of [
    ['floristeria', '#temporadas', 'rgb(249, 246, 237)'],
    ['taller', '#arreglos', 'rgb(244, 241, 233)'],
    ['hobby', '#tallers', 'rgb(247, 246, 239)'],
  ]) {
    const url = `/ca/plantillas/${slug}`;
    await page.goto(url);
    const header = page.getByRole('banner');
    await expect(header).toHaveCSS('background-color', paper);
    await page.evaluate(() => window.scrollTo({ top: 700, behavior: 'instant' }));
    await expect.poll(async () => (await header.boundingBox()).y).toBe(0);
    await header.locator(`a[href="${fragment}"]`).click();
    await expect(page).toHaveURL(new RegExp(`${fragment}$`, 'u'));
    const clearance = async () => {
      const [topBar, section] = await Promise.all([header.boundingBox(), page.locator(fragment).boundingBox()]);
      return section.y - topBar.y - topBar.height;
    };
    await expect.poll(clearance).toBeGreaterThanOrEqual(0);
    await header.locator('summary').click();
    await expect(header.getByRole('link', { name: 'English' })).toBeInViewport();
    await page.goto('about:blank');
    await page.goto(url + fragment);
    await expect.poll(clearance).toBeGreaterThanOrEqual(0);
  }
});

test('browses more model kits and selects a group or two weekly workshop days', async ({ page }) => {
  await page.goto('/ca/plantillas/hobby');
  const shelf = page.locator('#productos');
  await expect(shelf.locator('li')).toHaveCount(5);
  const next = page.getByRole('button', { name: 'Veure el kit següent' });
  await next.click();
  await expect.poll(() => shelf.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);

  const form = page.getByRole('form');
  await page.getByRole('link', { name: 'Pregunta per la classe' }).click();
  await expect(form.getByLabel('Mida del grup').locator('option')).toHaveText([
    '2 persones · 70 €', '3 persones · 99 €', '4 persones · 124 €',
  ]);
  await form.getByLabel('Mida del grup').selectOption('4');
  await page.getByRole('link', { name: 'Tria dos dies' }).click();
  await expect(form.getByLabel('Mida del grup')).toBeHidden();
  await form.locator('[name="nombre"]').fill('Visitant de prova');
  await form.locator('[name="email"]').fill('visitor@example.com');
  await form.locator('[name="mensaje"]').fill('Consulta de prova.');
  const submit = form.getByRole('button');
  const status = form.getByRole('status');

  await form.getByLabel('Dimarts').check();
  await submit.click();
  await expect(status).toBeEmpty();
  await form.getByLabel('Dijous').check();
  await form.getByLabel('Divendres').check();
  await submit.click();
  await expect(status).toBeEmpty();
  await form.getByLabel('Divendres').uncheck();
  await submit.click();
  await expect(status).toContainText('Prova completada');
  await expect(form.getByLabel('Dimarts')).toBeHidden();
});

test('switches languages on legal sections with keyboard navigation', async ({ page }) => {
  await page.goto('/legal#privacidad');
  const menu = page.locator('.language-menu');
  const summary = menu.locator('summary');
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(menu.getByRole('link', { name: 'Català' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(summary).toBeFocused();
  await expect(menu.getByRole('link', { name: 'Català' })).toBeHidden();
  await summary.click();
  await menu.getByRole('link', { name: 'Català' }).click();
  await expect(page).toHaveURL(/\/ca\/legal#privacidad$/u);
  await expect(page.locator('#privacidad h2')).toContainText('privacitat');
});

test('keeps the current scroll position when changing homepage language', async ({ page, hasTouch }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await dismissCookies(page);
  const menu = page.locator('.language-menu');
  for (const [source, language, target, offset] of [
    ['/', 'ca', '/ca/', 950],
    ['/ca/#plantillas', 'es', '/#plantillas', 1150],
  ]) {
    await page.goto(source);
    await menu.locator('summary').click();
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), offset);
    // Click the sticky menu in place so Playwright does not scroll the option into view.
    const { x, y, width, height } = await menu.locator(`a[hreflang="${language}"]`).boundingBox();
    const center = [x + width / 2, y + height / 2];
    if (hasTouch) await page.touchscreen.tap(...center);
    else await page.mouse.click(...center);
    await expect(page).toHaveURL(new URL(target, page.url()).href);
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(offset);
  }
});

test('passes automated WCAG checks on the landing page, legal page and templates', async ({ page }) => {
  for (const url of ['/', '/ca/', '/legal', '/ca/legal', '/plantillas/floristeria', '/ca/plantillas/taller', '/en/plantillas/hobby']) {
    await page.goto(url);
    if (url === '/') await expect(page.getByRole('region', { name: 'Cookies' })).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map(({ id, nodes }) => ({ id, selectors: nodes.map(({ target }) => target) }))).toEqual([]);
  }
});

test('fits narrow phones, tablets and desktop without overflow or a displaced logo', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'This test sets every viewport explicitly.');
  for (const width of [320, 360, 390, 600, 672, 673, 720, 721, 768, 769, 820, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const layout = await page.evaluate(() => {
      const logo = document.querySelector('.site-header .brand').getBoundingClientRect();
      const nav = document.querySelector('.site-nav').getBoundingClientRect();
      const card = document.querySelector('#plan-mensual .price-card').getBoundingClientRect();
      const period = document.querySelector('#plan-mensual .price span').getBoundingClientRect();
      const intro = document.querySelector('.hero-copy').getBoundingClientRect();
      const map = document.querySelector('.hero-art').getBoundingClientRect();
      return {
        center: logo.left + logo.width / 2,
        gap: nav.left - logo.right,
        scrollWidth: document.documentElement.scrollWidth,
        priceClearance: card.right - period.right,
        mapBelowIntro: map.top >= intro.bottom,
      };
    });
    expect(layout.scrollWidth, `${width}px overflow`).toBe(width);
    expect(layout.center, `${width}px logo center`).toBeCloseTo(width / 2, 0);
    expect(layout.gap, `${width}px nav spacing`).toBeGreaterThanOrEqual(4);
    expect(layout.priceClearance, `${width}px price fits inside its card`).toBeGreaterThan(10);
    expect(layout.mapBelowIntro, `${width}px hero map placement`).toBe(width <= 768);
  }
});
