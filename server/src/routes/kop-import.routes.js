import express from 'express';
import {
  cancel,
  commit,
  getSession,
  preview,
  removeRow,
  resolveRow,
  revalidate,
  updateRow,
  updateStructure,
  upload,
  validateData,
} from '#controllers/kop-import.controller';
import { uploadExcel } from '#middlewares/upload.middleware';

const router = express.Router();

router.post('/upload', uploadExcel, upload);
router.get('/:sessionId', getSession);
router.patch('/:sessionId/structure', updateStructure);
router.get('/:sessionId/preview', preview);
router.post('/:sessionId/validate-data', validateData);
router.patch('/:sessionId/rows/:rowId', updateRow);
router.delete('/:sessionId/rows/:rowId', removeRow);
router.post('/:sessionId/revalidate', revalidate);
router.patch('/:sessionId/rows/:rowId/resolution', resolveRow);
router.post('/:sessionId/commit', commit);
router.delete('/:sessionId', cancel);

export default router;
