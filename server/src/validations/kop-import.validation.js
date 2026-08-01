import { z } from 'zod';
import {
  CANONICAL_FIELDS,
  RESOLUTION_ACTIONS,
} from '#constants/kop-import.constants';

const columnMappingSchema = z
  .record(z.string(), z.number().int().nonnegative())
  .superRefine((value, context) => {
    for (const field of CANONICAL_FIELDS) {
      if (!Number.isInteger(value[field])) {
        context.addIssue({
          code: 'custom',
          path: [field],
          message: `${field} wajib memiliki index kolom`,
        });
      }
    }
  });

export const structureSchema = z
  .strictObject({
    sheetName: z.string().trim().min(1).optional(),
    headerRowNumber: z.number().int().positive().optional(),
    columnMapping: columnMappingSchema.optional(),
    endRowNumber: z.number().int().positive().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Minimal satu properti harus dikirim',
  });

const editableValue = z.union([z.string(), z.number(), z.null()]);
export const updateRowSchema = z
  .object(
    Object.fromEntries(
      CANONICAL_FIELDS.map((field) => [field, editableValue.optional()])
    )
  )
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Minimal satu field KOP harus dikirim',
  });

export const resolutionSchema = z.strictObject({
  action: z.enum(RESOLUTION_ACTIONS),
  targetId: z.uuid().nullable().optional(),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export const resetKopDataSchema = z.object({
  confirm: z.literal('true', {
    error: 'Query parameter confirm=true wajib diberikan',
  }),
});
