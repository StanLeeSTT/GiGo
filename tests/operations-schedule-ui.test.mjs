import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/operations.html", import.meta.url), "utf8");
const client = readFileSync(new URL("../public/operations.js", import.meta.url), "utf8");

test("Operations Centre does not offer event schedules that the dispatcher cannot run", () => {
  assert.match(html, /option value="event" disabled>Event-driven \(not available yet\)/);
});

test("weekly schedules let the owner select a weekday instead of silently choosing Monday", () => {
  assert.match(html, /name="day_of_week"/);
  assert.match(html, /value="7">Sunday/);
  assert.match(client, /day_of_week:Number\(v\.day_of_week\)/);
});

test("schedule cards show both next and previous run timestamps", () => {
  assert.match(client, /Next: '\+fmt\(s\.next_run_at\)\+' · Last run: '\+fmt\(s\.last_run_at\)/);
  assert.doesNotMatch(client, /background runner available/);
});

test("Operations Centre exposes persisted retry timing without exposing lease tokens", () => {
  assert.match(client, /Retry after: "\\+fmt\\(s\\.run_after\\)/);
  assert.match(client, /retryScheduled=steps\.filter/);
  assert.match(client, /Attempts: '\+api\.esc\(attempts\)/);
  const worker = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
  assert.match(worker, /select=id,workflow_id,step_key,action_name,status,attempt_count,max_attempts,run_after,started_at,finished_at,last_error,created_at,updated_at/);
  assert.doesNotMatch(worker, /select=id,workflow_id,step_key,action_name,status,attempt_count,max_attempts,run_after,lease_token/);
});

test("Worker API schedule-time validator uses real digit escapes", () => {
  const worker = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
  assert.ok(worker.includes('!/^([01]\\d|2[0-3]):[0-5]\\d$/.test(config.time)'), "server-side regex must use digit escapes, not escaped literal backslashes");
  assert.ok(worker.includes('kind === "daily" || kind === "weekly"'));
});
