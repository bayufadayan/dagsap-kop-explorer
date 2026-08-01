import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import app from '../app.js';
import db from '#database/models/index';

const fixturePath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'fixtures',
  'kop-valid.xlsx'
);

const expectSuccess = (response, label, expectedStatus = 200) => {
  if (response.status !== expectedStatus || response.body.success !== true) {
    throw new Error(`${label} gagal (${response.status}): ${JSON.stringify(response.body)}`);
  }
  return response.body.data;
};

try {
  const uploadResponse = await request(app)
    .post('/api/kop-imports/upload')
    .attach('file', fixturePath);
  const uploaded = expectSuccess(uploadResponse, 'Upload', 201);
  const sessionId = uploaded.sessionId;
  if (uploaded.status !== 'structure_validated') {
    throw new Error(`Fixture valid seharusnya structure_validated, diterima ${uploaded.status}`);
  }

  const validateResponse = await request(app).post(`/api/kop-imports/${sessionId}/validate-data`);
  const validated = expectSuccess(validateResponse, 'Validate data');
  if (!['needs_resolution', 'ready_to_commit'].includes(validated.status)) {
    throw new Error(`Status sesudah validasi tidak sesuai: ${validated.status}`);
  }

  const previewResponse = await request(app).get(`/api/kop-imports/${sessionId}/preview?limit=100`);
  let preview = expectSuccess(previewResponse, 'Preview');
  for (const row of preview.rows) {
    let payload;
    if (row.classification === 'duplicate') payload = { action: 'ignore' };
    if (row.classification === 'revision_candidate') payload = { action: 'apply_revision' };
    if (row.classification === 'ambiguous_candidate') {
      payload = { action: 'make_revision', targetId: row.matchedRecordIds[0] };
    }
    if (!payload) continue;
    const resolutionResponse = await request(app)
      .patch(`/api/kop-imports/${sessionId}/rows/${row.id}/resolution`)
      .send(payload);
    expectSuccess(resolutionResponse, `Resolution row ${row.excelRowNumber}`);
  }

  const commitResponse = await request(app).post(`/api/kop-imports/${sessionId}/commit`);
  const committed = expectSuccess(commitResponse, 'Commit');
  if (!['committed', 'committed_with_skips'].includes(committed.status)) {
    throw new Error(`Status commit tidak sesuai: ${committed.status}`);
  }

  const secondCommitResponse = await request(app).post(`/api/kop-imports/${sessionId}/commit`);
  const secondCommit = expectSuccess(secondCommitResponse, 'Commit idempotent');
  if (!secondCommit.idempotent) throw new Error('Commit kedua tidak ditandai idempotent');

  const recordsResponse = await request(app).get('/api/kop-records?limit=100');
  const records = expectSuccess(recordsResponse, 'List record');
  if (records.pagination.total < 4) throw new Error('Record final tidak ditemukan');

  preview = expectSuccess(
    await request(app).get(`/api/kop-imports/${sessionId}/preview?limit=100`),
    'Preview akhir'
  );
  console.log(
    JSON.stringify(
      {
        success: true,
        sessionId,
        status: committed.status,
        classifications: preview.rows.map((row) => row.classification),
        summary: committed.summary,
        secondCommitIdempotent: secondCommit.idempotent,
        finalRecordCount: records.pagination.total,
      },
      null,
      2
    )
  );
} finally {
  await db.sequelize.close();
}
