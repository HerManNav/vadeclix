export const spanish = {
  lang: 'es',
  prefix: '',
  receivedTitle: 'Solicitud recibida',
  receivedMessage: 'Nos pondremos en contacto contigo próximamente.',
  backToContact: 'Volver a contacto',
  reviewTitle: 'Revisa tu solicitud',
  notFoundTitle: 'Página no encontrada',
  notFoundMessage: 'Comprueba la dirección o vuelve a contacto.',
  methodNotAllowed: 'Método no permitido.',
  errors: {
    403: 'Envía la solicitud desde nuestra página de contacto.',
    413: 'La solicitud es demasiado larga.',
    415: 'El formato de la solicitud no es válido.',
    422: 'Revisa los campos marcados.',
    500: 'No hemos podido enviar la solicitud. Inténtalo de nuevo o llámanos.',
  },
  fields: {
    name: 'un nombre', phone: 'un teléfono', email: 'un correo electrónico',
    sector: 'un sector', company: 'un nombre de empresa', comments: 'un comentario',
  },
  duplicate: (field) => `Introduce solo ${field}.`,
  required: (field) => `Introduce ${field}.`,
  invalidText: (field, limit) => `Introduce ${field} de hasta ${limit} caracteres válidos.`,
  invalidPhone: 'Introduce un teléfono de 9 cifras o añade el prefijo internacional.',
  invalidEmail: 'Introduce un correo electrónico válido.',
};

const catalan = {
  lang: 'ca',
  prefix: '/ca',
  receivedTitle: 'Sol·licitud rebuda',
  receivedMessage: 'Ens posarem en contacte amb tu aviat.',
  backToContact: 'Torna al formulari de contacte',
  reviewTitle: 'Revisa la sol·licitud',
  notFoundTitle: 'No hem trobat la pàgina',
  notFoundMessage: 'Comprova l’adreça o torna al formulari de contacte.',
  methodNotAllowed: 'Mètode no permès.',
  errors: {
    403: 'Envia la sol·licitud des de la nostra pàgina de contacte.',
    413: 'La sol·licitud és massa llarga.',
    415: 'El format de la sol·licitud no és vàlid.',
    422: 'Revisa els camps marcats.',
    500: 'No hem pogut enviar la sol·licitud. Torna-ho a provar o truca’ns.',
  },
  fields: {
    name: 'un nom', phone: 'un número de telèfon', email: 'una adreça electrònica',
    sector: 'un sector', company: 'un nom d’empresa', comments: 'un comentari',
  },
  duplicate: (field) => `Introdueix només ${field}.`,
  required: (field) => `Introdueix ${field}.`,
  invalidText: (field, limit) => `Introdueix ${field} de fins a ${limit} caràcters vàlids.`,
  invalidPhone: 'Introdueix un número de telèfon de 9 xifres o afegeix-hi el prefix internacional.',
  invalidEmail: 'Introdueix una adreça electrònica vàlida.',
};

export function callbackLocale(pathname) {
  return pathname === '/ca' || pathname.startsWith('/ca/') ? catalan : spanish;
}
