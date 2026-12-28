import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const [migration, api, html, ui] = await Promise.all([
  readFile(new URL("../supabase/migrations/0066_workflow_owner_controls.sql", import.meta.url), "utf8"),
  readFile(new URL("../src/index.ts", import.meta.url), "utf8"),
  readFile(new URL("../public/operations.html", import.meta.url), "utf8"),
  readFile(new URL("../public/operations.js", import.meta.url), "utf8")
]);

test("workflow lifecycle RPC is owner-bound and narrowly granted", () => {
  assert.match(migration, /owner_id uuid := auth\.uid\(\)/);
  assert.match(migration, /where id = p_workflow_id and user_id = owner_id/);
  assert.match(migration, /security definer[\s\S]*set search_path = ''/);
  assert.match(migration, /revoke all on function public\.gigo_control_workflow\(uuid,text\) from public, anon, authenticated, service_role/);
  assert.match(migration, /grant execute on function public\.gigo_control_workflow\(uuid,text\) to authenticated/);
  assert.match(migration, /insert into public\.autonomy_audit_events/);
});

test("resume refuses terminal or failed dependency states; cancel preserves processing visibility", () => {
  assert.match(migration, /status in \('failed','blocked','cancelled'\)/);
  assert.match(migration, /status = 'pending'/);
  assert.match(migration, /status = 'processing'/);
  assert.match(migration, /WORKFLOW_CANCELLED/);
});

test("Operations Centre uses owner-authenticated workflow API and exposes pause resume cancel", () => {
  assert.match(api, /\/api\/v1\/operations\/workflows/);
  assert.match(api, /rpc\/gigo_control_workflow/);
  assert.match(html, /id="workflow-list"/);
  assert.match(ui, /data-workflow-action="pause"/);
  assert.match(ui, /data-workflow-action="resume"/);
  assert.match(ui, /data-workflow-action="cancel"/);
  assert.match(ui, /jobs,workflows\]=await Promise\.all/);
  assert.doesNotThrow(() => new vm.Script(ui), "Operations Centre JavaScript must parse");
  assert.match(api, /workflow_id=in\.\(/);
  assert.match(api, /user_id=eq\./);
});
