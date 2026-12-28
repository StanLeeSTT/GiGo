import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = process.cwd();
const dispatchSql = readFileSync(root + "/supabase/migrations/0009_durable_job_scheduler.sql", "utf8");
const claimSql = readFileSync(root + "/supabase/migrations/0011_scheduler_job_type_allowlist.sql", "utf8");
const operationsSql = readFileSync(root + "/supabase/migrations/0049_operations_mutation_rpc_and_privileges.sql", "utf8");
const worker = readFileSync(root + "/src/index.ts", "utf8");

test("schedule dispatch is enabled-only, row-locked, timezone-aware and idempotent", () => {
  assert.match(dispatchSql, /where is_enabled = true[\s\S]*?schedule_type in \('interval','daily','weekly'\)/);
  assert.match(dispatchSql, /for update skip locked/i);
  assert.match(dispatchSql, /on conflict \(user_id, idempotency_key\) do nothing/i);
  assert.match(dispatchSql, /target_local at time zone tz/i);
  assert.match(dispatchSql, /if schedule_row\.next_run_at is null[\s\S]*?continue;/i);
});

test("generic job claims are atomic, bounded and restricted to implemented internal job types", () => {
  assert.match(claimSql, /for update skip locked/i);
  assert.match(claimSql, /attempts < 5/);
  assert.match(claimSql, /status in \('pending','waiting_for_worker','waiting_for_quota'\)/);
  assert.match(claimSql, /job_type in \('research_scan','business_review','daily_briefing','lead_review','custom'\)/);
  assert.match(claimSql, /updated_at < now\(\) - interval '20 minutes'/);
  assert.match(claimSql, /set status = 'processing',[\s\S]*?attempts = j\.attempts \+ 1/i);
});

test("worker claims at most one generic job and uses bounded retry backoff", () => {
  assert.match(worker, /gigo_claim_due_jobs","POST",\{p_limit:1\}/);
  assert.match(worker, /attempts >= 5/);
  assert.match(worker, /quota \? 60\*60\*1000 : 5\*60\*1000/);
  assert.match(worker, /const status = exhausted \? "failed" : quota \? "waiting_for_quota" : "waiting_for_worker"/);
  assert.match(worker, /status=eq\.processing/);
});

test("daily briefing never reports its own job as still processing", () => {
  assert.match(worker, /allRecentJobs/);
  assert.match(worker, /allRecentJobs\.filter\(\(row\) => String\(row\.id \?\? ""\) !== job\.id\)/);
  assert.match(worker, /Never describe the current briefing job as processing or completed inside its own report/i);
  assert.match(worker, /report only the persisted status observed when context was collected/i);
});

test("cancellation cannot race through an already claimed processing state", () => {
  assert.match(operationsSql, /j\.status in \('pending','paused','waiting_for_worker','waiting_for_quota','awaiting_approval'\)/);
  assert.doesNotMatch(operationsSql, /j\.status in \([^)]*'processing'/);
});

test("schedule mutations validate the merged resulting schedule, including timezone and bounds", () => {
  assert.match(operationsSql, /Every update validates[\s\S]*?the complete resulting row/);
  assert.match(operationsSql, /interval_minutes/);
  assert.match(operationsSql, /day_of_week/);
  assert.match(operationsSql, /pg_catalog\.pg_timezone_names/);
  assert.match(operationsSql, /schedule_job_type not in \('research_scan','business_review','daily_briefing','lead_review','custom'\)/);
});
