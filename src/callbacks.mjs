import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { addCallbackLocation, callbackParameters, callbacksSchema, insertCallback } from './callback-schema.mjs';

export function callbackDatabasePath() {
  const path = process.env.CALLBACK_DB_PATH ?? 'data/callbacks.sqlite';
  return path === ':memory:' ? path : resolve(path);
}

export function openCallbacks(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      BEGIN IMMEDIATE;
      ${callbacksSchema}
    `);
    const columns = callbackColumns(db);
    if (!columns.includes('email')) db.exec('ALTER TABLE callbacks ADD COLUMN email TEXT');
    if (!columns.includes('location')) db.exec(addCallbackLocation);
    db.exec('COMMIT');

    const insert = db.prepare(insertCallback);
    return {
      save(values) {
        insert.run(...callbackParameters(values));
      },
      close() { db.close(); },
    };
  } catch (error) {
    db.close();
    throw error;
  }
}

function callbackColumns(db) {
  return db.prepare("SELECT name FROM pragma_table_info('callbacks')").all().map((row) => row.name);
}

function csvCell(value) {
  let cell = String(value ?? '');
  if (/^[\s\uFEFF]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]|^[\t\r\n]/u.test(cell)) cell = `'${cell}`;
  return `"${cell.replaceAll('"', '""')}"`;
}

export function writeCallbackRows(rows, write) {
  write('\uFEFFfecha_utc,nombre,telefono,sector,empresa,comentarios,correo_electronico,ubicacion\r\n');
  for (const [createdAt, ...details] of rows) {
    const date = new Date(createdAt);
    const utc = Number.isNaN(date.getTime()) ? createdAt : date.toISOString();
    write(`${[utc, ...details].map(csvCell).join(',')}\r\n`);
  }
}

export function writeCallbackCsv(path, write) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    const columns = callbackColumns(db);
    const email = columns.includes('email') ? 'email' : 'NULL';
    const location = columns.includes('location') ? 'location' : 'NULL';
    const query = db.prepare(`SELECT created_at, name, phone, sector, company, comments, ${email}, ${location} FROM callbacks ORDER BY id`);
    query.setReturnArrays(true);
    writeCallbackRows(query.iterate(), write);
  } finally {
    db.close();
  }
}
