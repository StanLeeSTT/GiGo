import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/0064_owner_workflow_creation.sql", import.meta.url), "utf8");

test("workflow creation is authenticated, owner-bound and narrowly executable", () => {
  assert.match(migration, /owner_id uuid := auth\.uid\(\)/i);
  assert.match(migration, /if owner_id is null then/i);
  assert.match(migration, /security definer\s+set search_path = ''/i);
  assert.match(migration, /revoke all on function public\.gigo_create_workflow\(text,text,text,jsonb\) from public, anon, authenticated, service_role/i);
  assert.match(migration, /grant execute on function public\.gigo_create_workflow\(text,text,text,jsonb\) to authenticated/i);
});

test("workflow creation validates bounded versioned plans and rejects unsupported actions", () => {
  assert.match(migration, /p_plan->>'version' is distinct from '1'/);
  assert.match(migration, /step_count < 1 or step_count > 20/);
  assert.match(migration, /step_action is null or step_action not in/);
  assert.match(migration, /'projects_list','tasks_list','research_list','products_list'/);
  assert.match(migration, /'partners_list','leads_list','offers_list','workspace_snapshot'/);
  assert.doesNotMatch(migration, /'outreach\.send'|'launch\.publish'|'commerce\.manage_payments'/);
});

test("workflow creation validates unique IDs, idempotency keys, dependencies and cycles", () => {
  assert.match(migration, /duplicate workflow step ID/);
  assert.match(migration, /duplicate workflow step idempotency key/);
  assert.match(migration, /workflow dependency does not exist/);
  assert.match(migration, /duplicate workflow dependency/);
  assert.match(migration, /workflow dependency cycle detected/);
  assert.match(migration, /workflow idempotency key was already used for a different plan/);
});

test("workflow creation atomically inserts owner-bound read-only steps", () => {
  assert.match(migration, /insert into public\.workflows\(user_id,name,description,status,plan_version,plan,idempotency_key\)/i);
  assert.match(migration, /insert into public\.workflow_steps\(/i);
  assert.match(migration, /workflow_id,\s*owner_id,\s*step_value->>'id',\s*step_value->>'action',\s*'observe'/i);
  assert.match(migration, /'workflow:' \|\| workflow_id::text/);
  assert.match(migration, /return jsonb_build_object\('id',workflow_id,'status','queued'/);
});

const internalMigration = readFileSync(new URL("../supabase/migrations/0072_allow_idempotent_internal_task_workflows.sql", import.meta.url), "utf8");

test("internal task workflow creation is separately classified and validates its exact input schema", () => {
  assert.match(internalMigration, /'workspace_snapshot','tasks_update_status'/);
  assert.match(internalMigration, /step_action = 'tasks_update_status'/);
  assert.match(internalMigration, /'internal_execute' else 'observe'/);
  assert.match(internalMigration, /step_input->>'task_id'/);
  assert.match(internalMigration, /step_input->>'status'/);
  assert.match(internalMigration, /'todo','in_progress','blocked','done','cancelled'/);
  assert.match(internalMigration, /read-only workflow actions require empty input/);
});
