import { z } from 'zod';

export const rollbackBatchSchema = z
  .object({
    expected_rollback_revision: z.number().int().min(0),
    reason: z.string().trim().min(5, 'Alasan rollback minimal 5 karakter').max(1000),
    mode: z.literal('safe_only'),
    confirm: z.literal(true),
  })
  .strict();
