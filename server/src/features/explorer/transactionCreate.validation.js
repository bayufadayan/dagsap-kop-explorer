import { z } from 'zod';

import { transactionsQuerySchema } from './explorer.validation.js';

const manualTransactionRowSchema = z
  .object({
    transaction_date: z.string().max(30),
    period: z.string().max(20),
    pic_name: z.string().max(150),
    department_name: z.string().max(150),
    account_code: z.string().max(40),
    account_name: z.string().max(180),
    description: z.string().max(10000),
    reference_no: z.string().max(120),
    debit: z.string().max(100),
    credit: z.string().max(100),
    reported_balance: z.string().max(100),
    depo_cabang: z.string().max(150).optional().default(''),
    asal_kop: z.string().max(150).optional().default(''),
    is_kasbon: z.boolean().optional().default(false),
    kasbon_amount: z.string().max(100).optional().default(''),
  })
  .strict();

const baseSchema = z
  .object({
    report_year: z.number().int().min(2000).max(2100),
    report_month: z.number().int().min(1).max(12),
    rows: z.array(manualTransactionRowSchema).min(1).max(200),
    insertion: z.object({
      above_id: z.string().uuid(), below_id: z.string().uuid(),
      above_version: z.number().int().positive(), below_version: z.number().int().positive(),
      view: transactionsQuerySchema,
    }).strict().optional(),
  })
  .strict();

export const validateTransactionsSchema = baseSchema;

export const createTransactionsSchema = baseSchema
  .extend({
    approved_masters: z
      .object({
        accounts: z.array(z.string().trim().min(1).max(40)).max(200),
        departments: z.array(z.string().trim().min(1).max(150)).max(200),
        pics: z.array(z.string().trim().min(1).max(400)).max(200),
        branches: z.array(z.string().trim().min(1).max(150)).max(200).default([]),
      })
      .strict(),
    decisions: z
      .array(
        z
          .object({
            row_number: z.number().int().min(1).max(200),
            decision: z.enum(['skip', 'insert', 'insert_as_new', 'overwrite']),
            expected_transaction_version: z.number().int().positive().optional(),
            reason: z.string().trim().max(1000).optional(),
          })
          .strict()
      )
      .min(1)
      .max(200),
  })
  .strict();
