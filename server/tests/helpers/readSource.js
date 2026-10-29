import { readFile } from 'node:fs/promises';

import { format } from 'prettier';

export function formatSource(source) {
  return format(source, {
    parser: 'babel',
    singleQuote: false,
    printWidth: 10000,
    objectWrap: 'collapse',
  });
}

export async function readSource(file, encoding = 'utf8') {
  return formatSource(await readFile(file, encoding));
}
