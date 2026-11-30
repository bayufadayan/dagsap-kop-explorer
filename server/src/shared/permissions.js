export const PERMISSIONS = [
  ['explorer.view', 'Lihat Explorer', true],
  ['explorer.sandbox', 'Preview Excel Sementara', true],
  ['explorer.export', 'Export Data', true],
  ['imports.create', 'Import Excel', true],
  ['imports.history.view', 'Lihat Riwayat Import', true],
  ['imports.rollback', 'Batalkan Import', false],
  ['imports.validation.override', 'Override Validasi Import', false],
  ['transactions.create', 'Buat Transaksi', true],
  ['transactions.edit', 'Edit Transaksi', true],
  ['transactions.overwrite', 'Overwrite Transaksi', true],
  ['transactions.delete', 'Hapus Transaksi', true],
  ['transactions.restore', 'Restore Transaksi', true],
  ['transactions.reset.period', 'Reset Transaksi per Bulan', false],
  ['transactions.reset.origin', 'Reset Transaksi per Asal KOP', false],
  ['transactions.reset.all', 'Reset Seluruh Transaksi', false],
  ['masters.manage', 'Kelola Master', true],
  ['audit.view', 'Lihat Audit', true],
  ['views.manage', 'Kelola Saved View', false],
  ['shares.manage', 'Kelola Share Link', false],
  ['users.permissions.manage', 'Kelola Permission Akun', false],
];
export const ADMIN_ONLY = new Set(
  PERMISSIONS.filter((item) => !item[2]).map((item) => item[0])
);
export const READ_ONLY = new Set([
  'explorer.view',
  'explorer.sandbox',
  'explorer.export',
  'imports.history.view',
  'audit.view',
]);
export function linkNeedsExpiry(codes) {
  return codes.some((code) => !READ_ONLY.has(code));
}
