import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateAgentCyclePlan } from "../src/operations/proactive-agent.ts";
const structuralValidation = () => ({ valid: true, errors: [] });

const taskId = "50000000-0000-4000-8000-000000000005";
const jobId = "60000000-0000-4000-8000-000000000006";
function validRequest(status = "in_progress") {
  return {
    name: "Advance the highest-priority task",
    description: "Start a clearly justified owner task.",
    plan: {
      version: 1,
      steps: [
        { id: "snapshot", action: "workspace_snapshot", input: {} },
        { id: "start-task", action: "tasks_update_status", input: { task_id: taskId, status }, depends_on: ["snapshot"] }
      ]
    }
  };
}

test("proactive agent accepts only a small owner-read-dependent task status workflow", () => {
  const result = validateAgentCyclePlan(validRequest(), jobId, new Set([taskId]), structuralValidation);
  assert.equal(result.valid, true);
  assert.equal(result.plan.steps[0].action, "workspace_snapshot");
  assert.equal(result.plan.steps[1].action, "tasks_update_status");
  assert.match(result.plan.steps[1].idempotency_key, /^agent-cycle:/);
});

test("proactive agent never autonomously marks tasks done or cancelled", () => {
  assert.equal(validateAgentCyclePlan(validRequest("done"), jobId, new Set([taskId]), structuralValidation).valid, false);
  assert.equal(validateAgentCyclePlan(validRequest("cancelled"), jobId, new Set([taskId]), structuralValidation).valid, false);
});

test("proactive agent cannot update a task absent from the supplied owner context", () => {
  assert.equal(validateAgentCyclePlan(validRequest(), jobId, new Set(), structuralValidation).valid, false);
});

test("proactive task updates must depend on a prior owner-scoped read", () => {
  const request = validRequest();
  request.plan.steps[1].depends_on = [];
  assert.equal(validateAgentCyclePlan(request, jobId, new Set([taskId]), structuralValidation).valid, false);
});

test("proactive agent rejects external, unsupported and oversized workflow plans", () => {
  const external = validRequest();
  external.plan.steps[1].action = "outreach_send";
  assert.equal(validateAgentCyclePlan(external, jobId, new Set([taskId]), structuralValidation).valid, false);
  const oversized = validRequest();
  oversized.plan.steps.push({ id: "extra", action: "tasks_list", input: {} }, { id: "extra2", action: "tasks_list", input: {} });
  assert.equal(validateAgentCyclePlan(oversized, jobId, new Set([taskId]), structuralValidation).valid, false);
});

test("scheduled AI Brain cycles use the private owner context and service-only durable workflow RPC", async () => {
  const [source,migration,validator] = await Promise.all([
    readFile(new URL("../src/index.ts", import.meta.url), "utf8"),
    readFile(new URL("../supabase/migrations/0073_service_role_agent_workflow_creation.sql", import.meta.url), "utf8"),
    readFile(new URL("../src/operations/proactive-agent.ts", import.meta.url), "utf8")
  ]);
  assert.match(source, /input\.agent_cycle === true/);
  assert.match(source, /callAIModel\(env,[\s\S]*?\[AGENT_CYCLE_TOOL\], true\)/);
  assert.match(source, /gigo_create_agent_workflow/);
  assert.match(source, /agent_workflow_request/);
  assert.match(source, /scope=eq\.observe/);
  assert.match(source, /scope=eq\.internal_execute/);
  assert.match(source, /agentCycleAllowed/);
  assert.match(source, /actionableTasks = tasks\.filter/);
  assert.match(source, /ownerRows\(env,"collection_providers"/);
  assert.match(source, /collection_providers:collectionProviders/);
  assert.match(source, /status is healthy and a recent health check is recorded/);
  assert.match(source, /test\|smoke\|verification\|demo/);
  assert.match(validator, /input\.status !== "in_progress" && input\.status !== "blocked"/);
  assert.match(migration, /request\.jwt\.claim\.role/);
  assert.match(migration, /grant execute on function public\.gigo_create_agent_workflow[\s\S]*to service_role/);
  assert.match(migration, /from public, anon, authenticated, service_role/);
});
