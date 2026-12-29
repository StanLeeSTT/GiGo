import test from "node:test";
import assert from "node:assert/strict";
import { runOneReadOnlyWorkflowStep } from "../src/operations/workflow-worker.ts";
import { readFileSync } from "node:fs";

function claimedStep(overrides = {}) {
  return {
    id: "10000000-0000-4000-8000-000000000001",
    workflow_id: "20000000-0000-4000-8000-000000000002",
    user_id: "30000000-0000-4000-8000-000000000003",
    action_name: "projects_list",
    action_class: "observe",
    input: {},
    attempt_count: 1,
    lease_token: "40000000-0000-4000-8000-000000000004",
    ...overrides
  };
}

test("read-only workflow worker fails closed when owner pause state is missing or paused", async () => {
  const calls = [];
  const result = await runOneReadOnlyWorkflowStep({
    sha256Hex: async () => "a".repeat(64),
    serviceRest: async (path, method = "GET", body) => {
      calls.push({ path, method, body });
      if (path.includes("gigo_claim_workflow_step")) return [claimedStep()];
      if (path.includes("autonomy_control_state")) return [{ is_paused: true }];
      if (path.includes("autonomy_policies")) return [{ enabled: true, require_approval: false, policy_version: 2 }];
      if (path.includes("autonomy_audit_events")) return null;
      if (path.includes("gigo_finish_workflow_step")) return true;
      throw new Error("Unexpected read " + path);
    }
  });
  assert.equal(result.outcome, "blocked_by_policy");
  assert.equal(calls.some(call => call.path.includes("/rest/v1/projects?")), false);
  const audit = calls.find(call => call.path.includes("autonomy_audit_events"));
  assert.equal(audit.body.decision, "paused");
});

test("read-only workflow worker audits before owner-scoped read and lease-fenced completion", async () => {
  const calls = [];
  const result = await runOneReadOnlyWorkflowStep({
    sha256Hex: async value => "b".repeat(64),
    now: () => new Date("2026-12-28T12:00:00.000Z"),
    serviceRest: async (path, method = "GET", body) => {
      calls.push({ path, method, body });
      if (path.includes("gigo_claim_workflow_step")) return [claimedStep()];
      if (path.includes("autonomy_control_state")) return [{ is_paused: false }];
      if (path.includes("autonomy_policies")) return [{ enabled: true, require_approval: false, policy_version: 7 }];
      if (path.includes("autonomy_audit_events")) return null;
      if (path.includes("/rest/v1/projects?")) return [{ id: "p1", name: "Owner project" }];
      if (path.includes("gigo_finish_workflow_step")) return true;
      throw new Error("Unexpected read " + path);
    }
  });
  assert.equal(result.outcome, "completed");
  const auditIndex = calls.findIndex(call => call.path.includes("autonomy_audit_events"));
  const readIndex = calls.findIndex(call => call.path.includes("/rest/v1/projects?"));
  const finishIndex = calls.findIndex(call => call.path.includes("gigo_finish_workflow_step"));
  assert.ok(auditIndex >= 0 && auditIndex < readIndex && readIndex < finishIndex);
  const read = calls[readIndex];
  assert.match(read.path, /user_id=eq\.30000000-0000-4000-8000-000000000003/);
  assert.equal(calls[finishIndex].body.p_outcome, "completed");
  assert.equal(calls[finishIndex].body.p_result.records[0].name, "Owner project");
  assert.equal(calls[finishIndex].body.p_evidence.policy_version, 7);
  assert.match(calls[finishIndex].body.p_evidence.result_sha256, /^[a-f0-9]{64}$/);
});

test("read-only workflow worker denies an unimplemented or write action before data access", async () => {
  const calls = [];
  const result = await runOneReadOnlyWorkflowStep({
    sha256Hex: async () => "c".repeat(64),
    serviceRest: async (path, method = "GET", body) => {
      calls.push({ path, method, body });
      if (path.includes("gigo_claim_workflow_step")) return [claimedStep({ action_name: "leads_create" })];
      if (path.includes("autonomy_control_state")) return [{ is_paused: false }];
      if (path.includes("autonomy_policies")) return [{ enabled: true, require_approval: false, policy_version: 1 }];
      if (path.includes("autonomy_audit_events")) return null;
      if (path.includes("gigo_finish_workflow_step")) return true;
      throw new Error("Unexpected data read " + path);
    }
  });
  assert.equal(result.outcome, "blocked_by_policy");
  assert.equal(calls.some(call => call.path.includes("/rest/v1/leads?")), false);
  const audit = calls.find(call => call.path.includes("autonomy_audit_events"));
  assert.equal(audit.body.decision, "denied");
  assert.equal(audit.body.reason_code, "WORKFLOW_ACTION_DENIED");
});

