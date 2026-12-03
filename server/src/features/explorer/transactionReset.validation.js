import { z } from 'zod';

const origin = z.string().trim().min(1).max(150);
export const resetScopeSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('all') }).strict(),
  z.object({ mode: z.literal('origin'), asal_kop: origin }).strict(),
  z
    .object({
      mode: z.literal('period'),
      asal_kop: origin,
      year: z.number().int().min(2000).max(2100),
      month: z.number().int().min(1).max(12),
    })
    .strict(),
]);
export const executeResetSchema = z
  .object({
    preview_id: z.string().uuid(),
    confirmation: z.literal('RESET'),
  })
  .strict();
export const resetAuditQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();
