import path from 'node:path';
import XLSX from 'xlsx';
import { AppError } from '#errors/app.error';
import { MAX_FILE_SIZE } from '#constants/kop-import.constants';

const FILE_TYPES = {
  '.xlsx': {
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    magic: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  },
  '.xls': {
    mime: 'application/vnd.ms-excel',
    magic: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  },
};

const GENERIC_MIME_TYPES = new Set([
  'application/octet-stream',
  'application/zip',
  'application/x-ole-storage',
]);

export const validateExcelFile = (file) => {
  if (!file) throw new AppError('File Excel wajib diunggah pada field file.', 400);
  if (file.size > MAX_FILE_SIZE) throw new AppError('File terlalu besar. Maksimal 5 MB.', 400);

  const extension = path.extname(file.originalname).toLowerCase();
  const expectedType = FILE_TYPES[extension];
  if (!expectedType) {
    throw new AppError('Format file tidak didukung. Gunakan .xlsx atau .xls.', 400);
  }

  const mimeIsAllowed =
    file.mimetype === expectedType.mime || GENERIC_MIME_TYPES.has(file.mimetype);
  if (!mimeIsAllowed) throw new AppError('Jenis file tidak dikenali sebagai file Excel.', 400);

  if (
    !Buffer.isBuffer(file.buffer) ||
    !file.buffer.subarray(0, expectedType.magic.length).equals(expectedType.magic)
  ) {
    throw new AppError('File tidak sesuai dengan format Excel atau mungkin rusak.', 400);
  }

  let workbook;
  try {
    workbook = XLSX.read(file.buffer, { type: 'buffer', cellDates: true, dense: false });
  } catch {
    throw new AppError(
      'File Excel tidak dapat dibaca. File mungkin rusak, dilindungi kata sandi, atau menggunakan format yang tidak didukung.',
      400
    );
  }

  if (!workbook || !Array.isArray(workbook.SheetNames)) {
    throw new AppError('File tidak sesuai dengan format Excel atau mungkin rusak.', 400);
  }
  if (workbook.SheetNames.length === 0) {
    throw new AppError('Workbook Excel tidak memiliki sheet.', 400);
  }

  return { workbook, extension };
};
