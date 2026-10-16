import { z } from 'zod';

import { ADMIN_ONLY, linkNeedsExpiry } from '../../shared/permissions.js';

export const shareIdSchema = z.string().uuid();
export const SHAREABLE = [
  'explorer.view',
  'explorer.export',
  'imports.create',
  'transactions.edit',
  'transactions.delete',
  'transactions.restore',
  'transactions.overwrite',
];

export const createShareSchema = z
  .object({
    recipient_label: z.string().trim().min(2).max(160),
    saved_view_id: shareIdSchema.nullable(),
    scope_type: z.enum(['all', 'report']),
    scope_report_id: shareIdSchema.nullable(),
    expires_at: z.string().datetime({ offset: true }).nullable(),
    permissions: z.array(z.enum(SHAREABLE)).min(1).max(SHAREABLE.length),
  })
  .strict()
  .superRefine((value, ctx) => {
    const codes = value.permissions;
    if (!codes.includes('explorer.view'))
      ctx.addIssue({
        code: 'custom',
        path: ['permissions'],
        message: 'Explorer View wajib tersedia',
      });
    if (new Set(codes).size !== codes.length)
      ctx.addIssue({
        code: 'custom',
        path: ['permissions'],
        message: 'Permission tidak boleh duplikat',
      });
    if (codes.some((code) => ADMIN_ONLY.has(code)))
      ctx.addIssue({
        code: 'custom',
        path: ['permissions'],
        message: 'Permission administrator tidak boleh dibagikan',
      });
    if ((value.scope_type === 'report') !== Boolean(value.scope_report_id))
      ctx.addIssue({
        code: 'custom',
        path: ['scope_report_id'],
        message: 'Pilih satu laporan untuk scope report',
      });
    if (codes.includes('transactions.overwrite') && !codes.includes('imports.create'))
      ctx.addIssue({
        code: 'custom',
        path: ['permissions'],
        message: 'Overwrite membutuhkan izin import',
      });
    if (linkNeedsExpiry(codes) && value.saved_view_id)
      ctx.addIssue({
        code: 'custom',
        path: ['saved_view_id'],
        message:
          'Izin import tidak dapat digabung dengan Saved View terikat; gunakan scope laporan',
      });
    if (linkNeedsExpiry(codes) && !value.expires_at)
      ctx.addIssue({
        code: 'custom',
        path: ['expires_at'],
        message: 'Link dengan izin menulis wajib punya tanggal kedaluwarsa',
      });
    if (value.expires_at && Date.parse(value.expires_at) <= Date.now())
      ctx.addIssue({
        code: 'custom',
        path: ['expires_at'],
        message: 'Masa berlaku harus di masa depan',
      });
  });

export const reasonSchema = z
  .object({ reason: z.string().trim().min(3).max(1000) })
  .strict();
