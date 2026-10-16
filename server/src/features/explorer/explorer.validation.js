import { z } from "zod";

const uuid = z.string().uuid();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus YYYY-MM-DD").refine((value) => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Tanggal tidak valid");

export const reportIdSchema = uuid;
export const reportQuerySchema = z.object({
  year: z.coerce.number().int().min(1900).max(2200).optional(),
  month: z.coerce.number().int().min(1).max(12).optional()
}).strict();

const baseFiltersSchema = reportQuerySchema.extend({
  report_id: uuid.optional(),
  period: z.string().trim().min(1).max(20).optional(),
  department_id: uuid.optional(),
  account_id: uuid.optional(),
  record_type: z.enum(["transaction", "opening_balance"]).optional(),
  q: z.string().trim().max(150).optional(),
  date_from: date.optional(),
  date_to: date.optional()
}).strict();

const datesInOrder = (value) => !value.date_from || !value.date_to || value.date_from <= value.date_to;
export const explorerFiltersSchema = baseFiltersSchema.refine(datesInOrder, {
  message: "Tanggal awal tidak boleh melampaui tanggal akhir", path: ["date_to"]
});

export const chartQuerySchema = baseFiltersSchema.extend({
  dimension: z.enum(["month", "period", "department", "account"]).default("month")
}).refine(datesInOrder, { message: "Tanggal awal tidak boleh melampaui tanggal akhir", path: ["date_to"] });

const pivotDimensions = ["month", "period", "department", "account"];
export const pivotQuerySchema = baseFiltersSchema.extend({
  row_dimension: z.enum(pivotDimensions).default("department"),
  column_dimension: z.enum(["none", ...pivotDimensions]).default("period")
}).refine(datesInOrder, { message: "Tanggal awal tidak boleh melampaui tanggal akhir", path: ["date_to"] })
  .refine((value) => value.column_dimension === "none" || value.row_dimension !== value.column_dimension, {
    message: "Kelompok baris dan kolom harus berbeda", path: ["column_dimension"]
  });

export const transactionsQuerySchema = baseFiltersSchema.extend({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort_by: z.enum(["transaction_date", "period", "pic_name", "description", "reference_no", "debit", "credit", "created_at"]).default("transaction_date"),
  sort_order: z.enum(["asc", "desc"]).default("desc")
}).refine(datesInOrder, { message: "Tanggal awal tidak boleh melampaui tanggal akhir", path: ["date_to"] });

// Same whitelist of filters/sorting as the transactions list, but no page/limit:
// an export always covers every matching row (up to the server cap).
export const exportQuerySchema = baseFiltersSchema.extend({
  sort_by: z.enum(["transaction_date", "period", "pic_name", "description", "reference_no", "debit", "credit", "created_at"]).default("transaction_date"),
  sort_order: z.enum(["asc", "desc"]).default("desc")
}).refine(datesInOrder, { message: "Tanggal awal tidak boleh melampaui tanggal akhir", path: ["date_to"] });

export const optionsQuerySchema = reportQuerySchema;
