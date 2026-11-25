import { domainToASCII } from 'node:url';
import { spanish } from './callback-locales.mjs';

const fields = {
  name: { limit: 100, required: true },
  phone: { limit: 40, required: true },
  email: { limit: 254, required: true },
  sector: { limit: 100 },
  company: { limit: 120 },
  comments: { limit: 1000 },
};

function normalizeEmail(value) {
  const [local, domain, extra] = value.split('@');
  if (!domain || extra !== undefined || local.length > 64) return null;
  if (!/^[\w!#$%&'*+/=?^`{|}~-]+(?:\.[\w!#$%&'*+/=?^`{|}~-]+)*$/u.test(local)) return null;
  if (/[\s:/\\%?#\[\]]/u.test(domain)) return null;
  const ascii = domainToASCII(domain);
  const labels = ascii.split('.');
  if (labels.length < 2 || !labels.every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/iu.test(label))) return null;
  const email = `${local}@${ascii}`;
  return email.length <= fields.email.limit ? email : null;
}

export function validateCallback(params, locale = spanish) {
  const values = {};
  const errors = {};

  for (const [field, rule] of Object.entries(fields)) {
    const raw = params.get(field) ?? '';
    const value = raw.trim().normalize('NFC');
    const plainText = field === 'comments' ? value.replace(/[\n\r\t]/gu, '') : value;
    if (params.getAll(field).length > 1) {
      errors[field] = locale.duplicate(locale.fields[field]);
    } else if (!value && rule.required) {
      errors[field] = locale.required(locale.fields[field]);
    } else if (raw.length > rule.limit || /\p{Cc}/u.test(plainText)) {
      errors[field] = locale.invalidText(locale.fields[field], rule.limit);
    } else {
      values[field] = value || null;
    }
  }

  if (values.phone) {
    const phone = values.phone.replace(/[\s().-]/gu, '').replace(/^00/u, '+');
    if (/^(?:[0-9]{9}|\+[1-9][0-9]{7,14})$/u.test(phone)) {
      values.phone = phone;
    } else {
      errors.phone = locale.invalidPhone;
    }
  }

  if (values.email) {
    const email = normalizeEmail(values.email);
    if (email) values.email = email;
    else errors.email = locale.invalidEmail;
  }

  return { values, errors };
}
