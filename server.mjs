import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { callbackDatabasePath, openCallbacks } from './src/callbacks.mjs';
import { callbackError, confirmationPage, maxBodyBytes, messagePage, receiveCallback, secureHeaders } from './src/callback-http.mjs';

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
  if (pathname === '/solicitudes' && request.method === 'POST') {
    const result = await receiveCallback({
      headers: new Headers(request.headers),
      origin: publicOrigin ?? `http://${request.headers.host}`,
      readBody: () => readBody(request),
      save: storage.save,
    });
    request.resume();
    return sendReply(response, result);
  }
  if ((request.method !== 'GET' && request.method !== 'HEAD') || pathname === '/solicitudes') {
    return send(response, 405, contentTypes.txt, 'Método no permitido.', { Allow: pathname === '/solicitudes' ? 'POST' : 'GET, HEAD' });
  }
  if (pathname === '/solicitud-recibida') {
    return sendReply(response, confirmationPage());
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
        const result = callbackError(new Headers(request.headers), 500, 'No hemos podido enviar la solicitud. Inténtalo de nuevo o llámanos.');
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
