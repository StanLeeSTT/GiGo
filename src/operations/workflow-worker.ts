export type WorkflowWorkerRow = Record<string, unknown>;
export type WorkflowWorkerRest = (
  path: string,
  method?: string,
  body?: unknown,
  prefer?: string
) => Promise<unknown>;

type WorkflowWorkerDeps = {
  serviceRest: WorkflowWorkerRest;
  sha256Hex: (value: string) => Promise<string>;
  now?: () => Date;
};

const READ_ONLY_ACTIONS = new Set([
  "projects_list",
  "tasks_list",
  "research_list",
  "products_list",
  "partners_list",
  "leads_list",
  "offers_list",
  "workspace_snapshot"
]);
const INTERNAL_ACTIONS = new Set(["tasks_update_status"]);
const TASK_STATUSES = new Set(["todo", "in_progress", "blocked", "done", "cancelled"]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function validateInternalInput(action: string, input: WorkflowWorkerRow | null): string | null {
  if (!INTERNAL_ACTIONS.has(action)) return "WORKFLOW_ACTION_NOT_ALLOWLISTED";
  if (!input || Object.keys(input).sort().join(",") !== "status,task_id") return "WORKFLOW_INPUT_NOT_SUPPORTED";
  if (typeof input.task_id !== "string" || !UUID_PATTERN.test(input.task_id)) return "WORKFLOW_TASK_ID_INVALID";
  if (typeof input.status !== "string" || !TASK_STATUSES.has(input.status)) return "WORKFLOW_TASK_STATUS_INVALID";
  return null;
}
async function updateTaskStatusAndVerify(rest: WorkflowWorkerRest, userId: string, input: WorkflowWorkerRow, now: Date): Promise<WorkflowWorkerRow> {
  const taskId = String(input.task_id), desiredStatus = String(input.status);
  const query = new URLSearchParams({ select: "id,user_id,title,status,completed_at,updated_at", id: "eq." + taskId, user_id: "eq." + userId, limit: "1" });
  const before = await rest("/rest/v1/tasks?" + query.toString()) as WorkflowWorkerRow[];
  if (!Array.isArray(before) || before.length !== 1) throw new Error("WORKFLOW_TASK_NOT_FOUND_OR_NOT_OWNED");
  const current = before[0];
  const completedAt = desiredStatus === "done" ? (typeof current.completed_at === "string" ? current.completed_at : now.toISOString()) : null;
  if (current.status !== desiredStatus || (current.completed_at ?? null) !== completedAt) {
    const patch = await rest("/rest/v1/tasks?id=eq." + taskId + "&user_id=eq." + userId, "PATCH", { status: desiredStatus, completed_at: completedAt }, "return=representation") as WorkflowWorkerRow[];
    if (!Array.isArray(patch) || patch.length !== 1) throw new Error("WORKFLOW_TASK_UPDATE_NOT_CONFIRMED");
  }
  const after = await rest("/rest/v1/tasks?" + query.toString()) as WorkflowWorkerRow[];
  if (!Array.isArray(after) || after.length !== 1 || after[0].status !== desiredStatus || (after[0].completed_at ?? null) !== completedAt) throw new Error("WORKFLOW_TASK_READBACK_MISMATCH");
  return { action: "tasks_update_status", task: after[0], verification: "exact_owner_scoped_readback_matched" };
}


const ACTION_TABLES: Record<string, { table: string; select: string }> = {
  projects_list: { table: "projects", select: "id,name,description,status,created_at,updated_at" },
  tasks_list: { table: "tasks", select: "id,project_id,title,description,status,priority,due_at,completed_at,created_at,updated_at" },
  research_list: { table: "research_runs", select: "id,title,research_question,market_scope,status,summary,created_at,updated_at" },
  products_list: { table: "products", select: "id,research_run_id,name,summary,target_customer,customer_problem,proposed_solution,product_type,outline,price_amount,price_currency,status,validation_notes,created_at,updated_at" },
  partners_list: { table: "partner_candidates", select: "id,name,platform,profile_url,niche,follower_count,average_views,business_email,has_competing_offer,score_components,total_score,recommendation,evidence,due_diligence,status,created_at,updated_at" },
  leads_list: { table: "leads", select: "id,name,organisation,email,website,source,source_url,customer_problem,fit_score,stage,do_not_contact,notes,last_contacted_at,created_at,updated_at" },
  offers_list: { table: "offers", select: "id,product_id,name,target_customer,promised_outcome,deliverables,exclusions,price_amount,price_currency,delivery_cost,payment_fee_percent,partner_share_percent,status,assumptions,created_at,updated_at" }
};

function encodeFilter(value: string): string {
  return encodeURIComponent(value);
}

function ownerQuery(table: string, select: string, userId: string, limit = 40): string {
  const query = new URLSearchParams({
    select,
    user_id: "eq." + userId,
    order: "created_at.desc",
    limit: String(limit)
  });
  return "/rest/v1/" + table + "?" + query.toString();
}

async function readOwnerTable(
  rest: WorkflowWorkerRest,
  table: string,
  select: string,
  userId: string,
  limit = 40
): Promise<WorkflowWorkerRow[]> {
  const rows = await rest(ownerQuery(table, select, userId, limit)) as WorkflowWorkerRow[];
  if (!Array.isArray(rows)) throw new Error("WORKFLOW_READ_INVALID_RESPONSE:" + table);
  return rows;
}

async function collectWorkspaceSnapshot(
  rest: WorkflowWorkerRest,
  userId: string
): Promise<WorkflowWorkerRow> {
  const moduleSpecs: Array<[string, string, string]> = [
    ["projects", "projects", ACTION_TABLES.projects_list.select],
    ["tasks", "tasks", ACTION_TABLES.tasks_list.select],
    ["jobs", "jobs", "id,job_type,status,run_after,last_error,created_at,updated_at"],
    ["research", "research_runs", ACTION_TABLES.research_list.select],
    ["products", "products", ACTION_TABLES.products_list.select],
    ["partners", "partner_candidates", ACTION_TABLES.partners_list.select],
    ["leads", "leads", ACTION_TABLES.leads_list.select],
    ["offers", "offers", ACTION_TABLES.offers_list.select],
    ["outreach_campaigns", "outreach_campaigns", "id,name,objective,status,approval_status,max_recipients,initial_send_enabled,followups_enabled,created_at,updated_at"],
    ["marketing_assets", "marketing_assets", "id,title,status,asset_type,created_at,updated_at"],
    ["creative_briefs", "creative_briefs", "id,title,status,brief,created_at,updated_at"],
    ["customer_cases", "customer_support_cases", "id,subject,status,priority,created_at,updated_at"]
  ];

  const entries = await Promise.all(moduleSpecs.map(async ([key, table, select]) => {
    try {
      const rows = await readOwnerTable(rest, table, select, userId, 10);
      return [key, { status: "available", count: rows.length, possibly_truncated: rows.length === 10, records: rows }] as const;
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 240) : "Unknown module read error";
      return [key, { status: "unavailable", error: message, records: [] }] as const;
    }
  }));
  const result = Object.fromEntries(entries) as WorkflowWorkerRow;
  const projectModule = result.projects as WorkflowWorkerRow | undefined;
  const projectRows = Array.isArray(projectModule?.records) ? projectModule.records as WorkflowWorkerRow[] : [];
  const learningRows = projectRows.filter(row => typeof row.name === "string" && row.name.toLowerCase().startsWith("learning"));
  result.learning = { status: projectModule?.status ?? "unavailable", count: learningRows.length, possibly_truncated: projectModule?.possibly_truncated === true, records: learningRows, derived_from: "projects" };
  const snapshot = {
    generated_at: new Date().toISOString(),
    owner_scope: "authenticated workflow owner",
    modules: result,
    unavailable_modules: [...entries.filter(([, value]) => value.status === "unavailable").map(([key]) => key), ...(projectModule?.status === "unavailable" ? ["learning"] : [])],
    note: "Empty records do not prove a module is unused. Classification of test/demo records requires evidence and must not rely on title alone."
  } as WorkflowWorkerRow;
  const modules = snapshot.modules as WorkflowWorkerRow;
  while (JSON.stringify(snapshot).length > 15000) {
    const largest = Object.entries(modules)
      .filter(([, value]) => value && typeof value === "object" && Array.isArray((value as WorkflowWorkerRow).records) && ((value as WorkflowWorkerRow).records as unknown[]).length > 0)
      .sort((left, right) => (((right[1] as WorkflowWorkerRow).records as unknown[]).length) - (((left[1] as WorkflowWorkerRow).records as unknown[]).length))[0];
    if (!largest) throw new Error("WORKFLOW_SNAPSHOT_EXCEEDS_SAFE_SIZE");
    const module = largest[1] as WorkflowWorkerRow;
    (module.records as unknown[]).pop();
    module.returned_count = (module.records as unknown[]).length;
    module.possibly_truncated = true;
  }
  return snapshot;
}

