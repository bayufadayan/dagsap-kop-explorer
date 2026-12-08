import { z } from 'zod';

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Tanggal tidak valid');

// The string is never converted through Number: financial values stay exact.
const money = z
  .string()
  .trim()
  .regex(
    /^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/,
    'Nominal harus angka positif, maksimal 2 desimal'
  )
  .transform((value) => {
    const [whole, fraction = ''] = value.split('.');
    return `${whole}.${fraction.padEnd(2, '0')}`;
  });

const editableFieldsSchema = z
  .object({
    transaction_date: date,
    period: z.string().trim().min(1).max(20),
    pic_name: z.string().trim().max(150).nullable(),
    department_id: z.string().uuid(),
    account_id: z.string().uuid(),
    description: z.string().trim().min(1).max(10000),
    reference_no: z.string().trim().max(120).nullable(),
    depo_cabang: z.string().trim().max(150).nullable(),
    asal_kop: z.string().trim().max(150).nullable(),
    debit: money,
    credit: money,
  })
  .strict();

export const editTransactionSchema = z
  .object({
    expected_version: z.number().int().positive(),
    changes: editableFieldsSchema
      .partial()
      .refine(
        (changes) => Object.keys(changes).length > 0,
        'Minimal satu perubahan wajib disertakan'
      ),
    reason: z.string().trim().regex(/(?:\S\s*){5}/u, 'Alasan perubahan minimal 5 karakter selain spasi').max(1000),
  })
  .strict();

export const transactionHistoryQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();
