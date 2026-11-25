import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTestHarness } from 'wrangler';
import { callbacksSchema, madridTimestamp } from '../src/callback-schema.mjs';
import worker from '../worker.mjs';

test('Cloudflare serves the website and saves callback submissions in its D1 binding', async (t) => {
  const harness = createTestHarness({ workers: [{ configPath: 'wrangler.jsonc' }] });
  t.after(() => harness.close());
  const { url } = await harness.listen();
  const { CALLBACKS } = await harness.getWorker().getEnv();
  const fields = { name: 'Prueba Cloudflare', phone: '+34 600 000 000', email: 'Prueba@café.example', comments: 'Prueba sin datos reales.' };
  const post = (data, headers = {}) => fetch(new URL('/solicitudes', url), {
    method: 'POST',
    headers: { Accept: 'application/json', Origin: url.origin, ...headers },
    body: new URLSearchParams(data),
    redirect: 'manual',
  });

  const home = await fetch(url);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-security-policy'), /form-action 'self'/u);
  assert.match(await home.text(), /action="\/solicitudes"/u);
  const legal = await fetch(new URL('/legal', url));
  assert.equal(legal.status, 200);
  assert.match(await legal.text(), /Política de privacidad/u);
  for (const [prefix, lang] of [['', 'es'], ['/ca', 'ca'], ['/en', 'en']]) {
    for (const slug of ['floristeria', 'taller', 'hobby']) {
      const demo = await fetch(new URL(`${prefix}/plantillas/${slug}`, url));
      assert.equal(demo.status, 200, slug);
      const html = await demo.text();
      assert.ok(html.includes(`<html lang="${lang}">`), slug);
      assert.match(html, /data-demo-form/u);
    }
  }
  for (const path of ['/ca/', '/ca/legal']) {
    const page = await fetch(new URL(path, url));
    assert.equal(page.status, 200, path);
    assert.match(await page.text(), /<html lang="ca">/u);
  }
  const requests = await fetch(new URL('/solicitudes', url));
  assert.equal(requests.status, 405);
  assert.equal(requests.headers.get('allow'), 'POST');

  const wrongOrigin = await post(fields, { Origin: 'https://another.example' });
  assert.equal(wrongOrigin.status, 403);
  const invalid = await post({ ...fields, email: '' });
  assert.equal(invalid.status, 422);
  assert.ok((await invalid.json()).errors.email);
  assert.equal((await post({ ...fields, comments: 'x'.repeat(17_000) })).status, 413);
  assert.equal(await CALLBACKS.prepare("SELECT name FROM sqlite_schema WHERE name = 'callbacks'").first(), null);

  const [submitted, native] = await Promise.all([
    post(fields),
    post({ ...fields, name: 'Prueba sin JavaScript' }, { Accept: 'text/html' }),
  ]);
  assert.equal(submitted.status, 201);
  assert.equal(submitted.headers.get('cache-control'), 'no-store');
  assert.equal((await submitted.json()).message, 'Solicitud recibida. Nos pondremos en contacto contigo próximamente.');
  assert.equal(native.status, 303);
  const confirmation = await fetch(new URL(native.headers.get('location'), url));
  assert.match(await confirmation.text(), /Nos pondremos en contacto contigo próximamente\./u);

  const { results } = await CALLBACKS.prepare('SELECT name, phone, email, comments, location, created_at FROM callbacks ORDER BY name').all();
  for (const { created_at } of results) assert.equal(created_at, madridTimestamp(new Date(created_at)));
  const expected = { phone: '+34600000000', email: 'Prueba@xn--caf-dma.example', comments: fields.comments, location: null };
  assert.deepEqual(results.map(({ created_at, ...fields }) => fields), [
    { name: fields.name, ...expected },
    { name: 'Prueba sin JavaScript', ...expected },
  ]);
  const catalanEndpoint = new URL('/ca/solicitudes', url);
  const catalanInvalid = await fetch(catalanEndpoint, {
    method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams({ name: 'Prova' }),
  });
  assert.equal(catalanInvalid.status, 422);
  assert.match((await catalanInvalid.json()).errors.email, /adreça electrònica/u);
  const catalanSubmission = await fetch(catalanEndpoint, {
    method: 'POST', body: new URLSearchParams(fields), redirect: 'manual',
  });
  assert.equal(catalanSubmission.status, 303);
  assert.equal(catalanSubmission.headers.get('location'), '/ca/solicitud-recibida');
  const catalanReceipt = await fetch(new URL(catalanSubmission.headers.get('location'), url));
  assert.equal(catalanReceipt.status, 200);
  assert.match(await catalanReceipt.text(), /<h1>Sol·licitud rebuda<\/h1>/u);
  const catalanNotFound = await fetch(new URL('/ca/no-existeix', url));
  assert.equal(catalanNotFound.status, 404);
  assert.match(await catalanNotFound.text(), /No hem trobat la pàgina/u);
});

