import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/0055_whop_durable_action_approvals.sql", import.meta.url), "utf8");
const autonomy = readFileSync(new URL("../supabase/migrations/0037_durable_autonomy_governance.sql", import.meta.url), "utf8")
  + readFileSync(new URL("../supabase/migrations/0039_autonomy_initialization_and_approval_consumption.sql", import.meta.url), "utf8");
const adapter = readFileSync(new URL("../src/integrations/whop-management.ts", import.meta.url), "utf8");

test("Whop action ledger is separate from non-financial autonomy approvals", () => {
  assert.match(autonomy, /financial actions cannot be approved for GiGo execution/);
  assert.match(autonomy, /Financial actions are permanently denied/);
  assert.match(migration, /create table if not exists public\.whop_action_executions/);
  assert.doesNotMatch(migration, /public\.autonomy_approvals/);
});

test("Whop approval consumption is service-role-only and bound to the authenticated owner's approved Operations Centre request", () => {
  assert.match(migration, /create or replace function public\.gigo_consume_whop_action_approval\([\s\S]*?security definer\s+set search_path = ''/);
  assert.match(migration, /coalesce\(auth\.jwt\(\)->>'role',''\) <> 'service_role'/);
  assert.match(migration, /where id = p_approval_id and user_id = p_owner_id\s+for update/);
  assert.match(migration, /v_approval\.status <> 'approved'/);
  assert.ok(migration.includes("or (p_resource_id is not null and (char_length(p_resource_id) not between 3 and 128 or p_resource_id ~ '[^A-Za-z0-9_-]'))"), "resource ID validation must be a complete SQL expression");
  assert.match(migration, /parameters_sha256' is distinct from p_parameters_sha256/);
  assert.match(migration, /idempotency_key' is distinct from p_idempotency_key/);
  assert.match(migration, /whop_consumed_at is not null/);
  assert.match(migration, /grant execute on function public\.gigo_consume_whop_action_approval[\s\S]*?to service_role/);
  assert.match(migration, /from public, anon, authenticated/);
});

test("Whop action execution is single-use and owner-idempotent with durable start and completion events", () => {
  assert.match(migration, /approval_request_id uuid not null unique references public\.approval_requests\(id\) on delete cascade/);
  assert.match(migration, /whop_execution_completion_consistency/);
  assert.match(migration, /unique index if not exists whop_action_execution_owner_idempotency/);
  assert.match(migration, /whop\.action\.execution_started/);
  assert.match(migration, /gigo_finish_whop_action_execution/);
  assert.match(migration, /whop\.action\.'/);
  assert.match(migration, /unknown','reconciliation_required/);
  assert.match(migration, /must never be retried blindly/);
});

test("Whop approval creation and owner decisions are appended to Operations Centre audit", () => {
  assert.match(migration, /create or replace function public\.gigo_audit_whop_approval_request/);
  assert.match(migration, /whop\.approval\.created/);
  assert.match(migration, /whop\.approval\.'/);
  assert.match(migration, /insert into public\.operation_events/);
  assert.match(migration, /action_payload|request bodies/i);
});

test("Whop connector remains fail-closed until the approval bridge is integrated", () => {
  assert.match(adapter, /WHOP_MUTATIONS_TEMPORARILY_DISABLED/);
  assert.match(adapter, /method !== "GET"/);
  assert.match(adapter, /WHOP_ACTIONS_DISABLED/);
});
)"), "resource ID validation must be a complete SQL regex expression");
  assert.match(migration, /v_approval\.action_type is distinct from v_action_type/);
  assert.match(migration, /parameters_sha256' is distinct from p_parameters_sha256/);
  assert.match(migration, /idempotency_key' is distinct from p_idempotency_key/);
  assert.match(migration, /whop_consumed_at is not null/);
  assert.match(migration, /grant execute on function public\.gigo_consume_whop_action_approval[\s\S]*?to service_role/);
  assert.match(migration, /from public, anon, authenticated/);
});

test("Whop action execution is single-use and owner-idempotent with durable start and completion events", () => {
  assert.match(migration, /approval_request_id uuid not null unique references public\.approval_requests\(id\) on delete cascade/);
  assert.match(migration, /whop_execution_completion_consistency/);
  assert.match(migration, /unique index if not exists whop_action_execution_owner_idempotency/);
  assert.match(migration, /whop\.action\.execution_started/);
  assert.match(migration, /gigo_finish_whop_action_execution/);
  assert.match(migration, /whop\.action\.'/);
  assert.match(migration, /unknown','reconciliation_required/);
  assert.match(migration, /must never be retried blindly/);
});

test("Whop approval creation and owner decisions are appended to Operations Centre audit", () => {
  assert.match(migration, /create or replace function public\.gigo_audit_whop_approval_request/);
  assert.match(migration, /whop\.approval\.created/);
  assert.match(migration, /whop\.approval\.'/);
  assert.match(migration, /insert into public\.operation_events/);
  assert.match(migration, /action_payload|request bodies/i);
});

test("Whop connector remains fail-closed until the approval bridge is integrated", () => {
  assert.match(adapter, /WHOP_MUTATIONS_TEMPORARILY_DISABLED/);
  assert.match(adapter, /method !== "GET"/);
  assert.match(adapter, /WHOP_ACTIONS_DISABLED/);
});

test("Whop privileged RPCs verify the service role from JWT claims", () => {
  assert.match(migration, /auth\.jwt\(\)->>'role'/);
  assert.match(migration, /set search_path = ''/);
});
