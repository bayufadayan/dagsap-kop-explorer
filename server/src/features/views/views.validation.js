import { z } from 'zod';

import { columnFiltersSchema } from '../explorer/explorer.validation.js';

export const savedViewIdSchema = z.string().uuid();

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Tanggal tidak valid');

const filtersSchema = z
  .object({
    year: z.union([z.literal(''), z.string().regex(/^\d{4}$/)]),
    month: z.union([z.literal(''), z.string().regex(/^(?:[1-9]|1[0-2])$/)]),
    months: z.array(z.number().int().min(1).max(12)).max(12).refine((items) => new Set(items).size === items.length).optional(),
    period: z.string().max(20),
    department_id: z.union([z.literal(''), savedViewIdSchema]),
    account_id: z.union([z.literal(''), savedViewIdSchema]),
    asal_kop: z.string().max(150).optional(),
    depo_cabang: z.string().max(150).optional(),
    date_from: z.union([z.literal(''), date]),
    date_to: z.union([z.literal(''), date]),
    record_type: z.enum(['', 'transaction', 'opening_balance']),
    department_ids: z.array(savedViewIdSchema).max(100).optional(),
    account_ids: z.array(savedViewIdSchema).max(100).optional(),
    asal_kops: z.array(z.string().trim().min(1).max(150)).max(100).optional(),
    depo_cabangs: z.array(z.string().trim().min(1).max(150)).max(100).optional(),
    record_types: z.array(z.enum(['transaction', 'opening_balance'])).max(100).optional(),
    q: z.string().max(150),
    column_filters: columnFiltersSchema.optional(),
  })
  .strict()
  .refine(
    (value) => !value.date_from || !value.date_to || value.date_from <= value.date_to,
    {
      message: 'Tanggal awal tidak boleh melampaui tanggal akhir',
      path: ['date_to'],
    }
  ).refine((value) => !(value.month && value.months?.length), {
    message: 'Pilih satu format filter bulan',
    path: ['months'],
  });

export const VIEW_COLUMNS = [
  'transaction_date',
  'period',
  'pic_name',
  'department',
  'account',
  'account_name',
  'description',
  'reference_no',
  'debit',
  'credit',
  'running_balance',
  'reported_balance',
  'depo_cabang',
  'asal_kop',
];

export const savedViewConfigSchema = z
  .object({
    filters: filtersSchema,
    sort_by: z.enum([
      'transaction_date',
      'period',
      'pic_name',
      'description',
      'reference_no',
      'debit',
      'credit',
      'created_at',
    ]),
    sort_order: z.enum(['asc', 'desc']),
    columns: z
      .array(z.enum(VIEW_COLUMNS))
      .min(1)
      .max(VIEW_COLUMNS.length)
      .refine(
        (items) => new Set(items).size === items.length,
        'Kolom tidak boleh duplikat'
      ),
    mode: z.enum(['table', 'chart', 'pivot']),
    chart_dimension: z.enum(['month', 'period', 'department', 'account']).optional(),
    chart_metric: z
      .enum(['compare', 'total_debit', 'total_credit', 'net_movement'])
      .optional(),
    pivot_row_dimension: z
      .enum(['date', 'month', 'period', 'department', 'account'])
      .optional(),
    pivot_column_dimension: z
      .enum(['none', 'date', 'month', 'period', 'department', 'account'])
      .optional(),
    pivot_metric: z
      .enum(['total_debit', 'total_credit', 'net_movement', 'count'])
      .optional(),
    show_advanced: z.boolean(),
  })
  .strict()
  .refine(
    (value) =>
      !value.pivot_column_dimension ||
      value.pivot_column_dimension === 'none' ||
      (value.pivot_row_dimension || 'date') !== value.pivot_column_dimension,
    {
      message: 'Kelompok baris dan kolom Pivot harus berbeda',
      path: ['pivot_column_dimension'],
    }
  );

const detailsSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    description: z.string().trim().max(1000).nullable(),
    view_config: savedViewConfigSchema,
  })
  .strict();

export const createSavedViewSchema = detailsSchema;
export const updateSavedViewSchema = detailsSchema
  .partial()
  .extend({
    expected_version: z.number().int().min(1),
  })
  .strict()
  .refine(
    (input) =>
      input.name !== undefined ||
      input.description !== undefined ||
      input.view_config !== undefined,
    {
      message: 'Tidak ada perubahan yang dikirim',
    }
  );
export const deleteSavedViewSchema = z
  .object({ expected_version: z.number().int().min(1) })
  .strict();