test("read-only workflow worker never reports completion when the lease was replaced", async () => {
  const calls = [];
  const result = await runOneReadOnlyWorkflowStep({
    sha256Hex: async () => "d".repeat(64),
    serviceRest: async (path, method = "GET", body) => {
      calls.push({ path, method, body });
      if (path.includes("gigo_claim_workflow_step")) return [claimedStep()];
      if (path.includes("autonomy_control_state")) return [{ is_paused: false }];
      if (path.includes("autonomy_policies")) return [{ enabled: true, require_approval: false, policy_version: 3 }];
      if (path.includes("autonomy_audit_events")) return null;
      if (path.includes("/rest/v1/projects?")) return [{ id: "p1" }];
      if (path.includes("gigo_finish_workflow_step")) return false;
      throw new Error("Unexpected read " + path);
    }
  });
  assert.equal(result.outcome, "stale_lease_after_read");
});

test("read-only workflow worker rejects non-observe action classes and non-empty inputs", async () => {
  for (const override of [
    { action_class: "internal_execute" },
    { input: { arbitrary: "payload" } }
  ]) {
    const calls = [];
    const result = await runOneReadOnlyWorkflowStep({
      sha256Hex: async () => "e".repeat(64),
      serviceRest: async (path, method = "GET", body) => {
        calls.push({ path, method, body });
        if (path.includes("gigo_claim_workflow_step")) return [claimedStep(override)];
        if (path.includes("autonomy_control_state")) return [{ is_paused: false }];
        if (path.includes("autonomy_policies")) return [{ enabled: true, require_approval: false, policy_version: 4 }];
        if (path.includes("autonomy_audit_events")) return null;
        if (path.includes("gigo_finish_workflow_step")) return true;
        throw new Error("Unexpected data read " + path);
      }
    });
    assert.equal(result.outcome, "blocked_by_policy");
    assert.equal(calls.some(call => call.path.includes("/rest/v1/projects?")), false);
    const audit = calls.find(call => call.path.includes("autonomy_audit_events"));
    assert.equal(audit.body.decision, "denied");
  }
});

test("read-only workflow worker retries transient owner-policy preflight failures without reading workspace data", async () => {
  const calls = [];
  const result = await runOneReadOnlyWorkflowStep({
    sha256Hex: async () => "1".repeat(64),
    serviceRest: async (path, method = "GET", body) => {
      calls.push({ path, method, body });
      if (path.includes("gigo_claim_workflow_step")) return [claimedStep()];
      if (path.includes("autonomy_control_state")) throw new Error("HTTP 503 service unavailable");
      if (path.includes("autonomy_policies")) return [{ enabled: true, require_approval: false, policy_version: 1 }];
      if (path.includes("gigo_finish_workflow_step")) return true;
      throw new Error("Unexpected call " + path);
    }
  });
  assert.equal(result.outcome, "retry_scheduled");
  assert.equal(calls.some(call => call.path.includes("/rest/v1/projects?")), false);
  const finish = calls.find(call => call.path.includes("gigo_finish_workflow_step"));
  assert.equal(finish.body.p_outcome, "retry");
  assert.equal(finish.body.p_retry_delay_seconds, 300);
  assert.equal(finish.body.p_evidence.fail_closed, true);
});

test("read-only workflow worker retries transient audit-write failures and never reads workspace data", async () => {
  const calls = [];
  const result = await runOneReadOnlyWorkflowStep({
    sha256Hex: async () => "2".repeat(64),
    serviceRest: async (path, method = "GET", body) => {
      calls.push({ path, method, body });
      if (path.includes("gigo_claim_workflow_step")) return [claimedStep()];
      if (path.includes("autonomy_control_state")) return [{ is_paused: false }];
      if (path.includes("autonomy_policies")) return [{ enabled: true, require_approval: false, policy_version: 2 }];
      if (path.includes("autonomy_audit_events")) throw new Error("HTTP 503 audit temporarily unavailable");
      if (path.includes("gigo_finish_workflow_step")) return true;
      throw new Error("Unexpected call " + path);
    }
  });
  assert.equal(result.outcome, "retry_scheduled");
  assert.equal(calls.some(call => call.path.includes("/rest/v1/projects?")), false);
  const finish = calls.find(call => call.path.includes("gigo_finish_workflow_step"));
  assert.equal(finish.body.p_outcome, "retry");
  assert.equal(finish.body.p_evidence.audit_written, false);
  assert.equal(finish.body.p_evidence.fail_closed, true);
});