test('upgrades an existing D1 table and records location only from Cloudflare metadata', async (t) => {
  const harness = createTestHarness({ workers: [{ configPath: 'wrangler.jsonc' }] });
  t.after(() => harness.close());
  await harness.listen();
  const { CALLBACKS } = await harness.getWorker().getEnv();
  await CALLBACKS.prepare(callbacksSchema.replace(',\n  location TEXT', '')).run();
  await CALLBACKS.prepare('INSERT INTO callbacks (created_at, name, phone) VALUES (?, ?, ?)')
    .bind('2026-11-25T20:47:52.089Z', 'Prueba anterior', '600000000').run();

  function submit(name, metadata) {
    const request = new Request('https://vadeclix.example/solicitudes', {
      method: 'POST',
      headers: { Accept: 'application/json', 'CF-IPCountry': 'FR' },
      body: new URLSearchParams({ name, phone: '600000001', email: 'prueba@example.com', location: 'París' }),
    });
    Object.defineProperty(request, 'cf', { value: metadata });
    return worker.fetch(request, { CALLBACKS });
  }
  const [located, unknown] = await Promise.all([
    submit('Prueba Barcelona', { city: 'Barcelona', country: 'ES', latitude: '41.38', longitude: '2.17' }),
    submit('Prueba sin ubicación', { country: 'XX' }),
  ]);
  assert.equal(located.status, 201);
  assert.equal(unknown.status, 201);
  const { results } = await CALLBACKS.prepare('SELECT name, created_at, location FROM callbacks ORDER BY name').all();
  assert.deepEqual(results.map(({ name, location }) => ({ name, location })), [
    { name: 'Prueba Barcelona', location: 'Barcelona, ES' },
    { name: 'Prueba anterior', location: null },
    { name: 'Prueba sin ubicación', location: null },
  ]);
  assert.equal(results[1].created_at, '2026-11-25T20:47:52.089Z');
});

test('emails the saved callback details and keeps the row if sending fails', async (t) => {
  const harness = createTestHarness({ workers: [{ configPath: 'wrangler.jsonc' }] });
  t.after(() => harness.close());
  await harness.listen();
  const { CALLBACKS } = await harness.getWorker().getEnv();
  const background = [];
  const sends = [];
  const ctx = { waitUntil: (task) => background.push(task) };
  const env = {
    CALLBACKS,
    CALLBACK_EMAIL: {
      async send(message) {
        const record = await CALLBACKS.prepare('SELECT id, created_at FROM callbacks ORDER BY id DESC LIMIT 1').first();
        sends.push({ record, message });
        if (record.id === 2) {
          throw Object.assign(new Error('Test sending failure'), { code: 'E_SENDER_DOMAIN_NOT_AVAILABLE' });
        }
      },
    },
  };
  const contact = { name: 'Prueba aviso', phone: '+34 600 000 043', email: 'avisos@example.com' };
  const fields = { ...contact, sector: 'Comercio', company: 'Negocio de prueba', comments: 'Texto <de prueba> & con saltos.\nSegunda línea.' };
  function post(data, bindings = env, cf) {
    const request = new Request('https://vadeclix.example/solicitudes', {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new URLSearchParams(data),
    });
    Object.defineProperty(request, 'cf', { value: cf });
    return worker.fetch(request, bindings, ctx);
  }

  const errors = t.mock.method(console, 'error', () => {});

  assert.equal((await post({ ...fields, email: '' })).status, 422);
  const broken = { ...env, CALLBACKS: { prepare() { throw new Error('Test storage failure'); } } };
  assert.equal((await post(fields, broken)).status, 500);
  assert.equal(background.length, 0);
  assert.equal(sends.length, 0);

  assert.equal((await post(fields, env, { city: 'Barcelona', country: 'ES' })).status, 201);
  assert.equal(background.length, 1);
  await background[0];
  assert.equal(sends.length, 1);
  const [firstSend] = sends;
  assert.deepEqual(firstSend.message, {
    from: { email: 'formulario@avisos.vadeclix.es', name: 'vadeclix' },
    to: 'clientes@vadeclix.es',
    subject: 'Nueva solicitud de contacto',
    text: [
      'Solicitud n.º 1',
      `Fecha (hora de Barcelona): ${firstSend.record.created_at.replace('T', ' ')}`,
      '',
      'Nombre: Prueba aviso',
      'Teléfono / WhatsApp: +34600000043',
      'Correo electrónico: avisos@example.com',
      'Nombre del negocio: Negocio de prueba',
      'Sector: Comercio',
      'Ubicación aproximada: Barcelona, ES',
      '',
      'Comentarios:',
      fields.comments,
    ].join('\n'),
  });
  assert.equal(firstSend.record.id, 1);

  assert.equal((await post(contact)).status, 201);
  assert.equal(background.length, 2);
  await background[1];
  assert.equal(sends.length, 2);
  assert.match(sends[1].message.text, /Solicitud n.º 2/u);
  assert.match(sends[1].message.text, /Nombre del negocio: Sin datos\nSector: Sin datos\nUbicación aproximada: Sin datos\n\nComentarios:\nSin datos$/u);
  assert.equal((await CALLBACKS.prepare('SELECT COUNT(*) AS count FROM callbacks').first()).count, 2);
  assert.deepEqual(errors.mock.calls.at(-1).arguments, [
    'Callback email alert failed', { callbackId: 2, reason: 'E_SENDER_DOMAIN_NOT_AVAILABLE' },
  ]);
});
