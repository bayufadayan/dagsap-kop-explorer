import { spawnSync } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

async function listJavaScript(directory) {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...(await listJavaScript(file)));
    else if (/\.(?:cjs|js)$/.test(entry.name)) result.push(file);
  }
  return result;
}
let checked = 0;
let failed = false;
for (const directory of [
  new URL('../', import.meta.url),
  new URL('../../tests/', import.meta.url),
]) {
  for (const file of await listJavaScript(fileURLToPath(directory))) {
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    checked++;
    if (result.status !== 0) {
      failed = true;
      console.error(`${file}: ${result.stderr}`);
    }
  }
}
console.log(`Pemeriksaan sintaks: ${checked} file, ${failed ? 'gagal' : 'lulus'}.`);
if (failed) process.exitCode = 1;
