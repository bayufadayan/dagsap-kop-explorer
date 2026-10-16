import 'dotenv/config';

import { z } from 'zod';

const parsed = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_HOST: z.string().min(1).default('127.0.0.1'),
    DATABASE_PORT: z.coerce.number().int().positive().default(3306),
    DATABASE_NAME: z.string().min(1),
    DATABASE_USER: z.string().min(1),
    DATABASE_PASSWORD: z.string(),
    CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
    SESSION_COOKIE_SECURE: z.enum(['true', 'false']).default('false'),
    SESSION_ACCESS_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
    SESSION_REFRESH_DAYS: z.coerce.number().int().min(1).max(30).default(7),
    IMPORT_DRAFT_RETENTION_DAYS: z.coerce.number().int().positive().default(7),
  })
  .safeParse(process.env);
if (!parsed.success) {
  throw new Error(
    `Environment tidak valid: ${parsed.error.issues.map((item) => item.path.join('.')).join(', ')}`
  );
}
export const env = parsed.data;
if (
  env.NODE_ENV === 'production' &&
  (env.SESSION_COOKIE_SECURE !== 'true' || !env.CLIENT_ORIGIN.startsWith('https:'))
) {
  throw new Error(
    'Production mewajibkan SESSION_COOKIE_SECURE=true dan CLIENT_ORIGIN HTTPS'
  );
}
