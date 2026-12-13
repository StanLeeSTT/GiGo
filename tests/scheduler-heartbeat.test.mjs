import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = process.cwd();
const worker = readFileSync(root + "/src/index.ts", "utf8");
const migration = readFileSync(root + "/supabase/migrations/0056_scheduler_runtime_heartbeat.sql", "utf8");
const page = readFileSync(root + "/public/operations.html", "utf8");
const client = readFileSync(root + "/public/operations.js", "utf8");

test("scheduler heartbeat stores only bounded operational metadata after each configured tick", () => {
  assert.match(worker, /async function persistSchedulerHeartbeat/);
  assert.match(worker, /last_heartbeat_at: new Date\(\)\.toISOString\(\)/);\n  assert.match(worker, /updated_at: new Date\(\)\.toISOString\(\)/);
  assert.match(worker, /duration_ms: Math\.max\(0, Date\.now\(\) - startedAt\)/);
  assert.match(worker, /errorCode = "SCHEDULER_TICK_FAILED"/);
  assert.match(worker, /error_code: errorCode \?\? \(outcome === "failure" \? "JOB_EXECUTION_FAILURE" : null\)/);
});

test("scheduler health endpoint is authenticated and returns only safe persisted fields", () => {
  const start = worker.indexOf('if (url.pathname === "/api/v1/operations/health")');
  assert.ok(start >= 0);
  const route = worker.slice(start, start + 3600);
  assert.match(route, /bearerToken\(request\)/);
  assert.match(route, /verifiedUserId\(token, env\)/);
  assert.match(route, /scheduler_heartbeat\?select=last_heartbeat_at,last_outcome,duration_ms,dispatched_jobs,claimed_jobs,completed_jobs,retried_jobs,failed_jobs,error_code/);
  assert.doesNotMatch(route, /SUPABASE_SECRET_KEY\s*:/);
  assert.doesNotMatch(route, /authorization\s*:/i);
  assert.match(route, /deriveSchedulerHealth\(/);
  assert.match(route, /Cache-Control", "private, no-store/);
  assert.match(route, /last_outcome:/);
});

test("heartbeat table is service-role-only and constrained to one singleton row", () => {
  assert.match(migration, /singleton boolean primary key default true check \(singleton\)/);
  assert.match(migration, /alter table public\.scheduler_heartbeat enable row level security/i);
  assert.match(migration, /revoke all on table public\.scheduler_heartbeat from public, anon, authenticated, service_role/i);
  assert.match(migration, /grant select, update on table public\.scheduler_heartbeat to service_role/i);
  assert.match(migration, /error_code text check \(error_code is null or error_code ~ '\^\[A-Z0-9_\]\{1,64\}\$'\)/);
});

test("Operations Centre renders live scheduler health instead of claiming the runner is active", () => {
  assert.match(page, /id="scheduler-status-title"/);
  assert.doesNotMatch(page, /Background runner active/);
  assert.match(client, /api\.request\("\/api\/v1\/operations\/health"\)/);
  assert.match(client, /Background scheduler healthy/);
  assert.match(client, /Background scheduler status unknown/);
  assert.match(client, /health\.error_code/);
  assert.match(client, /health\.heartbeat_age_ms/);
});
