import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/0067_resume_completed_workflows.sql", import.meta.url), "utf8");

test("resume restores running when a read-only step is still processing", () => {
  assert.match(migration, /when exists \([\s\S]*?status = 'processing'[\s\S]*?\) then 'running'/i);
});

test("resume restores queued only when pending work remains", () => {
  assert.match(migration, /when exists \([\s\S]*?status = 'pending'[\s\S]*?\) then 'queued'/i);
});

test("resume marks a workflow completed when no processing or pending steps remain", () => {
  assert.match(migration, /else 'completed'\s+end/i);
  assert.match(migration, /finished_at = case when next_status = 'completed' then coalesce\(finished_at, now\(\)\) else null end/i);
  assert.match(migration, /WORKFLOW_RESUMED_ALREADY_COMPLETE/);
});

test("resume still refuses failed, blocked or cancelled steps", () => {
  assert.match(migration, /status in \('failed','blocked','cancelled'\)/i);
});

test("owner-only lifecycle RPC permissions remain unchanged", () => {
  assert.match(migration, /security definer/i);
  assert.match(migration, /revoke all on function public\.gigo_control_workflow\(uuid,text\) from public, anon, authenticated, service_role/i);
  assert.match(migration, /grant execute on function public\.gigo_control_workflow\(uuid,text\) to authenticated/i);
});
