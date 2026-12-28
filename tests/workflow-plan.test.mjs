import test from "node:test";
import assert from "node:assert/strict";
import {
  validateWorkflowPlan,
  selectReadyWorkflowSteps,
  workflowStepIdempotencyKey
} from "../src/operations/workflow-plan.ts";

const classify = action => ({
  "projects_list": "observe",
  "research_discover_sources": "analyse",
  "research_create": "draft",
  "tasks_update_status": "internal_execute",
  "outreach.send": "external_execute",
  "commerce.manage_payments": "financial"
}[action] ?? "unknown");

const validPlan = {
  version: 1,
  steps: [
    { id: "collect", action: "research_discover_sources", input: {}, idempotency_key: "collect-0001" },
    { id: "save", action: "research_create", input: {}, depends_on: ["collect"], idempotency_key: "save-0001" },
    { id: "task", action: "tasks_update_status", input: {}, depends_on: ["save"], idempotency_key: "task-0001" }
  ]
};

test("validates a dependency-ordered internal workflow", () => {
  const result = validateWorkflowPlan(validPlan, classify);
  assert.equal(result.valid, true);
  assert.deepEqual(result.ordered_step_ids, ["collect", "save", "task"]);
  assert.deepEqual(result.ready_step_ids, ["collect"]);
});

test("fails closed for external, financial and unknown actions", () => {
  for (const action of ["outreach.send", "commerce.manage_payments", "not_registered"]) {
    const result = validateWorkflowPlan({
      version: 1,
      steps: [{ id: "step", action, input: {}, idempotency_key: "unique-key-0001" }]
    }, classify);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(error => error.startsWith("WORKFLOW_ACTION_DENIED")));
  }
});

test("rejects missing dependencies and dependency cycles", () => {
  const missing = structuredClone(validPlan);
  missing.steps[1].depends_on = ["missing"];
  assert.ok(validateWorkflowPlan(missing, classify).errors.some(error => error.startsWith("WORKFLOW_DEPENDENCY_MISSING")));

  const cycle = structuredClone(validPlan);
  cycle.steps[0].depends_on = ["task"];
  assert.ok(validateWorkflowPlan(cycle, classify).errors.some(error => error.startsWith("WORKFLOW_DEPENDENCY_CYCLE")));
});

test("rejects duplicate step IDs and idempotency keys", () => {
  const duplicate = {
    version: 1,
    steps: [
      { id: "step", action: "projects_list", input: {}, idempotency_key: "duplicate-key-001" },
      { id: "step", action: "projects_list", input: {}, idempotency_key: "duplicate-key-001" }
    ]
  };
  const errors = validateWorkflowPlan(duplicate, classify).errors;
  assert.ok(errors.some(error => error.startsWith("WORKFLOW_STEP_DUPLICATE")));
  assert.ok(errors.some(error => error.startsWith("WORKFLOW_IDEMPOTENCY_KEY_DUPLICATE")));
});

test("ready selection waits for completed dependencies and excludes in-flight steps", () => {
  assert.deepEqual(selectReadyWorkflowSteps(validPlan, []), ["collect"]);
  assert.deepEqual(selectReadyWorkflowSteps(validPlan, ["collect"]), ["save"]);
  assert.deepEqual(selectReadyWorkflowSteps(validPlan, ["collect", "save"], ["task"]), []);
  assert.deepEqual(selectReadyWorkflowSteps(validPlan, ["collect", "save"]), ["task"]);
});

test("idempotency keys are scoped to a workflow ID", () => {
  assert.equal(
    workflowStepIdempotencyKey("b4524dbf-0c84-46f9-8bdc-b2ed4a9d061c", validPlan.steps[0]),
    "workflow:b4524dbf-0c84-46f9-8bdc-b2ed4a9d061c:collect:collect-0001"
  );
  assert.throws(() => workflowStepIdempotencyKey("not-a-uuid", validPlan.steps[0]), /WORKFLOW_ID_INVALID/);
});
