import assert from 'node:assert/strict';
import test from 'node:test';

import { getImportGuideStage } from '../src/features/imports/helper/importGuideStage.js';

test('import guide follows successful state instead of attempted actions', () => {
  assert.equal(getImportGuideStage({ workbook: null }), 'file');
  assert.equal(getImportGuideStage({ workbook: {} }), 'config');
  assert.equal(getImportGuideStage({ workbook: {}, serverDraft: null }), 'config');
  assert.equal(getImportGuideStage({ workbook: {}, serverDraft: {} }), 'draft');
  assert.equal(getImportGuideStage({ workbook: {}, serverDraft: {}, reviewOpen: true }), 'review');
  assert.equal(getImportGuideStage({ workbook: {}, serverDraft: {}, reviewOpen: true, importSaved: false }), 'review');
  assert.equal(getImportGuideStage({ workbook: {}, serverDraft: {}, importSaved: true }), 'saved');
});
