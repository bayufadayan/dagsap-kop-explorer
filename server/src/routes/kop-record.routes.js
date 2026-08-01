import express from 'express';
import { detail, list, reset } from '#controllers/kop-record.controller';

const router = express.Router();

router.get('/', list);
router.delete('/reset', reset);
router.get('/:id', detail);

export default router;
