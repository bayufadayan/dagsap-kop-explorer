import assert from 'node:assert/strict';
import test from 'node:test';

import { formatSource } from './helpers/readSource.js';

test('source contracts ignore quote style and multiline argument formatting', async () => {
  const compact = "routes.get('/transactions', authorize('explorer.view'));";
  const multiline = 'routes.get(\n  "/transactions",\n  authorize("explorer.view"),\n);';
  assert.equal(await formatSource(compact), await formatSource(multiline));
});

test('source contracts retain permission differences and text whitespace', async () => {
  const source = await formatSource("authorize('explorer.view'); const label = 'a  b';");
  assert.match(source, /authorize\("explorer\.view"\)/);
  assert.doesNotMatch(source, /authorize\("transactions\.edit"\)/);
  assert.match(source, /"a {2}b"/);
});
