import test from "node:test";
import assert from "node:assert/strict";
import { deriveSchedulerHealth } from "../src/operations/scheduler-health.ts";

const now = new Date("2026-12-13T18:00:00.000Z");
const base = {
  credentialConfigured: true,
  databaseProbeSucceeded: true,
  lastHeartbeatAt: "2026-12-13T17:58:00.000Z",
  lastOutcome: "success",
  now
};

test("scheduler is ready only with configured dependencies and a recent successful persisted heartbeat", () => {
  assert.equal(deriveSchedulerHealth(base).status, "ready");
  assert.equal(deriveSchedulerHealth(base).reason, "RECENT_SUCCESSFUL_HEARTBEAT");
});

test("Cron configuration without a persisted heartbeat is unknown, never healthy", () => {
  const result = deriveSchedulerHealth({ ...base, lastHeartbeatAt: null, lastOutcome: null });
  assert.equal(result.status, "unknown");
  assert.equal(result.reason, "NO_PERSISTED_HEARTBEAT");
});

test("missing server credential or unavailable database is not configured", () => {
  assert.equal(deriveSchedulerHealth({ ...base, credentialConfigured: false }).status, "not_configured");
  assert.equal(deriveSchedulerHealth({ ...base, databaseProbeSucceeded: false }).status, "not_configured");
});

test("failed and stale scheduler runs are degraded", () => {
  assert.equal(deriveSchedulerHealth({ ...base, lastOutcome: "failure" }).status, "degraded");
  assert.equal(deriveSchedulerHealth({ ...base, lastHeartbeatAt: "2026-12-13T17:50:00.000Z" }).reason, "HEARTBEAT_STALE");
});

test("invalid and future heartbeat timestamps remain unknown", () => {
  assert.equal(deriveSchedulerHealth({ ...base, lastHeartbeatAt: "not-a-date" }).status, "unknown");
  assert.equal(deriveSchedulerHealth({ ...base, lastHeartbeatAt: "2026-12-13T18:01:00.000Z" }).reason, "HEARTBEAT_FROM_FUTURE");
});

test("heartbeat exactly at the staleness boundary remains ready", () => {
  const result = deriveSchedulerHealth({ ...base, lastHeartbeatAt: "2026-12-13T17:55:00.000Z" });
  assert.equal(result.status, "ready");
});


test("invalid current clock cannot produce a false healthy result", () => {
  const result = deriveSchedulerHealth({ ...base, now: new Date("invalid") });
  assert.equal(result.status, "unknown");
  assert.equal(result.reason, "INVALID_CURRENT_TIMESTAMP");
});
