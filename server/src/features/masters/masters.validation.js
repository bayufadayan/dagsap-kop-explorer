import { z } from 'zod';

const name = z.string().trim().min(1).max(150);
const reason = z.string().trim().max(1000).optional();
const accountDetails = {
  type: z.string().trim().max(100).nullable().optional(),
  dr_cr: z.string().trim().max(20).nullable().optional(),
  notes: z.string().trim().refine((value) => Buffer.byteLength(value, 'utf8') <= 65535, 'Catatan terlalu panjang').nullable().optional(),
};
const finaDetails = {
  fina_department_code: z.string().trim().max(150).nullable().optional(),
  fina_parent_department_code: z.string().trim().max(150).nullable().optional(),
  parent_department_name: z.string().trim().max(150).nullable().optional(),
};
const code = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(
    // eslint-disable-next-line no-useless-escape
    /^[\p{L}\p{N}][\p{L}\p{N}.\/_-]*$/u,
    'Kode akun hanya boleh berisi huruf, angka, titik, garis, slash, atau underscore'
  );

export const masterTypeSchema = z.enum([
  'departments',
  'accounts',
  'pic-mappings',
  'depo-cabang',
  'kop-origins',
]);
export const masterIdSchema = z.string().uuid();
export const masterQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional().default(''),
    include_inactive: z.enum(['true', 'false']).optional().default('false'),
    department_id: z.string().uuid().optional(),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();

const schemas = {
  'kop-origins': {
    create: z.object({ name }).strict(),
    update: z
      .object({
        expected_version: z.number().int().positive(),
        name: name.optional(),
        is_active: z.boolean().optional(),
        reason,
      })
      .strict(),
  },
  'depo-cabang': {
    create: z.object({ name, aliases: z.array(name).max(50).default([]), ...finaDetails }).strict(),
    update: z
      .object({
        expected_version: z.number().int().positive(),
        name: name.optional(),
        aliases: z.array(name).max(50).optional(),
        ...finaDetails,
        is_active: z.boolean().optional(),
        reason,
      })
      .strict(),
  },
  departments: {
    create: z.object({ name }).strict(),
    update: z
      .object({
        expected_version: z.number().int().positive(),
        name: name.optional(),
        is_active: z.boolean().optional(),
        reason,
      })
      .strict(),
  },
  accounts: {
    create: z.object({ code, name: z.string().trim().min(1).max(180), ...accountDetails }).strict(),
    update: z
      .object({
        expected_version: z.number().int().positive(),
        code: code.optional(),
        name: z.string().trim().min(1).max(180).optional(),
        ...accountDetails,
        is_active: z.boolean().optional(),
        reason,
      })
      .strict(),
  },
  'pic-mappings': {
    create: z.object({ name, department_id: z.string().uuid() }).strict(),
    update: z
      .object({
        expected_version: z.number().int().positive(),
        name: name.optional(),
        department_id: z.string().uuid().optional(),
        is_active: z.boolean().optional(),
        reason,
      })
      .strict(),
  },
};

export function validateMasterBody(type, action, body) {
  return schemas[type][action].parse(body);
}
