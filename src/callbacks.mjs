import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const fields = {
  name: { label: 'un nombre', limit: 100, required: true },
  phone: { label: 'un teléfono', limit: 40, required: true },
  sector: { label: 'un sector', limit: 100 },
  company: { label: 'un nombre de empresa', limit: 120 },
  comments: { label: 'un comentario', limit: 1000 },
};

export function validateCallback(params) {
  const values = {};
  const errors = {};

  for (const [field, rule] of Object.entries(fields)) {
    const raw = params.get(field) ?? '';
    const value = raw.trim().normalize('NFC');
    const plainText = field === 'comments' ? value.replace(/[\n\r\t]/gu, '') : value;
    if (params.getAll(field).length > 1) {
      errors[field] = `Introduce solo ${rule.label}.`;
    } else if (!value && rule.required) {
      errors[field] = `Introduce ${rule.label}.`;
    } else if (raw.length > rule.limit || /\p{Cc}/u.test(plainText)) {
      errors[field] = `Introduce ${rule.label} de hasta ${rule.limit} caracteres válidos.`;
    } else {
      values[field] = value || null;
    }
  }

  if (values.phone) {
    const phone = values.phone.replace(/[\s().-]/gu, '').replace(/^00/u, '+');
    if (/^(?:[0-9]{9}|\+[1-9][0-9]{7,14})$/u.test(phone)) {
      values.phone = phone;
    } else {
      errors.phone = 'Introduce un teléfono de 9 cifras o añade el prefijo internacional.';
    }
  }

  return { values, errors };
}

export function callbackDatabasePath() {
  const path = process.env.CALLBACK_DB_PATH ?? 'data/callbacks.sqlite';
  return path === ':memory:' ? path : resolve(path);
}

export function openCallbacks(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS callbacks (
      id INTEGER PRIMARY KEY,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      sector TEXT,
      company TEXT,
      comments TEXT
    ) STRICT;
  `);
  const insert = db.prepare('INSERT INTO callbacks (name, phone, sector, company, comments) VALUES (?, ?, ?, ?, ?)');
  return {
    save({ name, phone, sector, company, comments }) {
      insert.run(name, phone, sector, company, comments);
    },
    close() { db.close(); },
  };
}

function csvCell(value) {
  let cell = String(value ?? '');
  if (/^[\s\uFEFF]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]|^[\t\r\n]/u.test(cell)) cell = `'${cell}`;
  return `"${cell.replaceAll('"', '""')}"`;
}

export function writeCallbackCsv(path, write) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    write('\uFEFFfecha_utc,nombre,telefono,sector,empresa,comentarios\r\n');
    const query = db.prepare('SELECT created_at, name, phone, sector, company, comments FROM callbacks ORDER BY id');
    query.setReturnArrays(true);
    for (const row of query.iterate()) write(`${row.map(csvCell).join(',')}\r\n`);
  } finally {
    db.close();
  }
}
