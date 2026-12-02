import { z } from 'zod';

const uuid = z.string().uuid();
const jsonList = (item) => z.string().max(20000).transform((value, ctx) => {
  try { return z.array(item).min(1).max(100).parse(JSON.parse(value)); }
  catch { ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Pilihan filter tidak valid' }); return z.NEVER; }
});
const columnFilter = (max) =>
  z.union([
    z.string().max(max),
    z
      .object({
        operator: z.enum(['contains', 'notContains', 'equals', 'startsWith', 'endsWith']),
        value: z.string().max(max),
      })
      .strict(),
  ]);
export const columnFiltersSchema = z
  .object({
    transaction_date: columnFilter(50).optional(),
    period: columnFilter(50).optional(),
    pic_name: columnFilter(150).optional(),
    department: columnFilter(150).optional(),
    account: columnFilter(150).optional(),
    account_name: columnFilter(180).optional(),
    description: columnFilter(150).optional(),
    reference_no: columnFilter(150).optional(),
    debit: columnFilter(50).optional(),
    credit: columnFilter(50).optional(),
    reported_balance: columnFilter(50).optional(),
    depo_cabang: columnFilter(150).optional(),
    asal_kop: columnFilter(150).optional(),
  })
  .strict();
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal harus YYYY-MM-DD')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Tanggal tidak valid');

export const reportIdSchema = uuid;
export const reportQuerySchema = z
  .object({
    year: z.coerce.number().int().min(1900).max(2200).optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
  })
  .strict();

const baseFiltersSchema = reportQuerySchema
  .extend({
    months: z.string().regex(/^(?:[1-9]|1[0-2])(?:,(?:[1-9]|1[0-2]))*$/)
      .max(35)
      .transform((value) => [...new Set(value.split(',').map(Number))].sort((a, b) => a - b))
      .optional(),
    report_id: uuid.optional(),
    period: z.string().trim().min(1).max(20).optional(),
    department_id: uuid.optional(),
    account_id: uuid.optional(),
    asal_kop: z.string().trim().min(1).max(150).optional(),
    depo_cabang: z.string().trim().min(1).max(150).optional(),
    record_type: z.enum(['transaction', 'opening_balance']).optional(),
    department_ids: jsonList(uuid).optional(),
    account_ids: jsonList(uuid).optional(),
    asal_kops: jsonList(z.string().trim().min(1).max(150)).optional(),
    depo_cabangs: jsonList(z.string().trim().min(1).max(150)).optional(),
    record_types: jsonList(z.enum(['transaction', 'opening_balance'])).optional(),
    q: z.string().trim().max(150).optional(),
    column_filters: z
      .string()
      .max(4000)
      .transform((value, ctx) => {
        try {
          return columnFiltersSchema.parse(JSON.parse(value));
        } catch {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Filter kolom tidak valid',
          });
          return z.NEVER;
        }
      })
      .optional(),
    date_from: date.optional(),
    date_to: date.optional(),
  })
  .strict();

const datesInOrder = (value) =>
  !value.date_from || !value.date_to || value.date_from <= value.date_to;
const compatibleMonths = (value) => !(value.month && value.months);
export const explorerFiltersSchema = baseFiltersSchema.refine(datesInOrder, {
  message: 'Tanggal awal tidak boleh melampaui tanggal akhir',
  path: ['date_to'],
}).refine(compatibleMonths, { message: 'Gunakan satu format filter bulan', path: ['months'] });

export const chartQuerySchema = baseFiltersSchema
  .extend({
    dimension: z.enum(['month', 'period', 'department', 'account']).default('month'),
  })
  .refine(datesInOrder, {
    message: 'Tanggal awal tidak boleh melampaui tanggal akhir',
    path: ['date_to'],
  }).refine(compatibleMonths, { message: 'Gunakan satu format filter bulan', path: ['months'] });

const pivotDimensions = ['date', 'month', 'period', 'department', 'account'];
export const pivotQuerySchema = baseFiltersSchema
  .extend({
    row_dimension: z.enum(pivotDimensions).default('department'),
    column_dimension: z.enum(['none', ...pivotDimensions]).default('period'),
  })
  .refine(datesInOrder, {
    message: 'Tanggal awal tidak boleh melampaui tanggal akhir',
    path: ['date_to'],
  }).refine(compatibleMonths, { message: 'Gunakan satu format filter bulan', path: ['months'] })
  .refine(
    (value) =>
      value.column_dimension === 'none' || value.row_dimension !== value.column_dimension,
    {
      message: 'Kelompok baris dan kolom harus berbeda',
      path: ['column_dimension'],
    }
  );

export const pivotDetailsQuerySchema = baseFiltersSchema
  .extend({
    row_dimension: z.enum(pivotDimensions),
    row_key: z.string().max(150),
    column_dimension: z.enum(['none', ...pivotDimensions]),
    column_key: z.string().max(150).default(''),
    page: z.coerce.number().int().min(1).max(100000).default(1),
  })
  .refine(datesInOrder, {
    message: 'Tanggal awal tidak boleh melampaui tanggal akhir',
    path: ['date_to'],
  }).refine(compatibleMonths, { message: 'Gunakan satu format filter bulan', path: ['months'] })
  .refine(
    (value) =>
      value.column_dimension === 'none' || value.row_dimension !== value.column_dimension,
    {
      message: 'Kelompok baris dan kolom harus berbeda',
      path: ['column_dimension'],
    }
  )
  .refine((value) => value.column_dimension !== 'none' || value.column_key === '', {
    message: 'Kunci kolom harus kosong jika tanpa kelompok kolom',
    path: ['column_key'],
  });

export const transactionsQuerySchema = baseFiltersSchema
  .extend({
    page: z.coerce.number().int().min(1).max(1000000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sort_by: z
      .enum([
        'transaction_date',
        'period',
        'pic_name',
        'description',
        'reference_no',
        'debit',
        'credit',
        'created_at',
      ])
      .default('transaction_date'),
    sort_order: z.enum(['asc', 'desc']).default('asc'),
  })
  .refine(datesInOrder, {
    message: 'Tanggal awal tidak boleh melampaui tanggal akhir',
    path: ['date_to'],
  }).refine(compatibleMonths, { message: 'Gunakan satu format filter bulan', path: ['months'] });

// Same whitelist of filters/sorting as the transactions list, but no page/limit:
// an export always covers every matching row (up to the server cap).
export const exportQuerySchema = baseFiltersSchema
  .extend({
    sort_by: z
      .enum([
        'transaction_date',
        'period',
        'pic_name',
        'description',
        'reference_no',
        'debit',
        'credit',
        'created_at',
      ])
      .default('transaction_date'),
    sort_order: z.enum(['asc', 'desc']).default('desc'),
  })
  .refine(datesInOrder, {
    message: 'Tanggal awal tidak boleh melampaui tanggal akhir',
    path: ['date_to'],
  }).refine(compatibleMonths, { message: 'Gunakan satu format filter bulan', path: ['months'] });

export const optionsQuerySchema = reportQuerySchema;
