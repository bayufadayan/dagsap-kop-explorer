import { z } from 'zod';

const columns = [
  'transaction_date',
  'pic_name',
  'department_name',
  'account_code',
  'account_name',
  'description',
  'reference_no',
  'debit',
  'credit',
  'reported_balance',
  'period',
];
const required = ['transaction_date', 'description', 'debit', 'credit', 'period'];
export const importIdSchema = z.string().uuid();

export function validatePrepareFields(body) {
  const parsed = z
    .object({
      report_year: z.coerce.number().int().min(2000).max(2100),
      report_month: z.coerce.number().int().min(1).max(12),
      sheet_name: z.string().trim().min(1).max(255),
      header_row: z.coerce.number().int().min(1).max(100),
      column_mapping: z.string().min(2).max(3000),
    })
    .strict()
    .parse(body);
  let mapping;
  try {
    mapping = JSON.parse(parsed.column_mapping);
  } catch {
    throw new Error('Mapping kolom harus berupa JSON valid');
  }
  if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping))
    throw new Error('Mapping kolom tidak valid');
  const result = {};
  for (const [key, value] of Object.entries(mapping)) {
    if (!columns.includes(key) || typeof value !== 'string' || !/^[A-Z]{1,2}$/i.test(value))
      throw new Error(`Mapping tidak valid: ${key}`);
    result[key] = value.toUpperCase();
  }
  for (const key of required)
    if (!result[key]) throw new Error(`Mapping wajib belum lengkap: ${key}`);
  if (new Set(Object.values(result)).size !== Object.values(result).length)
    throw new Error('Kolom Excel tidak boleh digunakan dua kali');
  return { ...parsed, column_mapping: result };
}

export const commitImportSchema = z
  .object({
    review_version: z.number().int().min(1),
    approved_masters: z
      .object({
        accounts: z.array(z.string().trim().min(1).max(40)).max(500).default([]),
        departments: z.array(z.string().trim().min(1).max(150)).max(500).default([]),
        pics: z.array(z.string().trim().min(1).max(310)).max(500).default([]),
      })
      .strict(),
    account_updates: z
      .array(
        z
          .object({
            code: z.string().trim().min(1).max(40),
            name: z.string().trim().min(1).max(180),
            expected_version: z.number().int().min(1),
          })
          .strict()
      )
      .max(500)
      .default([]),
    row_decisions: z
      .array(
        z
          .object({
            row_id: z.string().uuid(),
            decision: z.enum([
              'skip',
              'keep_database',
              'reject',
              'insert',
              'insert_as_new',
              'overwrite',
            ]),
            expected_transaction_version: z.number().int().min(1).optional(),
          })
          .strict()
      )
      .max(20000)
      .default([]),
    acknowledge_unverifiable: z.boolean().default(false),
    override_reason: z.string().trim().max(1000).optional(),
  })
  .strict();
