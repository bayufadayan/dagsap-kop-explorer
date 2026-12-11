import { z } from 'zod';

const amount = z.string().regex(/^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/);

export const editKasbonAmountSchema = z.object({
  amount,
  expected_version: z.number().int().positive(),
  reason: z.string().trim().min(5).max(1000),
}).strict();

export const releaseKasbonSchema = z.object({
  amount,
  reference_no: z.string().trim().min(1).max(120),
  realized_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }),
  expected_version: z.number().int().positive(),
  reason: z.string().trim().min(5).max(1000),
}).strict();
