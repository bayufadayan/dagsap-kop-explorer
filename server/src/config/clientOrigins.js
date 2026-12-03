import { env } from './env.js';

const productionOrigins = [
  'https://kop.spid-dagsap.com',
  'https://dagsap-kop-explorer.vercel.app',
];

const developmentOrigins = ['http://localhost:5173'];

export const clientOrigins =
  env.CLIENT_ORIGIN ? env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim())
    : env.NODE_ENV === 'production'
    ? productionOrigins
    : [...productionOrigins, ...developmentOrigins];

for (const origin of clientOrigins) {
  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    throw new Error(`Origin tidak valid: ${origin}`);
  }
  if (
    parsed.origin !== origin ||
    !['http:', 'https:'].includes(parsed.protocol) ||
    (env.NODE_ENV === 'production' && parsed.protocol !== 'https:')
  )
    throw new Error(`Origin tidak valid: ${origin}`);
}
