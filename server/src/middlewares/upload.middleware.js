import multer from 'multer';
import { MAX_FILE_SIZE } from '#constants/kop-import.constants';

export const uploadExcel = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
}).single('file');
