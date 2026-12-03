import assert from 'node:assert/strict';
import test from 'node:test';

import { readSource } from './helpers/readSource.js';

test('Settings is gated and master editor uses expected_version', async () => {
  const home = await readSource(
    new URL('../../client/src/features/home/ExplorerHome.jsx', import.meta.url),
    'utf8'
  );
  const editor = await readSource(
    new URL(
      '../../client/src/features/masters/components/MasterEditorForm.jsx',
      import.meta.url
    ),
    'utf8'
  );
  const commandBar = await readSource(
    new URL('../../client/src/features/home/ExplorerCommandBar.jsx', import.meta.url)
  );
  assert.match(home, /<ExplorerCommandBar/);
  assert.match(commandBar, /permissions\.includes\("masters\.manage"\)/);
  assert.match(commandBar, /permission\.startsWith\("masters\.reset\."\)/);
  assert.match(commandBar, /href="\/master-data"/);
  assert.match(home, /MasterSettingsPanel/);
  assert.match(editor, /expected_version = initial\.version/);
  assert.match(editor, /deactivateRequiresReason/);
});
