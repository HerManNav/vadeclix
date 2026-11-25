import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { callbackDatabasePath, openCallbacks } from './src/callbacks.mjs';
import { callbackError, confirmationPage, maxBodyBytes, messagePage, receiveCallback, secureHeaders } from './src/callback-http.mjs';
import { callbackLocale } from './src/callback-locales.mjs';

const publicFiles = new URL('./public/', import.meta.url);
const pageFiles = new Map([
  ['/', 'index.html'],
  ['/ca/', 'ca/index.html'],
  ['/legal', 'legal.html'],
  ['/ca/legal', 'ca/legal.html'],
]);
for (const prefix of ['', '/ca', '/en']) {
  for (const slug of ['floristeria', 'taller', 'hobby']) {
    const path = `${prefix}/plantillas/${slug}`;
    pageFiles.set(path, path.slice(1) + '.html');
  }
}
const publicPages = new Set(pageFiles.values());
const siteAsset = /^(?:[a-z-]+\.(?:css|js)|assets\/[a-z-]+\.(?:svg|txt|webp|woff2))$/u;
const templateAsset = /^plantillas\/(?:demo-form\.js|(?:floristeria|taller|hobby)\/[a-z0-9-]+\.(?:css|js|svg|webp|woff2|txt))$/u;
const contentTypes = {
  css: 'text/css; charset=utf-8',
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  svg: 'image/svg+xml',
  txt: 'text/plain; charset=utf-8',
  webp: 'image/webp',
  woff2: 'font/woff2',
};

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

function sendReply(response, { status, type, body, headers }) {
  send(response, status, type, body, headers);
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

async function serve(request, response, storage, publicOrigin) {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  const locale = callbackLocale(pathname);
  const isSubmission = pathname === `${locale.prefix}/solicitudes`;
  if (isSubmission && request.method === 'POST') {
    const result = await receiveCallback({
      headers: new Headers(request.headers),
      locale,
      origin: publicOrigin ?? `http://${request.headers.host}`,
      readBody: () => readBody(request),
      save: storage.save,
    });
    request.resume();
    return sendReply(response, result);
  }
  if ((request.method !== 'GET' && request.method !== 'HEAD') || isSubmission) {
    return send(response, 405, contentTypes.txt, locale.methodNotAllowed, { Allow: isSubmission ? 'POST' : 'GET, HEAD' });
  }
  if (pathname === `${locale.prefix}/solicitud-recibida`) {
    return sendReply(response, confirmationPage(locale));
  }

  if (pathname === '/ca') {
    return send(response, 308, contentTypes.txt, '', { Location: '/ca/' + new URL(request.url, 'http://localhost').search });
  }
  const file = pageFiles.get(pathname) ?? pathname.slice(1);
  if (publicPages.has(file) || siteAsset.test(file) || templateAsset.test(file)) {
    try {
      const body = await readFile(new URL(file, publicFiles));
      const type = contentTypes[file.split('.').at(-1)];
      return send(response, 200, type, body, { 'Cache-Control': 'no-cache' });
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return send(response, 404, contentTypes.html, messagePage(locale.notFoundTitle, locale.notFoundMessage, locale));
}

export function createWebsite({ dbPath = callbackDatabasePath(), publicOrigin = process.env.PUBLIC_ORIGIN } = {}) {
  if (publicOrigin) publicOrigin = new URL(publicOrigin).origin;
  const storage = openCallbacks(dbPath);
  const server = createServer({ headersTimeout: 10_000, requestTimeout: 15_000 }, (request, response) => {
    serve(request, response, storage, publicOrigin).catch((error) => {
      console.error('Request failed:', error.code ?? error.name);
      if (!response.headersSent && !response.destroyed) {
        const result = callbackError(new Headers(request.headers), 500, callbackLocale(request.url));
        sendReply(response, result);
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
