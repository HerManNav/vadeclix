import { closeSync, openSync, writeSync } from 'node:fs';
import { callbackDatabasePath, writeCallbackCsv } from '../src/callbacks.mjs';

const output = process.argv[2];
if (!output) {
  console.error('Usage: npm run export:callbacks -- ./callbacks.csv');
  process.exitCode = 1;
} else {
  let file;
  try {
    writeCallbackCsv(callbackDatabasePath(), (row) => {
      file ??= openSync(output, 'wx', 0o600);
      writeSync(file, row, null, 'utf8');
    });
  } catch (error) {
    console.error(`Export failed (${error.code ?? 'unknown error'}).`);
    process.exitCode = 1;
  } finally {
    if (file !== undefined) closeSync(file);
  }
}
