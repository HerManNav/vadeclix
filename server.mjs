import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { callbackDatabasePath, openCallbacks, validateCallback } from './src/callbacks.mjs';

const publicFiles = new URL('./public/', import.meta.url);
const contentTypes = {
  css: 'text/css; charset=utf-8',
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  svg: 'image/svg+xml',
  txt: 'text/plain; charset=utf-8',
  webp: 'image/webp',
  woff2: 'font/woff2',
};
const secureHeaders = {
  'Content-Security-Policy': "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'",
  'Referrer-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
};
const maxBodyBytes = 16 * 1024;

function send(response, status, type, body, headers = {}) {
  response.writeHead(status, {
    ...secureHeaders,
    'Content-Type': type,
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...headers,
  });
  response.end(body);
}

function messagePage(title, message) {
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · vadeclix</title><link rel="stylesheet" href="/styles.css"><link rel="icon" href="/assets/brand.svg" type="image/svg+xml"></head>
<body><main class="container document"><h1>${title}</h1><p>${message}</p><a class="button button-primary" href="/#contacto">Volver a contacto</a></main></body></html>`;
}

function callbackError(request, response, status, message, errors) {
  if (request.headers.accept?.includes('application/json')) {
    send(response, status, 'application/json; charset=utf-8', JSON.stringify({ message, errors }));
    return;
  }
  const details = errors ? ` ${Object.values(errors).join(' ')}` : '';
  send(response, status, contentTypes.html, messagePage('Revisa tu solicitud', message + details));
}

function isSameOrigin(request, publicOrigin) {
  if (request.headers['sec-fetch-site'] === 'cross-site') return false;
  if (!request.headers.origin) return true;
  return request.headers.origin === (publicOrigin ?? `http://${request.headers.host}`);
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBodyBytes) {
      request.resume();
      return null;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function handleCallback(request, response, storage, publicOrigin) {
  if (!isSameOrigin(request, publicOrigin)) {
    request.resume();
    return callbackError(request, response, 403, 'Envía la solicitud desde nuestra página de contacto.');
  }
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/x-www-form-urlencoded') {
    request.resume();
    return callbackError(request, response, 415, 'El formato de la solicitud no es válido.');
  }
  const tooLarge = () => callbackError(request, response, 413, 'La solicitud es demasiado larga.');
  if (Number(request.headers['content-length']) > maxBodyBytes) {
    request.resume();
    return tooLarge();
  }
  const body = await readBody(request);
  if (body === null) return tooLarge();

  const { values, errors } = validateCallback(new URLSearchParams(body));
  if (Object.keys(errors).length) {
    return callbackError(request, response, 422, 'Revisa los campos marcados.', errors);
  }

  storage.save(values);
  if (request.headers.accept?.includes('application/json')) {
    return send(response, 201, 'application/json; charset=utf-8', JSON.stringify({ message: 'Solicitud recibida. Te llamaremos al número que nos has indicado.' }));
  }
  return send(response, 303, contentTypes.txt, '', { Location: '/solicitud-recibida' });
}

async function serve(request, response, storage, publicOrigin) {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  if (pathname === '/solicitudes' && request.method === 'POST') {
    return handleCallback(request, response, storage, publicOrigin);
  }
  if ((request.method !== 'GET' && request.method !== 'HEAD') || pathname === '/solicitudes') {
    return send(response, 405, contentTypes.txt, 'Método no permitido.', { Allow: pathname === '/solicitudes' ? 'POST' : 'GET, HEAD' });
  }
  if (pathname === '/solicitud-recibida') {
    const body = messagePage('Solicitud recibida', 'Te llamaremos al número que nos has indicado.');
    return send(response, 200, contentTypes.html, body);
  }

  const file = pathname === '/' ? 'index.html' : pathname === '/legal' ? 'legal.html' : pathname.slice(1);
  if (/^(?:(?:index|legal)\.html|[a-z-]+\.(?:css|js)|assets\/[a-z-]+\.(?:svg|txt|webp|woff2))$/u.test(file)) {
    try {
      const body = await readFile(new URL(file, publicFiles));
      const type = contentTypes[file.split('.').at(-1)];
      return send(response, 200, type, body, { 'Cache-Control': 'no-cache' });
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return send(response, 404, contentTypes.html, messagePage('Página no encontrada', 'Comprueba la dirección o vuelve a contacto.'));
}

export function createWebsite({ dbPath = callbackDatabasePath(), publicOrigin = process.env.PUBLIC_ORIGIN } = {}) {
  if (publicOrigin) publicOrigin = new URL(publicOrigin).origin;
  const storage = openCallbacks(dbPath);
  const server = createServer({ headersTimeout: 10_000, requestTimeout: 15_000 }, (request, response) => {
    serve(request, response, storage, publicOrigin).catch((error) => {
      console.error('Request failed:', error.code ?? error.name);
      if (!response.headersSent && !response.destroyed) {
        callbackError(request, response, 500, 'No hemos podido enviar la solicitud. Inténtalo de nuevo o llámanos.');
      }
    });
  });
  server.on('close', () => storage.close());
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const host = process.env.BIND_HOST ?? '127.0.0.1';
  const port = Number(process.env.PORT ?? 3000);
  const server = createWebsite();
  server.listen(port, host, () => console.log(`vadeclix listening on http://${host}:${server.address().port}`));
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close());
}
