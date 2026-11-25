import { validateCallback } from './validate-callback.mjs';

export const secureHeaders = {
  'Content-Security-Policy': "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'",
  'Referrer-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
};
export const maxBodyBytes = 16 * 1024;
const receivedTitle = 'Solicitud recibida';
const receivedMessage = 'Nos pondremos en contacto contigo próximamente.';
const htmlType = 'text/html; charset=utf-8';

export function messagePage(title, message) {
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · vadeclix</title><link rel="stylesheet" href="/styles.css"><link rel="icon" href="/assets/brand.svg" type="image/svg+xml"></head>
<body><main class="container document"><h1>${title}</h1><p>${message}</p><a class="button button-primary" href="/#contacto">Volver a contacto</a></main></body></html>`;
}

export function reply(status, type, body, headers = {}) {
  return { status, type, body, headers };
}

const jsonReply = (status, data) => reply(status, 'application/json; charset=utf-8', JSON.stringify(data));
const acceptsJson = (headers) => headers.get('accept')?.includes('application/json');

export function callbackError(headers, status, message, errors) {
  if (acceptsJson(headers)) return jsonReply(status, { message, errors });
  const details = errors ? ` ${Object.values(errors).join(' ')}` : '';
  return reply(status, htmlType, messagePage('Revisa tu solicitud', message + details));
}

export function confirmationPage() {
  return reply(200, htmlType, messagePage(receivedTitle, receivedMessage));
}

export async function receiveCallback({ headers, origin, readBody, save }) {
  const submittedOrigin = headers.get('origin');
  if (headers.get('sec-fetch-site') === 'cross-site' || (submittedOrigin !== null && submittedOrigin !== origin)) {
    return callbackError(headers, 403, 'Envía la solicitud desde nuestra página de contacto.');
  }
  if (headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/x-www-form-urlencoded') {
    return callbackError(headers, 415, 'El formato de la solicitud no es válido.');
  }
  const tooLarge = () => callbackError(headers, 413, 'La solicitud es demasiado larga.');
  if (Number(headers.get('content-length')) > maxBodyBytes) return tooLarge();
  const body = await readBody();
  if (body === null) return tooLarge();

  const { values, errors } = validateCallback(new URLSearchParams(body));
  if (Object.keys(errors).length) return callbackError(headers, 422, 'Revisa los campos marcados.', errors);

  await save(values);
  if (acceptsJson(headers)) return jsonReply(201, { message: `${receivedTitle}. ${receivedMessage}` });
  return reply(303, 'text/plain; charset=utf-8', '', { Location: '/solicitud-recibida' });
}
