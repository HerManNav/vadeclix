import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { writeCallbackRows } from '../src/callbacks.mjs';

const [output, target = '--local', ...extra] = process.argv.slice(2);
const columns = ['created_at', 'name', 'phone', 'sector', 'company', 'comments', 'email', 'location'];
const wrangler = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url));

function query(sql) {
  const result = spawnSync(process.execPath, [wrangler, 'd1', 'execute', 'CALLBACKS', target, '--json', '--command', sql], {
    encoding: 'utf8',
    maxBuffer: 4 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('Wrangler could not query D1. Check the Workers account and database binding.');
  const [response] = JSON.parse(result.stdout);
  if (!response.success) throw new Error('The D1 query failed.');
  return response.results;
}

function* rows() {
  const [table] = query("SELECT name FROM sqlite_schema WHERE type = 'table' AND name = 'callbacks'");
  if (!table) return;
  const available = query("SELECT name FROM pragma_table_info('callbacks')").map((row) => row.name);
  const projection = columns.map((column) => available.includes(column) ? column : `NULL AS ${column}`).join(', ');
  const batchSize = 500;
  let cursor = 0;
  const [{ last_id: lastId }] = query('SELECT COALESCE(MAX(id), 0) AS last_id FROM callbacks');
  while (cursor < lastId) {
    const batch = query(`SELECT id, ${projection} FROM callbacks WHERE id > ${cursor} AND id <= ${lastId} ORDER BY id LIMIT ${batchSize}`);
    if (batch.length === 0) return;
    for (const item of batch) yield columns.map((key) => item[key]);
    cursor = batch.at(-1).id;
  }
}

if (!output || !['--local', '--remote'].includes(target) || extra.length) {
  console.error('Usage: npm run export:callbacks:cloudflare -- ./callbacks.csv [--local | --remote]');
  process.exitCode = 1;
} else {
  try {
    const chunks = [];
    writeCallbackRows(rows(), (chunk) => chunks.push(chunk));
    writeFileSync(output, chunks.join(''), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    console.error(`Export failed (${error.code ?? error.message}).`);
    process.exitCode = 1;
  }
}
