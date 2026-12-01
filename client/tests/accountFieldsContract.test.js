import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('account form sends and displays all three optional details', async () => {
  const form = await readFile(new URL('../src/features/masters/components/MasterEditorForm.jsx', import.meta.url), 'utf8');
  const table = await readFile(new URL('../src/features/masters/components/MasterSettingsPanel.jsx', import.meta.url), 'utf8');
  const history = await readFile(new URL('../src/features/masters/components/MasterHistory.jsx', import.meta.url), 'utf8');
  for (const field of ['type', 'dr_cr', 'notes']) {
    assert.match(form, new RegExp(`payload\\.${field}\\s*=`));
    assert.match(table, new RegExp(`row\\.${field}`));
    assert.match(history, new RegExp(`\\.${field}`));
  }
});
