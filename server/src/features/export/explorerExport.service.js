import { randomUUID } from 'node:crypto';

import ExcelJS from 'exceljs';

import { db } from '../../config/database.js';
import { getTransactions } from '../explorer/explorer.service.js';
import { collectExportRows, exportTransactionRow, safeExcelText } from './exportFormat.js';

const headers = [
  'Tanggal',
  'PIC',
  'Divisi',
  'No Akun',
  'Nama Akun',
  'Keterangan',
  'Reference No.',
  'Debet',
  'Kredit',
  'Saldo',
  'Periode',
  'Departemen',
  'Asal KOP',
  'Transaction ID',
  'Version',
  'Record Type',
  'Report Year',
  'Report Month',
  'Report ID',
];

export async function exportExplorerWorkbook(actor, filters, requestId) {
  const records = await collectExportRows(actor, filters, getTransactions);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Kas Operasional DEE';
  workbook.subject = 'Export Data Explorer (data live)';
  workbook.created = new Date();
  const info = workbook.addWorksheet('Info');
  const sheet = workbook.addWorksheet('Transaksi');
  sheet.properties.defaultRowHeight = 19;
  sheet.columns = [
    { width: 14 },
    { width: 22 },
    { width: 22 },
    { width: 19 },
    { width: 29 },
    { width: 48 },
    { width: 25 },
    { width: 19 },
    { width: 19 },
    { width: 19 },
    { width: 12 },
    { width: 24 },
    { width: 24 },
    { width: 38 },
    { width: 12 },
    { width: 19 },
    { width: 15 },
    { width: 16 },
    { width: 38 },
  ];
  sheet.mergeCells(1, 1, 1, headers.length);
  sheet.getCell('A1').value = 'KAS OPERASIONAL DEE — EXPORT TRANSAKSI';
  sheet.getCell('A1').font = {
    name: 'Calibri',
    size: 15,
    bold: true,
    color: { argb: 'FFFFFFFF' },
  };
  sheet.getCell('A1').fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF155B47' },
  };
  sheet.getRow(1).height = 32;
  sheet.mergeCells(2, 1, 2, headers.length);
  sheet.getCell('A2').value =
    `Hasil filter Explorer | ${records.length} record | ${new Date().toISOString().slice(0, 10)}`;
  sheet.getCell('A2').font = { color: { argb: 'FF64796F' }, italic: true };
  sheet.getRow(4).values = headers;
  sheet.getRow(4).height = 27;
  sheet.getRow(4).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(4).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF246B53' },
  };
  sheet.views = [{ state: 'frozen', ySplit: 4 }];
  for (const record of records) {
    const row = sheet.addRow(exportTransactionRow(record));
    for (const column of [8, 9, 10]) {
      row.getCell(column).numFmt =
        typeof row.getCell(column).value === 'number' ? '#,##0.00;[Red](#,##0.00)' : '@';
    }
    for (const column of [4, 7, 11, 12, 13, 14, 16, 19]) row.getCell(column).numFmt = '@';
    if (record.record_type === 'opening_balance') {
      row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEAF5ED' } };
    }
  }
  sheet.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: Math.max(4, sheet.lastRow.number), column: headers.length },
  };

  info.getColumn(1).width = 30;
  info.getColumn(2).width = 76;
  info.addRows([
    ['Kas Operasional DEE', 'Export Data Explorer'],
    ['Waktu export (UTC)', new Date().toISOString()],
    ['Penerima/aktor', safeExcelText(actor.actorLabel)],
    ['Jumlah record', records.length],
    [
      'Cakupan',
      actor.scopeType === 'report'
        ? 'Satu laporan (dibatasi server)'
        : 'Sesuai izin dan filter server',
    ],
    ['Filter', JSON.stringify(filters)],
    ['Format', 'Excel .xlsx — current DB state, bukan snapshot audit'],
    ['Nominal', 'Nilai terlalu besar disimpan sebagai teks untuk menjaga presisi'],
    [
      'Saldo',
      'Kolom Saldo adalah reported_balance dari sumber/Excel, bukan kalkulasi ulang',
    ],
    [
      'ID & Version',
      'ID stabil disertakan sebagai referensi; import ulang pada versi ini BELUM membaca ID dari hasil export',
    ],
    [
      'Catatan',
      'Jangan anggap hasil export sebagai pengganti backup database atau audit revisi',
    ],
  ]);
  info.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF155B47' } };
  info.getColumn(2).alignment = { wrapText: true, vertical: 'top' };
  info.getRow(10).height = 32;
  info.getRow(11).height = 32;

  const buffer = await workbook.xlsx.writeBuffer();
  await db.access_audit_logs.create({
    id: randomUUID(),
    event_type: 'explorer.export',
    share_link_id: actor.accessType === 'share' ? actor.shareLinkId : null,
    performed_by_user_id: actor.accessType === 'user' ? actor.userId : null,
    access_session_id: actor.accessSessionId,
    actor_label_snapshot: actor.actorLabel,
    after_data: { rows: records.length, filters, format: 'xlsx' },
    request_id: requestId,
    created_at: new Date(),
  });
  return Buffer.from(buffer);
}
