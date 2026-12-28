import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/0063_durable_workflows.sql", import.meta.url), "utf8");

test("workflow storage is owner-scoped and enforces tenant-consistent step parents", () => {
  assert.match(migration, /create table if not exists public\.workflows/);
  assert.match(migration, /create table if not exists public\.workflow_steps/);
  assert.match(migration, /foreign key \(workflow_id, user_id\) references public\.workflows\(id, user_id\)/i);
  assert.match(migration, /unique \(user_id, idempotency_key\)/);
  assert.match(migration, /idempotency_key text not null check \(char_length\(idempotency_key\) between 8 and 280\)/);
  assert.match(migration, /alter table public\.workflows enable row level security/i);
  assert.match(migration, /alter table public\.workflow_steps enable row level security/i);
  assert.match(migration, /using \(user_id = \(select auth\.uid\(\)\)\)/i);
  assert.match(migration, /using \(user_id = \(select auth\.uid\(\)\)\)/i);
});

test("workflow steps cannot persist external, financial or unknown action classes", () => {
  assert.match(migration, /action_class in \('observe','analyse','draft','internal_execute'\)/);
  assert.doesNotMatch(migration, /action_class in \([^)]*external_execute/);
  assert.doesNotMatch(migration, /action_class in \([^)]*financial/);
});

test("claim RPC is atomic, dependency-aware, bounded and lease-based", () => {
  assert.match(migration, /for update of step skip locked/i);
  assert.match(migration, /lease_expires_at <= now\(\)/);
  assert.match(migration, /attempt_count < step\.max_attempts/);
  assert.match(migration, /prerequisite\.status <> 'completed'/);
  assert.match(migration, /make_interval\(secs => greatest\(30, least\(coalesce\(p_lease_seconds, 120\), 600\)\)\)/);
  assert.match(migration, /lease_token = gen_random_uuid\(\)/);
});

test("finish RPC requires the current unexpired lease and constrains retry delay", () => {
  assert.match(migration, /step_row\.lease_token is distinct from p_lease_token/i);
  assert.match(migration, /step_row\.lease_expires_at <= now\(\)/i);
  assert.match(migration, /greatest\(5, least\(coalesce\(p_retry_delay_seconds, 300\), 3600\)\)/);
  assert.match(migration, /final_outcome = 'retry' and step_row\.attempt_count >= step_row\.max_attempts/);
  assert.match(migration, /status in \('completed','failed','blocked','cancelled'\) and finished_at is not null/);
  assert.match(migration, /set status = case[\s\S]*?else 'blocked'[\s\S]*?finished_at = now\(\)/);
});

test("workflow RPCs are service-role only and tables are not directly writable by clients", () => {
  assert.match(migration, /security invoker/i);
  assert.doesNotMatch(migration, /security definer/i);
  assert.match(migration, /revoke all on table public\.workflows, public\.workflow_steps from public, anon, authenticated, service_role/i);
  assert.match(migration, /grant select on table public\.workflows, public\.workflow_steps to authenticated/i);
  assert.match(migration, /grant select, insert, update, delete on table public\.workflows, public\.workflow_steps to service_role/i);
  assert.match(migration, /grant execute on function public\.gigo_claim_workflow_step\(integer\) to service_role/i);
  assert.match(migration, /grant execute on function public\.gigo_finish_workflow_step\(uuid,uuid,text,jsonb,jsonb,text,integer\) to service_role/i);
  assert.doesNotMatch(migration, /grant execute on function public\.gigo_(claim|finish)_workflow_step[^;]*to authenticated/i);
});
