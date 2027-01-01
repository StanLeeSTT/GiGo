export type AgentPlanValidator = (plan: unknown) => { valid: boolean; errors: string[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function validateAgentCyclePlan(
  value: unknown,
  jobId: string,
  knownTaskIds: ReadonlySet<string>,
  validatePlan: AgentPlanValidator
): { valid: boolean; plan?: Record<string, unknown>; name?: string; description?: string; error?: string } {
  if (!isRecord(value) || !isRecord(value.plan) || !Array.isArray(value.plan.steps)) return { valid: false, error: "AGENT_PLAN_SHAPE_INVALID" };
  const rawSteps = value.plan.steps as unknown[];
  if (rawSteps.length < 2 || rawSteps.length > 3) return { valid: false, error: "AGENT_PLAN_STEP_COUNT_INVALID" };
  const normalized = rawSteps.map((candidate) => {
    if (!isRecord(candidate)) return candidate;
    return {
      id: candidate.id,
      action: candidate.action,
      input: candidate.input,
      ...(Array.isArray(candidate.depends_on) ? { depends_on: candidate.depends_on } : {}),
      idempotency_key: "agent-cycle:" + jobId + ":" + String(candidate.id ?? "invalid")
    };
  });
  const plan = { version: 1, steps: normalized };
  const validation = validatePlan(plan);
  if (!validation.valid) return { valid: false, error: validation.errors.join("; ").slice(0, 900) };
  const steps = normalized as Record<string, unknown>[];
  const readIds = new Set<string>();
  let hasInternalUpdate = false;
  for (const step of steps) {
    const action = String(step.action);
    const input = isRecord(step.input) ? step.input : null;
    if (action === "workspace_snapshot" || action === "tasks_list") {
      if (!input || Object.keys(input).length !== 0) return { valid: false, error: "AGENT_READ_INPUT_INVALID" };
      readIds.add(String(step.id));
      continue;
    }
    if (action !== "tasks_update_status" || !input || Object.keys(input).sort().join(",") !== "status,task_id") {
      return { valid: false, error: "AGENT_ACTION_NOT_ALLOWLISTED" };
    }
    if (typeof input.task_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.task_id)) return { valid: false, error: "AGENT_TASK_ID_INVALID" };
    if (!knownTaskIds.has(input.task_id)) return { valid: false, error: "AGENT_TASK_NOT_PRESENT_IN_OWNER_CONTEXT" };
    if (input.status !== "in_progress" && input.status !== "blocked") return { valid: false, error: "AGENT_STATUS_NOT_AUTONOMOUSLY_ALLOWED" };
    const dependencies = Array.isArray(step.depends_on) ? step.depends_on : [];
    if (!dependencies.some(dependency => typeof dependency === "string" && readIds.has(dependency))) return { valid: false, error: "AGENT_UPDATE_MUST_DEPEND_ON_OWNER_READ" };
    hasInternalUpdate = true;
  }
  if (!hasInternalUpdate) return { valid: false, error: "AGENT_NO_INTERNAL_ACTION" };
  const name = typeof value.name === "string" && value.name.trim() ? value.name.trim().slice(0,160) : "GiGo proactive internal workflow";
  const description = typeof value.description === "string" ? value.description.slice(0,2000) : "Prepared by the scheduled GiGo AI Brain after reviewing owner workspace context.";
  return { valid: true, plan: plan as Record<string, unknown>, name, description };
}
