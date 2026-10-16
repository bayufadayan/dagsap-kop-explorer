import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
const load = (path) => readFile(new URL(`../src/${path}`, import.meta.url), "utf8");

test("Share link UI keeps token only in local state and warns about incognito", async () => {
  const code = await load("features/shares/components/ShareLinksPanel.jsx");
  assert.match(code, /useState\(""\).*issuedLink|\[issuedLink, setIssuedLink\] = useState\(""\)/);
  assert.match(code, /#token=/);
  assert.match(code, /Incognito/);
  assert.doesNotMatch(code, /localStorage|sessionStorage/);
});

test("Import permission is explicit and requires expiry", async () => {
  const code = await load("features/shares/components/ShareLinksPanel.jsx");
  assert.match(code, /"imports\.create"/);
  assert.match(code, /hasWrite && !expiry/);
  assert.match(code, /setSavedViewId\(""\)/);
});

test("Explorer exposes sharing to authorized manager only and view filter comes from context", async () => {
  const code = await load("features/home/ExplorerHome.jsx");
  assert.match(code, /user\?\.permissions\?\.includes\("shares\.manage"\)/);
  assert.match(code, /getShareContext/);
  assert.match(code, /applySavedView\(shared\.view_config, shared\.name\)/);
});
