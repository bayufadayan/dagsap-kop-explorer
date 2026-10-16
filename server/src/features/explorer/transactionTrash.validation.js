import { z } from 'zod';

export const transactionTrashActionSchema = z
  .object({
    expected_version: z.number().int().positive(),
    reason: z.string().trim().min(3, 'Alasan minimal 3 karakter').max(1000),
  })
  .strict();

export const deletedTransactionsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();
