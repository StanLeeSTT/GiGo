import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/0065_pause_aware_workflow_claims.sql", import.meta.url), "utf8");

test("workflow claim skips owners without an explicitly enabled observe policy", () => {
  assert.match(migration, /join public\.autonomy_control_state as control/i);
  assert.match(migration, /control\.is_paused = false/i);
  assert.match(migration, /join public\.autonomy_policies as policy/i);
  assert.match(migration, /policy\.scope = 'observe'/i);
  assert.match(migration, /policy\.enabled = true/i);
  assert.match(migration, /policy\.require_approval = false/i);
});

test("pause-aware claim remains atomic, dependency-aware and service-role only", () => {
  assert.match(migration, /for update of step skip locked/i);
  assert.match(migration, /not exists \([\s\S]*prerequisite\.status <> 'completed'/i);
  assert.match(migration, /lease_token = gen_random_uuid\(\)/i);
  assert.match(migration, /revoke all on function public\.gigo_claim_workflow_step\(integer\) from public, anon, authenticated, service_role/i);
  assert.match(migration, /grant execute on function public\.gigo_claim_workflow_step\(integer\) to service_role/i);
});
