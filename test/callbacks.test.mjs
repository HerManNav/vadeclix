import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { createWebsite } from '../server.mjs';
import { openCallbacks, validateCallback, writeCallbackCsv } from '../src/callbacks.mjs';

const valid = { name: 'María Ruiz', phone: '+34 (623) 055-696', email: 'Maria+web@EXAMPLE.COM' };
const params = (fields) => new URLSearchParams(fields);

async function startWebsite(t, options) {
  const server = createWebsite({ dbPath: ':memory:', ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

function post(base, fields, options = {}) {
  return fetch(`${base}/solicitudes`, {
    method: 'POST',
    body: params(fields),
    ...options,
    headers: { Accept: 'application/json', ...options.headers },
  });
}

test('normalizes names and Spanish and international phone numbers', () => {
  for (const [input, expected] of [['623 055 696', '623055696'], [valid.phone, '+34623055696'], ['0033 1 42 68 53 00', '+33142685300']]) {
    const result = validateCallback(params({ ...valid, name: '  Mari\u0301a Ruiz  ', phone: input }));
    assert.deepEqual(result.errors, {});
    assert.deepEqual(result.values, { name: 'María Ruiz', phone: expected, email: 'Maria+web@example.com', sector: null, company: null, comments: null });
  }
  for (const phone of ['000', '004', '+0123456789', '+1234567890123456', '623-055-69A', '12345678', '++34623055696']) {
    assert.match(validateCallback(params({ ...valid, phone })).errors.phone, /prefijo internacional/u);
  }
});

test('requires a valid email and normalizes international domains', () => {
  for (const email of ['', 'nombre', 'a..b@example.com', 'a@-example.com', 'a@example', 'a@example.com/ruta', 'a@b@example.com', `${'a'.repeat(65)}@example.com`]) {
    assert.match(validateCallback(params({ ...valid, email })).errors.email, /correo electrónico/u);
  }
  assert.equal(validateCallback(params({ ...valid, email: '  persona@café.example ' })).values.email, 'persona@xn--caf-dma.example');
  const duplicate = params(valid);
  duplicate.append('email', 'otro@example.com');
  assert.match(validateCallback(duplicate).errors.email, /solo/u);
});

test('validates required fields, duplicates, limits and control characters', () => {
  assert.deepEqual(Object.keys(validateCallback(params({ name: '  ' })).errors), ['name', 'phone', 'email']);
  const excessive = params({ name: 'x'.repeat(101), phone: 'x'.repeat(41), email: 'x'.repeat(255), sector: '\0hostel', company: 'x'.repeat(121), comments: 'x'.repeat(1001) });
  assert.deepEqual(Object.keys(validateCallback(excessive).errors), ['name', 'phone', 'email', 'sector', 'company', 'comments']);
  excessive.append('phone', valid.phone);
  assert.match(validateCallback(excessive).errors.phone, /solo/u);
  const comments = 'Presupuesto para una web.\r\n¿Podemos hablar?';
  assert.equal(validateCallback(params({ ...valid, comments })).values.comments, comments);
});

test('serves the Spanish site, required assets and legal content', async (t) => {
  const base = await startWebsite(t);
  for (const path of ['/', '/legal', '/styles.css', '/site.js', '/motion.js', '/city-map.js', '/assets/brand.svg', '/assets/icons.svg', '/assets/barcelona.webp', '/assets/space-grotesk.woff2']) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    assert.ok(response.headers.get('content-security-policy')?.includes("form-action 'self'"));
    assert.ok((await response.arrayBuffer()).byteLength > 0);
  }
  const head = await fetch(base, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  for (const path of ['/data/callbacks.sqlite', '/src/callbacks.mjs', '/package.json', '/assets/%2e%2e%2fsrc/callbacks.js']) {
    const response = await fetch(base + path);
    assert.equal(response.status, 404, path);
    assert.match(await response.text(), /Página no encontrada/u);
  }
  const noReadback = await fetch(`${base}/solicitudes`);
  assert.equal(noReadback.status, 405);
  assert.equal(noReadback.headers.get('allow'), 'POST');
});

test('blocks cross-origin requests and supports the configured HTTPS origin', async (t) => {
  const base = await startWebsite(t, { publicOrigin: 'https://vadeclix.example/' });
  assert.equal((await post(base, valid, { headers: { Origin: 'https://other.example' } })).status, 403);
  assert.equal((await post(base, valid, { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
  assert.equal((await post(base, valid, { headers: { Origin: 'https://vadeclix.example' } })).status, 201);
});

test('rejects invalid input, content types and oversized streamed requests', async (t) => {
  const base = await startWebsite(t);
  const invalid = await post(base, { ...valid, phone: 'no' });
  assert.equal(invalid.status, 422);
  assert.match((await invalid.json()).errors.phone, /teléfono/u);
  const missingEmail = await post(base, { name: valid.name, phone: valid.phone });
  assert.equal(missingEmail.status, 422);
  assert.match((await missingEmail.json()).errors.email, /correo electrónico/u);
  const wrongType = await post(base, valid, { body: '{}' });
  assert.equal(wrongType.status, 415);
  assert.equal((await post(base, { ...valid, comments: 'x'.repeat(17_000) })).status, 413);
  const stream = new ReadableStream({ start(controller) {
    controller.enqueue(Buffer.alloc(9_000, 'a'));
    controller.enqueue(Buffer.alloc(9_000, 'b'));
    controller.close();
  } });
  const chunked = await post(base, valid, { body: stream, duplex: 'half', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
  assert.equal(chunked.status, 413);
});

test('stores callbacks durably, including simultaneous submissions and native form posts', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'vadeclix-test-'));
  const path = join(directory, 'callbacks.sqlite');
  const base = await startWebsite(t, { dbPath: path });
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const responses = await Promise.all(Array.from({ length: 6 }, (_, i) => post(base, { ...valid, sector: 'Comercio', company: `Tienda ${i}`, comments: 'Llamadme por la tarde.', ignore: 'discard' })));
  for (const response of responses) {
    assert.equal(response.status, 201);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.match((await response.json()).message, /Solicitud recibida/u);
  }
  const native = await fetch(`${base}/solicitudes`, { method: 'POST', body: params(valid), redirect: 'manual' });
  assert.equal(native.status, 303);
  assert.equal(native.headers.get('location'), '/solicitud-recibida');
  assert.match(await (await fetch(base + native.headers.get('location'))).text(), /Te llamaremos/u);
  await post(base, { phone: 'bad' });

  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const rows = db.prepare('SELECT * FROM callbacks ORDER BY id').all();
    assert.equal(rows.length, 7);
    assert.equal(new Set(rows.slice(0, 6).map((row) => row.company)).size, 6);
    assert.deepEqual(Object.keys(rows[0]), ['id', 'created_at', 'name', 'phone', 'sector', 'company', 'comments', 'email']);
    assert.deepEqual({ ...rows.at(-1), created_at: 'ignored' }, { id: 7, created_at: 'ignored', name: 'María Ruiz', phone: '+34623055696', sector: null, company: null, comments: null, email: 'Maria+web@example.com' });
    assert.match(rows[0].created_at, /^\d{4}-\d{2}-\d{2}T.+Z$/u);
  } finally { db.close(); }
});

test('preserves older databases, exports before migration and accepts old writes after upgrade', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'vadeclix-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'callbacks.sqlite');
  const legacy = new DatabaseSync(path);
  try {
    legacy.exec(`CREATE TABLE callbacks (
      id INTEGER PRIMARY KEY,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      name TEXT NOT NULL, phone TEXT NOT NULL, sector TEXT, company TEXT, comments TEXT
    ) STRICT;`);
    const writeLegacy = legacy.prepare('INSERT INTO callbacks (name, phone, sector, company, comments) VALUES (?, ?, ?, ?, ?)');
    writeLegacy.run('Núria antigua', '612000001', 'Comercio', 'Tienda', 'Prueba');
    const original = [];
    writeCallbackCsv(path, (row) => original.push(row));
    assert.ok(original[1].endsWith(',"Núria antigua","612000001","Comercio","Tienda","Prueba",""\r\n'));

    const storage = openCallbacks(path);
    try {
      storage.save(validateCallback(params(valid)).values);
      writeLegacy.run('Núria anterior', '612000002', null, null, null);
    } finally { storage.close(); }
    openCallbacks(path).close();
    const actual = legacy.prepare('SELECT id, name, email, comments FROM callbacks ORDER BY id').all().map((row) => ({ ...row }));
    assert.deepEqual(actual, [
      { id: 1, name: 'Núria antigua', email: null, comments: 'Prueba' },
      { id: 2, name: 'María Ruiz', email: 'Maria+web@example.com', comments: null },
      { id: 3, name: 'Núria anterior', email: null, comments: null },
    ]);
  } finally { legacy.close(); }
});

test('exports a spreadsheet-safe CSV and refuses to overwrite an existing export', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'vadeclix-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const dbPath = join(directory, 'callbacks.sqlite');
  const output = join(directory, 'callbacks.csv');
  const storage = openCallbacks(dbPath);
  storage.save({ name: 'Elena "López"', phone: '+34623055696', sector: '=1+1', company: '@empresa', comments: 'Primera, línea\nSegunda línea', email: '+elena@example.com' });
  storage.save({ name: 'Óscar', phone: '623055696', sector: null, company: null, comments: null, email: 'oscar@example.com' });
  storage.close();
  const rows = [];
  writeCallbackCsv(dbPath, (row) => rows.push(row));
  assert.equal(rows[0], '\uFEFFfecha_utc,nombre,telefono,sector,empresa,comentarios,correo_electronico\r\n');
  assert.ok(rows[1].endsWith(`,"Elena ""López""","'+34623055696","'=1+1","'@empresa","Primera, línea\nSegunda línea","'+elena@example.com"\r\n`));
  assert.ok(rows[2].endsWith(',"Óscar","623055696","","","","oscar@example.com"\r\n'));
  const exportFile = () => spawnSync(process.execPath, ['scripts/export-callbacks.mjs', output], { env: { ...process.env, CALLBACK_DB_PATH: dbPath }, encoding: 'utf8' });
  assert.equal(exportFile().status, 0);
  assert.equal(readFileSync(output, 'utf8'), rows.join(''));
  const second = exportFile();
  assert.equal(second.status, 1);
  assert.match(second.stderr, /EEXIST/u);
  assert.equal(readFileSync(output, 'utf8'), rows.join(''));
});