test("scheduled workflow executor remains disabled by default until a controlled read-only run is approved", () => {
  const wrangler = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
  const index = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
  assert.match(wrangler, /WORKFLOW_EXECUTOR_ENABLED = "false"/);
  assert.match(index, /if \(env\.WORKFLOW_EXECUTOR_ENABLED !== "true"\) return/);
});


test("read-only workflow worker schedules bounded retries for transient read failures", async () => {
  const calls = [];
  const result = await runOneReadOnlyWorkflowStep({
    sha256Hex: async () => "f".repeat(64),
    serviceRest: async (path, method = "GET", body) => {
      calls.push({ path, method, body });
      if (path.includes("gigo_claim_workflow_step")) return [claimedStep()];
      if (path.includes("autonomy_control_state")) return [{ is_paused: false }];
      if (path.includes("autonomy_policies")) return [{ enabled: true, require_approval: false, policy_version: 9 }];
      if (path.includes("autonomy_audit_events")) return null;
      if (path.includes("/rest/v1/projects?")) throw new Error("upstream request timed out");
      if (path.includes("gigo_finish_workflow_step")) return true;
      throw new Error("Unexpected read " + path);
    }
  });
  assert.equal(result.outcome, "retry_scheduled");
  const finish = calls.find(call => call.path.includes("gigo_finish_workflow_step"));
  assert.equal(finish.body.p_outcome, "retry");
  assert.equal(finish.body.p_retry_delay_seconds, 300);
  assert.match(finish.body.p_error, /timed out/);
});

test("read-only workflow worker keeps non-transient result errors terminal", async () => {
  const calls = [];
  const result = await runOneReadOnlyWorkflowStep({
    sha256Hex: async () => "1".repeat(64),
    serviceRest: async (path, method = "GET", body) => {
      calls.push({ path, method, body });
      if (path.includes("gigo_claim_workflow_step")) return [claimedStep()];
      if (path.includes("autonomy_control_state")) return [{ is_paused: false }];
      if (path.includes("autonomy_policies")) return [{ enabled: true, require_approval: false, policy_version: 9 }];
      if (path.includes("autonomy_audit_events")) return null;
      if (path.includes("/rest/v1/projects?")) return [{ invalid: "x".repeat(19000) }];
      if (path.includes("gigo_finish_workflow_step")) return true;
      throw new Error("Unexpected read " + path);
    }
  });
  assert.equal(result.outcome, "failed");
  const finish = calls.find(call => call.path.includes("gigo_finish_workflow_step"));
  assert.equal(finish.body.p_outcome, "failed");
});


test("read-only workflow worker retries an HTTP 5xx response", async () => {
  const calls = [];
  const result = await runOneReadOnlyWorkflowStep({
    sha256Hex: async () => "2".repeat(64),
    serviceRest: async (path, method = "GET", body) => {
      calls.push({ path, method, body });
      if (path.includes("gigo_claim_workflow_step")) return [claimedStep()];
      if (path.includes("autonomy_control_state")) return [{ is_paused: false }];
      if (path.includes("autonomy_policies")) return [{ enabled: true, require_approval: false, policy_version: 9 }];
      if (path.includes("autonomy_audit_events")) return null;
      if (path.includes("/rest/v1/projects?")) throw new Error("HTTP 503 Service Unavailable");
      if (path.includes("gigo_finish_workflow_step")) return true;
      throw new Error("Unexpected read " + path);
    }
  });
  assert.equal(result.outcome, "retry_scheduled");
  const finish = calls.find(call => call.path.includes("gigo_finish_workflow_step"));
  assert.equal(finish.body.p_outcome, "retry");
  assert.equal(finish.body.p_retry_delay_seconds, 300);
});
