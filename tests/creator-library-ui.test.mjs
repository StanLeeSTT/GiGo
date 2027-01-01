import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, script, worker] = await Promise.all([
  readFile(new URL("../public/products.html", import.meta.url), "utf8"),
  readFile(new URL("../public/products.js", import.meta.url), "utf8"),
  readFile(new URL("../src/index.ts", import.meta.url), "utf8")
]);

test("Product Studio exposes a creator video library form and list", () => {
  assert.match(html, /id="creator-video-form"/);
  assert.match(html, /name="source_url"/);
  assert.match(html, /name="rights_status"/);
  assert.match(html, /name="rights_evidence_url"/);
  assert.match(html, /id="creator-video-list"/);
  assert.match(script, /\/api\/v1\/creator\/videos/);
});

test("creator library client requires HTTPS and evidence for third-party commercial rights", () => {
  assert.match(script, /Use a valid HTTPS source URL/);
  assert.match(script, /Add the HTTPS licence or permission evidence link/);
  assert.match(script, /No video was downloaded/);
});

test("creator video API is owner-scoped and validates source and rights fields", () => {
  assert.match(worker, /"\/api\/v1\/creator\/videos": "creator_library_videos"/);
  assert.match(worker, /if \(resource === "creator_library_videos" && body\.rights_status === undefined\) body\.rights_status = "unknown"/);
  assert.match(worker, /INVALID_SOURCE_URL/);
  assert.match(worker, /INVALID_RIGHTS_EVIDENCE_URL/);
  assert.match(worker, /RIGHTS_EVIDENCE_REQUIRED/);
  assert.match(worker, /body\.user_id = ownerId/);
});
