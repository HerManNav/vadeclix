import { callbackError, confirmationPage, maxBodyBytes, messagePage, receiveCallback, reply, secureHeaders } from './src/callback-http.mjs';
import { callbackLocale } from './src/callback-locales.mjs';
import { sendCallbackAlert } from './src/callback-alert.mjs';
import { addCallbackLocation, callbackParameters, callbacksSchema, insertCallback, madridTimestamp } from './src/callback-schema.mjs';

function reportedLocation(cf, hostname) {
  if (['127.0.0.1', 'localhost', '[::1]'].includes(hostname)) return null;
  const city = cf?.city?.trim();
  const country = /^[A-Z]{2}$/u.test(cf?.country) && cf.country !== 'XX' ? cf.country : null;
  return [city, country].filter(Boolean).join(', ') || null;
}

async function saveCallback(database, values) {
  // The first valid request can initialize a newly provisioned database.
  const insert = () => database.batch([
    database.prepare(callbacksSchema),
    database.prepare(insertCallback).bind(...callbackParameters(values)),
  ]);
  try {
    return await insert();
  } catch (error) {
    if (!/table callbacks has no column named location/u.test(error.message)) throw error;
    try {
      await database.prepare(addCallbackLocation).run();
    } catch (migrationError) {
      // Another request may have added the column while this request was waiting.
      if (!/duplicate column name: location/u.test(migrationError.message)) throw migrationError;
    }
    return insert();
  }
}

async function readBody(stream) {
  if (!stream) return '';
  const decoder = new TextDecoder('utf-8', { ignoreBOM: true });
  let size = 0;
  let text = '';
  for await (const chunk of stream) {
    size += chunk.byteLength;
    if (size > maxBodyBytes) return null;
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

function respond(request, { status, type, body, headers }) {
  return new Response(request.method === 'HEAD' ? null : body, {
    status,
    headers: { ...secureHeaders, 'Content-Type': type, 'Cache-Control': 'no-store', ...headers },
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const locale = callbackLocale(url.pathname);
    if (url.pathname === `${locale.prefix}/solicitudes`) {
      if (request.method !== 'POST') {
        return respond(request, reply(405, 'text/plain; charset=utf-8', locale.methodNotAllowed, { Allow: 'POST' }));
      }
      try {
        const result = await receiveCallback({
          headers: request.headers,
          locale,
          origin: url.origin,
          readBody: () => readBody(request.body),
          async save(values) {
            const callback = {
              ...values,
              location: reportedLocation(request.cf, url.hostname),
              createdAt: madridTimestamp(),
            };
            const [, saved] = await saveCallback(env.CALLBACKS, callback);
            if (env.CALLBACK_EMAIL) {
              ctx.waitUntil(sendCallbackAlert(env.CALLBACK_EMAIL, saved.meta.last_row_id, callback));
            }
          },
        });
        return respond(request, result);
      } catch (error) {
        console.error('Callback storage failed:', error.name);
        return respond(request, callbackError(request.headers, 500, locale));
      }
    }
    if (url.pathname === `${locale.prefix}/solicitud-recibida`) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return respond(request, reply(405, 'text/plain; charset=utf-8', locale.methodNotAllowed, { Allow: 'GET, HEAD' }));
      }
      return respond(request, confirmationPage(locale));
    }
    const asset = await env.ASSETS.fetch(request);
    if (asset.status === 404 && locale.lang === 'ca') {
      return respond(request, reply(404, 'text/html; charset=utf-8', messagePage(locale.notFoundTitle, locale.notFoundMessage, locale)));
    }
    return asset;
  },
};
