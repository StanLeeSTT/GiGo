export type WorkflowActionClass =
  | "observe"
  | "analyse"
  | "draft"
  | "internal_execute"
  | "external_execute"
  | "financial"
  | "unknown";

export interface WorkflowStepPlan {
  id: string;
  action: string;
  input: Record<string, unknown>;
  depends_on?: string[];
  idempotency_key: string;
}

export interface WorkflowPlan {
  version: 1;
  steps: WorkflowStepPlan[];
}

export interface WorkflowPlanValidation {
  valid: boolean;
  errors: string[];
  ordered_step_ids: string[];
  ready_step_ids: string[];
}

const MAX_WORKFLOW_STEPS = 20;
const STEP_ID = /^[a-z][a-z0-9_-]{0,63}$/;
const ACTION_NAME = /^[a-z][a-z0-9_.-]{0,95}$/;
const IDEMPOTENCY_KEY = /^[a-zA-Z0-9:_-]{8,160}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Validate a proposed internal workflow before it is persisted or executed.
 * This function deliberately does not execute tools, grant approvals, or
 * infer permission from the plan itself. The caller must supply the current
 * autonomy classifier and must re-authorize each action at execution time.
 */
export function validateWorkflowPlan(
  value: unknown,
  classifyAction: (action: string) => WorkflowActionClass
): WorkflowPlanValidation {
  const errors: string[] = [];
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.steps)) {
    return { valid: false, errors: ["WORKFLOW_PLAN_INVALID: expected version 1 and a steps array."], ordered_step_ids: [], ready_step_ids: [] };
  }
  const steps = value.steps as unknown[];
  if (steps.length < 1 || steps.length > MAX_WORKFLOW_STEPS) {
    errors.push(`WORKFLOW_STEP_COUNT_INVALID: workflows must contain 1 to ${MAX_WORKFLOW_STEPS} steps.`);
  }

  const byId = new Map<string, WorkflowStepPlan>();
  const idempotencyKeys = new Set<string>();
  for (const candidate of steps) {
    if (!isRecord(candidate)) {
      errors.push("WORKFLOW_STEP_INVALID: every step must be an object.");
      continue;
    }
    const id = candidate.id;
    const action = candidate.action;
    const input = candidate.input;
    const key = candidate.idempotency_key;
    const dependencies = candidate.depends_on === undefined ? [] : candidate.depends_on;
    if (typeof id !== "string" || !STEP_ID.test(id)) {
      errors.push("WORKFLOW_STEP_ID_INVALID: step IDs must be lowercase identifiers up to 64 characters.");
      continue;
    }
    if (byId.has(id)) errors.push(`WORKFLOW_STEP_DUPLICATE: step "${id}" appears more than once.`);
    if (typeof action !== "string" || !ACTION_NAME.test(action)) {
      errors.push(`WORKFLOW_ACTION_INVALID: step "${id}" has an invalid action name.`);
    } else {
      const actionClass = classifyAction(action);
      if (!["observe", "analyse", "draft", "internal_execute"].includes(actionClass)) {
        errors.push(`WORKFLOW_ACTION_DENIED: "${action}" is classified as "${actionClass}" and cannot run in an internal workflow.`);
      }
    }
    if (!isRecord(input)) errors.push(`WORKFLOW_INPUT_INVALID: step "${id}" input must be an object.`);
    if (typeof key !== "string" || !IDEMPOTENCY_KEY.test(key)) {
      errors.push(`WORKFLOW_IDEMPOTENCY_KEY_INVALID: step "${id}" requires a stable 8–160 character idempotency key.`);
    } else if (idempotencyKeys.has(key)) {
      errors.push(`WORKFLOW_IDEMPOTENCY_KEY_DUPLICATE: key "${key}" is reused.`);
    } else {
      idempotencyKeys.add(key);
    }
    if (!Array.isArray(dependencies) || !dependencies.every(item => typeof item === "string" && STEP_ID.test(item))) {
      errors.push(`WORKFLOW_DEPENDENCIES_INVALID: step "${id}" dependencies must be step IDs.`);
    } else if (new Set(dependencies).size !== dependencies.length) {
      errors.push(`WORKFLOW_DEPENDENCY_DUPLICATE: step "${id}" repeats a dependency.`);
    } else if (dependencies.includes(id)) {
      errors.push(`WORKFLOW_DEPENDENCY_SELF_REFERENCE: step "${id}" cannot depend on itself.`);
    }
    byId.set(id, candidate as unknown as WorkflowStepPlan);
  }

  for (const step of byId.values()) {
    for (const dependency of step.depends_on ?? []) {
      if (!byId.has(dependency)) errors.push(`WORKFLOW_DEPENDENCY_MISSING: step "${step.id}" depends on missing step "${dependency}".`);
    }
  }

  const ordered: string[] = [];
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (id: string): void => {
    if (visited.has(id)) return;
    if (visiting.has(id)) {
      errors.push(`WORKFLOW_DEPENDENCY_CYCLE: dependency cycle includes step "${id}".`);
      return;
    }
    visiting.add(id);
    const step = byId.get(id);
    for (const dependency of step?.depends_on ?? []) {
      if (byId.has(dependency)) visit(dependency);
    }
    visiting.delete(id);
    visited.add(id);
    ordered.push(id);
  };
  for (const id of byId.keys()) visit(id);

  const valid = errors.length === 0;
  const ready = valid
    ? ordered.filter(id => (byId.get(id)?.depends_on ?? []).length === 0)
    : [];
  return { valid, errors: [...new Set(errors)], ordered_step_ids: valid ? ordered : [], ready_step_ids: ready };
}

/**
 * Return steps whose dependencies are all durably completed. Failed or
 * unknown dependency IDs never satisfy a dependency. This is a pure selector;
 * a database claim/lease is still required to prevent concurrent execution.
 */
export function selectReadyWorkflowSteps(
  plan: WorkflowPlan,
  completedStepIds: readonly string[],
  inFlightStepIds: readonly string[] = []
): string[] {
  const completed = new Set(completedStepIds);
  const inFlight = new Set(inFlightStepIds);
  return plan.steps
    .filter(step =>
      !completed.has(step.id) &&
      !inFlight.has(step.id) &&
      (step.depends_on ?? []).every(dependency => completed.has(dependency))
    )
    .map(step => step.id);
}

/** Stable, workflow-scoped key to use for persisted side-effect deduplication. */
export function workflowStepIdempotencyKey(workflowId: string, step: WorkflowStepPlan): string {
  if (!/^[0-9a-f-]{36}$/i.test(workflowId)) throw new Error("WORKFLOW_ID_INVALID");
  if (!IDEMPOTENCY_KEY.test(step.idempotency_key)) throw new Error("WORKFLOW_IDEMPOTENCY_KEY_INVALID");
  return `workflow:${workflowId}:${step.id}:${step.idempotency_key}`;
}
