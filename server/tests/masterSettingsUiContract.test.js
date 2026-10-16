import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('Settings is gated and master editor uses expected_version', async () => {
  const home = await readFile(
    new URL('../../client/src/features/home/ExplorerHome.jsx', import.meta.url),
    'utf8'
  );
  const editor = await readFile(
    new URL(
      '../../client/src/features/masters/components/MasterEditorForm.jsx',
      import.meta.url
    ),
    'utf8'
  );
  assert.match(home, /user\?\.permissions\?\.includes\("masters\.manage"\)/);
  assert.match(home, /MasterSettingsPanel/);
  assert.match(editor, /expected_version = initial\.version/);
  assert.match(editor, /deactivateRequiresReason/);
});