async function collectActionResult(
  rest: WorkflowWorkerRest,
  action: string,
  userId: string
): Promise<WorkflowWorkerRow> {
  if (!READ_ONLY_ACTIONS.has(action)) throw new Error("WORKFLOW_ACTION_NOT_ALLOWLISTED");
  if (action === "workspace_snapshot") return collectWorkspaceSnapshot(rest, userId);
  const mapping = ACTION_TABLES[action];
  if (!mapping) throw new Error("WORKFLOW_ACTION_NOT_IMPLEMENTED");
  const records = await readOwnerTable(rest, mapping.table, mapping.select, userId, 100);
  return { action, count: records.length, possibly_truncated: records.length === 100, records };
}

async function recordBackendEvent(
  rest: WorkflowWorkerRest,
  userId: string,
  step: WorkflowWorkerRow,
  eventType: string,
  severity: "info" | "success" | "warning" | "error",
  detail: string
): Promise<void> {
  try {
    await rest("/rest/v1/operation_events", "POST", {
      user_id: userId,
      job_id: null,
      approval_request_id: null,
      event_type: eventType,
      severity,
      title: "Backend workflow " + eventType.replace(/^workflow_step_/, "").replace(/_/g, " "),
      detail,
      data: {
        workflow_id: step.workflow_id,
        workflow_step_id: step.id,
        action_name: step.action_name,
        attempt: step.attempt_count,
        source: "durable_workflow_worker"
      }
    }, "return=minimal");
  } catch {
    // Telemetry is best-effort and must never weaken workflow authorization or verification.
  }
}

