import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/0049_operations_mutation_rpc_and_privileges.sql", import.meta.url), "utf8");

test("Operations Centre mutations are authenticated and routed through the owner-bound database RPC", () => {
  const start = source.indexOf("async function handleOperationsResource");
  const end = source.indexOf("async function handleMe", start);
  const route = source.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.ok(route.includes('if (method !== "GET")'));
  assert.ok(route.includes("verifiedUserId(token, env)"));
  assert.ok(route.includes('endpoint = "/rest/v1/rpc/gigo_operations_mutate"'));
  assert.ok(route.includes("p_resource: resource"));
  assert.ok(route.includes("p_action: action"));
  assert.ok(route.includes("p_payload: resource === \"jobs\" && method === \"PATCH\" ? {} : (mutationInput ?? {})"));
  assert.ok(route.includes('resource === "operation_events"'));
});

test("Operations Centre RPC derives the owner from auth.uid and uses a fixed search path", () => {
  assert.match(migration, /create or replace function public\.gigo_operations_mutate\([\s\S]*?security definer\s+set search_path = ''/);
  assert.match(migration, /owner_id uuid := auth\.uid\(\)/);
  assert.match(migration, /revoke all on function public\.gigo_operations_mutate\(text, text, uuid, jsonb\) from public, anon/);
  assert.match(migration, /grant execute on function public\.gigo_operations_mutate\(text, text, uuid, jsonb\) to authenticated/);
  assert.match(migration, /j\.user_id = owner_id/);
  assert.match(migration, /a\.user_id = owner_id/);
});

test("direct authenticated mutations are revoked while authenticated reads and Worker writes remain", () => {
  assert.match(migration, /revoke all on table public\.jobs, public\.approval_requests, public\.notification_events, public\.operation_schedules\s+from public, anon, authenticated, service_role/);
  assert.match(migration, /grant select on table public\.jobs, public\.approval_requests, public\.notification_events, public\.operation_schedules\s+to authenticated/);
  assert.match(migration, /grant select, insert, update on table public\.jobs, public\.approval_requests, public\.notification_events, public\.operation_schedules\s+to service_role/);
  assert.doesNotMatch(migration, /grant\s+(?:all|delete|truncate|trigger|references)[\s\S]{0,180}to service_role/i);
});

test("approval decisions and job cancellation are one-way and owner-bound", () => {
  assert.match(migration, /status = 'cancelled'[\s\S]*j\.user_id = owner_id[\s\S]*j\.status in \('pending','paused','waiting_for_worker','waiting_for_quota','awaiting_approval'\)/);
  assert.match(migration, /status = decision[\s\S]*a\.user_id = owner_id[\s\S]*a\.status = 'pending'[\s\S]*a\.expires_at is null or a\.expires_at > now\(\)/);
  assert.match(migration, /decision not in \('approved','rejected'\)/);
});

test("schedule updates validate the complete resulting schedule", () => {
  assert.ok(migration.includes("Every update validates") && migration.includes("the complete resulting row"));
  assert.match(migration, /schedule_job_type not in \('research_scan','business_review','daily_briefing','lead_review','custom'\)/);
  assert.match(migration, /interval_minutes/);
  assert.match(migration, /day_of_week/);
  assert.match(migration, /pg_catalog\.pg_timezone_names/);
});


test("operation event audit ledger is read-only to authenticated clients and appendable only by the trusted Worker", () => {
  const start = source.indexOf("async function handleOperationsResource");
  const end = source.indexOf("async function handleMe", start);
  const route = source.slice(start, end);
  assert.match(route, /resource === "operation_events" && method !== "GET"[\s\S]*?READ_ONLY_RESOURCE/);
  assert.match(migration, /drop policy if exists operation_events_owner_insert on public\.operation_events/);
  assert.match(migration, /revoke all on table public\.operation_events from public, anon, authenticated, service_role/);
  assert.match(migration, /grant select on table public\.operation_events to authenticated/);
  assert.match(migration, /grant select, insert on table public\.operation_events to service_role/);
});

test("daily briefing assembles research, opportunity, partner and sales-pipeline context", () => {
  const start = source.indexOf('} else if (job.job_type === "daily_briefing") {');
  const end = source.indexOf('} else if (job.job_type === "lead_review") {', start);
  const block = source.slice(start, end);
  for (const table of ["research_runs","research_opportunities","partner_candidates","leads","products","offers"]) {
    assert.ok(block.includes('ownerRows(env,"' + table + '"'), "daily briefing is missing " + table);
  }
  assert.ok(source.includes("Give the owner three specific next actions"));
  assert.ok(source.includes("Call a record new only when its timestamp supports that claim"));
});

test("scheduled business reviews include evidence-backed partners and opportunities", () => {
  const start = source.indexOf('} else if (job.job_type === "business_review") {');
  const end = source.indexOf('} else if (job.job_type === "daily_briefing") {', start);
  const block = source.slice(start, end);
  assert.ok(block.includes('ownerRows(env,"partner_candidates"'));
  assert.ok(block.includes('ownerRows(env,"research_opportunities"'));
  assert.ok(source.includes("do not invent missing follower counts, average views or score values"));
  assert.ok(source.includes("not an accepted agreement"));
});
