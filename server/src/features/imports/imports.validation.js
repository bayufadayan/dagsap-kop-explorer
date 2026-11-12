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
  'depo_cabang',
];
const required = ['transaction_date', 'description', 'debit', 'credit', 'period'];
const manualRowSchema = z
  .object({
    transaction_date: z.string().max(30),
    pic_name: z.string().max(150),
    department_name: z.string().max(150),
    account_code: z.string().max(40),
    account_name: z.string().max(180),
    description: z.string().max(10000),
    reference_no: z.string().max(120),
    debit: z.string().max(100),
    credit: z.string().max(100),
    reported_balance: z.string().max(100),
    period: z.string().max(20),
    depo_cabang: z.string().max(150).optional().default(''),
  })
  .strict();
export const importIdSchema = z.string().uuid();

export function validatePrepareFields(body) {
  const parsed = z
    .object({
      report_year: z.coerce.number().int().min(2000).max(2100),
      report_month: z.coerce.number().int().min(1).max(12),
      sheet_name: z.string().trim().min(1).max(255),
      header_row: z.coerce.number().int().min(1).max(100),
      asal_kop: z.string().trim().min(1).max(150),
      column_mapping: z.string().min(2).max(3000),
      manual_rows: z.string().max(2000000).optional().default('[]'),
      depo_overrides: z.string().max(6000000).optional().default('[]'),
      row_adjustments: z.string().max(6000000).optional().default('{}'),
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
  let manualRows;
  try {
    manualRows = JSON.parse(parsed.manual_rows);
  } catch {
    throw new Error('Baris manual harus berupa JSON valid');
  }
  manualRows = z.array(manualRowSchema).max(200).parse(manualRows);
  let depoOverrides;
  try {
    depoOverrides = JSON.parse(parsed.depo_overrides);
  } catch {
    throw new Error('Pilihan Depo/Cabang harus berupa JSON valid');
  }
  depoOverrides = z
    .array(
      z
        .object({
          row_number: z.number().int().positive(),
          depo_cabang: z.string().trim().max(150),
        })
        .strict()
    )
    .max(20001)
    .parse(depoOverrides);
  if (new Set(depoOverrides.map((row) => row.row_number)).size !== depoOverrides.length)
    throw new Error('Pilihan Depo/Cabang duplikat');
  let adjustments;
  try {
    adjustments = JSON.parse(parsed.row_adjustments);
  } catch {
    throw new Error('Perubahan baris harus berupa JSON valid');
  }
  adjustments = z
    .object({
      edits: z
        .array(
          z
            .object({
              row_number: z.number().int().positive(),
              values: manualRowSchema.partial(),
            })
            .strict()
        )
        .max(20000)
        .default([]),
      skipped_rows: z.array(z.number().int().positive()).max(20000).default([]),
      opening_row: z.number().int().positive().nullable().default(null),
    })
    .strict()
    .parse(adjustments);
  if (
    new Set(adjustments.skipped_rows).size !== adjustments.skipped_rows.length ||
    new Set(adjustments.edits.map((row) => row.row_number)).size !==
      adjustments.edits.length ||
    adjustments.skipped_rows.includes(adjustments.opening_row)
  )
    throw new Error('Pilihan perubahan baris tidak valid');
  return {
    ...parsed,
    column_mapping: result,
    manual_rows: manualRows,
    depo_overrides: depoOverrides,
    row_adjustments: adjustments,
  };
}

export const commitImportSchema = z
  .object({
    review_version: z.number().int().min(1),
    approved_masters: z
      .object({
        accounts: z.array(z.string().trim().min(1).max(40)).max(500).default([]),
        departments: z.array(z.string().trim().min(1).max(150)).max(500).default([]),
        pics: z.array(z.string().trim().min(1).max(310)).max(500).default([]),
        branches: z.array(z.string().trim().min(1).max(150)).max(500).default([]),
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
    row_decision_resets: z.array(z.string().uuid()).max(20000).default([]),
    bulk_row_decisions: z
      .array(
        z
          .object({
            match_status: z.enum([
              'new',
              'exact_duplicate',
              'ambiguous',
              'historical_match',
              'period_candidate',
              'amount_candidate',
            ]),
            decision: z.enum([
              'skip',
              'keep_database',
              'reject',
              'insert',
              'insert_as_new',
              'overwrite',
            ]),
          })
          .strict()
      )
      .max(6)
      .default([]),
    acknowledge_unverifiable: z.boolean().default(false),
    override_reason: z.string().trim().max(1000).optional(),
  })
  .strict();