function isTransientWorkflowError(message: string): boolean {
  return /(?:\b429\b|\b5\d\d\b|timeout|timed out|network|fetch failed|connection reset|temporarily unavailable)/i.test(message);
}

async function finishStep(
  rest: WorkflowWorkerRest,
  step: WorkflowWorkerRow,
  outcome: "completed" | "blocked" | "failed" | "retry",
  result: WorkflowWorkerRow,
  evidence: WorkflowWorkerRow,
  error: string | null = null
): Promise<boolean> {
  const finished = await rest("/rest/v1/rpc/gigo_finish_workflow_step", "POST", {
    p_step_id: step.id,
    p_lease_token: step.lease_token,
    p_outcome: outcome,
    p_result: result,
    p_evidence: evidence,
    p_error: error,
    p_retry_delay_seconds: 300
  });
  return finished === true;
}

/**
 * Executes one leased, allowlisted internal workflow step. Plans never grant
 * permission: pause and policies are re-read; audit persists before access;
 * writes use idempotent state assignments and exact owner-scoped readback.
 */
export async function runOneReadOnlyWorkflowStep(deps: WorkflowWorkerDeps): Promise<{
  claimed: boolean;
  outcome?: string;
  step_id?: string;
}> {
  const { serviceRest: rest, sha256Hex } = deps;
  const claimed = await rest("/rest/v1/rpc/gigo_claim_workflow_step", "POST", { p_lease_seconds: 120 }) as WorkflowWorkerRow[];
  if (!Array.isArray(claimed) || claimed.length === 0) return { claimed: false };
  const step = claimed[0];
  const userId = typeof step.user_id === "string" ? step.user_id : "";
  const action = typeof step.action_name === "string" ? step.action_name : "";
  const stepId = typeof step.id === "string" ? step.id : undefined;
  if (!userId || !stepId || typeof step.lease_token !== "string") {
    return { claimed: true, outcome: "invalid_claim" };
  }

  await recordBackendEvent(rest, userId, step, "workflow_step_claimed", "info", "A durable backend worker claimed this step with a lease.");

  const now = (deps.now ?? (() => new Date()))();
  const idempotencyKey = "workflow-step:" + stepId + ":attempt:" + String(step.attempt_count ?? 0);
  const intentHash = await sha256Hex(JSON.stringify({
    workflow_id: step.workflow_id,
    step_id: stepId,
    action,
    input: step.input ?? {}
  }));

  let pauseRows: WorkflowWorkerRow[];
  let policies: WorkflowWorkerRow[];
  let internalPolicies: WorkflowWorkerRow[];
  try {
    [pauseRows, policies, internalPolicies] = await Promise.all([
      rest("/rest/v1/autonomy_control_state?select=is_paused&user_id=eq." + encodeFilter(userId) + "&limit=1") as Promise<WorkflowWorkerRow[]>,
      rest("/rest/v1/autonomy_policies?select=enabled,require_approval,policy_version&user_id=eq." + encodeFilter(userId) + "&scope=eq.observe&limit=1") as Promise<WorkflowWorkerRow[]>,
      rest("/rest/v1/autonomy_policies?select=enabled,require_approval,policy_version&user_id=eq." + encodeFilter(userId) + "&scope=eq.internal_execute&limit=1") as Promise<WorkflowWorkerRow[]>
    ]);
  } catch (error) {
    const message = (error instanceof Error ? error.message : "WORKFLOW_POLICY_PREFLIGHT_FAILED").slice(0, 900);
    const transient = isTransientWorkflowError(message);
    const finished = await finishStep(rest, step, transient ? "retry" : "blocked", {}, {
      preflight_complete: false, retryable: transient, fail_closed: true
    }, message);
    await recordBackendEvent(rest, userId, step, finished ? (transient ? "workflow_step_retry_scheduled" : "workflow_step_blocked") : "workflow_step_lease_lost", transient ? "warning" : "error", transient ? "Policy preflight was temporarily unavailable; retry was scheduled." : "Policy preflight failed closed before workspace data access.");
    return { claimed: true, outcome: finished ? (transient ? "retry_scheduled" : "blocked_preflight_failed") : "stale_lease", step_id: stepId };
  }
  const pause = Array.isArray(pauseRows) && pauseRows.length === 1 ? pauseRows[0] : null;
  const policy = Array.isArray(policies) && policies.length === 1 ? policies[0] : null;
  const internalPolicy = Array.isArray(internalPolicies) && internalPolicies.length === 1 ? internalPolicies[0] : null;
  const input = step.input && typeof step.input === "object" && !Array.isArray(step.input) ? step.input as WorkflowWorkerRow : null;
  const isObserve = READ_ONLY_ACTIONS.has(action);
  const isInternal = INTERNAL_ACTIONS.has(action);
  const actionInputError = isObserve ? (input && Object.keys(input).length === 0 ? null : "WORKFLOW_INPUT_NOT_SUPPORTED") : validateInternalInput(action, input);
  const actionClassMatches = isObserve ? step.action_class === "observe" : isInternal && step.action_class === "internal_execute";
  const requiredPolicy = isInternal ? internalPolicy : policy;
  const permitted = Boolean((isObserve || isInternal) && actionClassMatches && actionInputError === null && pause?.is_paused === false && policy?.enabled === true && policy?.require_approval === false && requiredPolicy?.enabled === true && requiredPolicy?.require_approval === false);
  const reason = !(isObserve || isInternal) ? "WORKFLOW_ACTION_DENIED"
    : !actionClassMatches ? "WORKFLOW_ACTION_CLASS_DENIED"
    : actionInputError ? actionInputError
    : !pause || pause.is_paused !== false ? "AUTONOMY_PAUSED_OR_UNINITIALIZED"
    : !policy || policy.enabled !== true || policy.require_approval !== false ? "OBSERVE_POLICY_DISABLED_OR_REQUIRES_APPROVAL"
    : !requiredPolicy || requiredPolicy.enabled !== true ? (isInternal ? "INTERNAL_EXECUTE_POLICY_DISABLED_OR_MISSING" : "OBSERVE_POLICY_DISABLED_OR_MISSING")
    : requiredPolicy.require_approval !== false ? (isInternal ? "INTERNAL_EXECUTE_POLICY_REQUIRES_APPROVAL" : "OBSERVE_POLICY_REQUIRES_APPROVAL")
    : isInternal ? "CURRENT_INTERNAL_EXECUTE_POLICY_ALLOWED" : "CURRENT_OBSERVE_POLICY_ALLOWED";

  let audit = false;
  let auditError = "";
  try {
    await rest("/rest/v1/autonomy_audit_events", "POST", {
    user_id: userId,
    tool_name: "workflow:" + action,
    action_class: INTERNAL_ACTIONS.has(action) ? "internal_execute" : "observe",
    decision: permitted ? "allowed" : reason === "AUTONOMY_PAUSED_OR_UNINITIALIZED" ? "paused" : "denied",
    reason_code: reason,
    policy_version: typeof (INTERNAL_ACTIONS.has(action) ? internalPolicy?.policy_version : policy?.policy_version) === "number" ? (INTERNAL_ACTIONS.has(action) ? internalPolicy?.policy_version : policy?.policy_version) as number : null,
    target_ref: "workflow:" + String(step.workflow_id) + "/step:" + stepId,
    intent_sha256: intentHash,
    idempotency_key: idempotencyKey,
    result_summary: permitted ? (INTERNAL_ACTIONS.has(action) ? "Internal task status mutation authorized. Exact owner-scoped readback is required before lease-fenced completion." : "Read-only workflow step authorized. Result SHA-256 and verification evidence are stored on the step only after lease-fenced completion.") : "Workflow step blocked before data access."

    }, "return=minimal");
    audit = true;
  } catch (error) {
    auditError = (error instanceof Error ? error.message : "AUTONOMY_AUDIT_WRITE_FAILED").slice(0, 900);
  }

  if (!audit) {
    const transient = isTransientWorkflowError(auditError);
    const finished = await finishStep(rest, step, transient ? "retry" : "blocked", {}, {
      audit_written: false, retryable: transient, fail_closed: true
    }, auditError || "AUTONOMY_AUDIT_WRITE_FAILED");
    await recordBackendEvent(rest, userId, step, finished ? (transient ? "workflow_step_retry_scheduled" : "workflow_step_blocked") : "workflow_step_lease_lost", transient ? "warning" : "error", "The required pre-execution audit could not be persisted; the step did not access workspace data.");
    return { claimed: true, outcome: finished ? (transient ? "retry_scheduled" : "blocked_audit_unavailable") : "stale_lease", step_id: stepId };
  }
  if (!permitted) {
    const finished = await finishStep(rest, step, "blocked", {}, { audit_written: true, reason_code: reason }, reason);
    await recordBackendEvent(rest, userId, step, finished ? "workflow_step_blocked" : "workflow_step_lease_lost", "warning", "Current owner policy blocked this step before data access.");
    return { claimed: true, outcome: finished ? "blocked_by_policy" : "stale_lease", step_id: stepId };
  }
  await recordBackendEvent(rest, userId, step, "workflow_step_authorized", "info", "Current owner policy and pre-execution audit passed; backend action is starting.");

  try {
    const data = INTERNAL_ACTIONS.has(action) ? await updateTaskStatusAndVerify(rest, userId, input!, now) : await collectActionResult(rest, action, userId);
    const serialized = JSON.stringify(data);
    if (serialized.length > 18000) throw new Error("WORKFLOW_RESULT_EXCEEDS_SAFE_SIZE");
    const evidence: WorkflowWorkerRow = {
      action,
      owner_id: userId,
      observed_at: now.toISOString(),
      policy_version: (INTERNAL_ACTIONS.has(action) ? internalPolicy?.policy_version : policy?.policy_version) ?? null,
      audit_idempotency_key: idempotencyKey,
      record_count: action === "workspace_snapshot" ? undefined : (Array.isArray(data.records) ? data.records.length : 0),
      result_sha256: await sha256Hex(serialized),
      verification: INTERNAL_ACTIONS.has(action) ? "write_applied_and_exact_owner_scoped_readback_matched" : "read_completed_and_result_serialized"
    };
    const finished = await finishStep(rest, step, "completed", data, evidence);
    if (!finished) {
      await recordBackendEvent(rest, userId, step, "workflow_step_lease_lost", "warning", "The action completed but its lease was no longer current; the worker did not report completion.");
      return { claimed: true, outcome: INTERNAL_ACTIONS.has(action) ? "stale_lease_after_write_readback" : "stale_lease_after_read", step_id: stepId };
    }
    await recordBackendEvent(rest, userId, step, "workflow_step_completed", "success", "Backend action completed and its result was persisted with verification evidence.");
    return { claimed: true, outcome: "completed", step_id: stepId };
  } catch (error) {
    const message = (error instanceof Error ? error.message : "WORKFLOW_STEP_EXECUTION_FAILED").slice(0, 900);
    // Retry only failures that may clear without changing the workflow plan.
    // Validation, unsupported-result and size errors remain terminal.
    const transient = isTransientWorkflowError(message);
    const finished = await finishStep(
      rest,
      step,
      transient ? "retry" : "failed",
      {},
      { audit_written: true, retryable: transient },
      message
    );
    await recordBackendEvent(rest, userId, step, finished ? (transient ? "workflow_step_retry_scheduled" : "workflow_step_failed") : "workflow_step_lease_lost", transient ? "warning" : "error", transient ? "A transient backend failure was recorded and a bounded retry was scheduled." : "The backend action failed; inspect the durable step record for its diagnostic.");
    return {
      claimed: true,
      outcome: finished ? (transient ? "retry_scheduled" : "failed") : "stale_lease",
      step_id: stepId
    };
  }
}
