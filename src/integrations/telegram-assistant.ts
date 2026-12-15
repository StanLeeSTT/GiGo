import { callAIModel, type ProviderEnv, type ProviderResult } from "../assistant/providers.ts";

type Row = Record<string, unknown>;
type ToolCall = { id?: string; type?: string; function?: { name?: string; arguments?: string } };
type OwnerRows = (table: string, select: string, ownerId: string, limit?: number) => Promise<Row[]>;
type ModelCaller = (env: ProviderEnv, messages: Row[], tools: unknown[], withTools: boolean) => Promise<ProviderResult>;

const TELEGRAM_READ_TOOLS = [
  { type: "function", function: { name: "workspace_projects_list", description: "Read the owner's projects and their current status. Read-only.", parameters: { type: "object", properties: {}, additionalProperties: false } } },
  { type: "function", function: { name: "workspace_tasks_list", description: "Read the owner's tasks, priorities, due dates and statuses. Read-only.", parameters: { type: "object", properties: { status: { type: "string", enum: ["todo", "in_progress", "blocked", "done", "cancelled"] } }, additionalProperties: false } } },
  { type: "function", function: { name: "workspace_jobs_list", description: "Read the owner's durable job queue and current statuses. Pending does not mean running. Read-only.", parameters: { type: "object", properties: { status: { type: "string", enum: ["pending", "processing", "completed", "failed", "paused", "waiting_for_quota", "waiting_for_worker", "awaiting_approval", "cancelled"] } }, additionalProperties: false } } },
  { type: "function", function: { name: "workspace_research_list", description: "Read the owner's saved research briefs and evidence review state. Read-only.", parameters: { type: "object", properties: {}, additionalProperties: false } } },
  { type: "function", function: { name: "workspace_products_list", description: "Read the owner's Product Studio drafts and current status. Read-only.", parameters: { type: "object", properties: {}, additionalProperties: false } } },
    "workspace_partner_candidates_list",
  { type: "function", function: { name: "workspace_partner_candidates_list", description: "Read saved partner and creator candidates, their recorded metrics, evidence, scores and review status. This does not discover new creators or verify external profiles. Read-only.", parameters: { type: "object", properties: {}, additionalProperties: false } } },
  { type: "function", function: { name: "workspace_analytics_snapshot", description: "Read aggregate counts for the owner's projects, tasks, jobs, research briefs and products. Does not infer revenue or profit. Read-only.", parameters: { type: "object", properties: {}, additionalProperties: false } } }
];

const READ_ONLY_TABLES: Record<string, { table: string; select: string }> = {
  workspace_projects_list: { table: "projects", select: "id,name,description,status,created_at,updated_at" },
  workspace_tasks_list: { table: "tasks", select: "id,project_id,title,description,status,priority,due_at,completed_at,created_at,updated_at" },
  workspace_jobs_list: { table: "jobs", select: "id,job_type,status,attempts,run_after,started_at,finished_at,created_at,updated_at" },
  workspace_research_list: { table: "research_runs", select: "id,title,research_question,market_scope,status,summary,created_at,updated_at" },
  workspace_partner_candidates_list: { table: "partner_candidates", select: "id,name,platform,profile_url,niche,follower_count,average_views,business_email,has_competing_offer,score_components,total_score,recommendation,evidence,due_diligence,status,created_at,updated_at" },
  workspace_products_list: { table: "products", select: "id,name,summary,product_type,status,price_amount,price_currency,created_at,updated_at" }
};

function isRecord(value: unknown): value is Row {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function serializeToolResult(value: Row): string {
  const serialized = JSON.stringify(value);
  if (serialized.length <= 12000) return serialized;
  return JSON.stringify({ truncated: true, preview: serialized.slice(0, 9000), note: "The owner-scoped result was shortened to fit the Telegram assistant context." });
}

async function executeReadTool(name: string, args: Row, ownerId: string, loadOwnerRows: OwnerRows): Promise<Row> {
  if (name === "workspace_analytics_snapshot") {
    const tables = await Promise.all([
      loadOwnerRows("projects", "id,status", ownerId, 100),
      loadOwnerRows("tasks", "id,status,priority,due_at", ownerId, 200),
      loadOwnerRows("jobs", "id,status,job_type", ownerId, 100),
      loadOwnerRows("research_runs", "id,status", ownerId, 100),
      loadOwnerRows("products", "id,status", ownerId, 100)
    ]);
    const countBy = (rows: Row[]) => rows.reduce((counts: Record<string, number>, row) => {
      const status = String(row.status ?? "unknown");
      counts[status] = (counts[status] ?? 0) + 1;
      return counts;
    }, {});
    return {
      projects: { returned_records: tables[0].length, by_status: countBy(tables[0]) },
      tasks: { returned_records: tables[1].length, by_status: countBy(tables[1]), overdue: tables[1].filter(row => {
        const due = typeof row.due_at === "string" ? Date.parse(row.due_at) : NaN;
        return Number.isFinite(due) && due < Date.now() && row.status !== "done" && row.status !== "cancelled";
      }).length },
      jobs: { returned_records: tables[2].length, by_status: countBy(tables[2]) },
      research_briefs: { returned_records: tables[3].length, by_status: countBy(tables[3]) },
      products: { returned_records: tables[4].length, by_status: countBy(tables[4]) },
      limits: { projects: 100, tasks: 200, jobs: 100, research_briefs: 100, products: 100 },
      note: "Counts reflect owner-scoped records returned within the stated caps. If a collection reaches its cap, its count may be incomplete. These metrics do not represent revenue or profit."
    };
  }
  const definition = READ_ONLY_TABLES[name];
  if (!definition) return { error: "This action is not available in Telegram. Only owner-scoped read-only workspace tools are enabled." };
  const limit = name === "workspace_tasks_list" ? 200 : 30;
  const rows = await loadOwnerRows(definition.table, definition.select, ownerId, limit);
  const bounded = { returned_records: rows.length, limit, may_be_truncated: rows.length >= limit };
  if (name === "workspace_tasks_list" && args.status !== undefined) {
    if (typeof args.status !== "string" || !["todo", "in_progress", "blocked", "done", "cancelled"].includes(args.status)) return { error: "Invalid task status filter." };
    const tasks = rows.filter(row => row.status === args.status);
    return { tasks, returned_records: tasks.length, scanned_records: rows.length, limit, may_be_truncated: rows.length >= limit };
  }
  if (name === "workspace_jobs_list" && args.status !== undefined) {
    if (typeof args.status !== "string" || !["pending", "processing", "completed", "failed", "paused", "waiting_for_quota", "waiting_for_worker", "awaiting_approval", "cancelled"].includes(args.status)) return { error: "Invalid job status filter." };
    const jobs = rows.filter(row => row.status === args.status);
    return { jobs, returned_records: jobs.length, scanned_records: rows.length, limit, may_be_truncated: rows.length >= limit, note: "Queue state only; pending does not mean execution has started." };
  }
  const key = name === "workspace_partner_candidates_list" ? "partner_candidates" : name.replace("workspace_", "").replace("_list", "");
  return { [key]: rows, ...bounded };
}

export interface TelegramAssistantUsage {
  provider: string;
  model: string;
  keyId: string;
  usage: unknown;
}

export interface TelegramAssistantTurnResult {
  reply: string;
  usageEvents: TelegramAssistantUsage[];
  toolActivity: Array<{ name: string; status: "completed" | "failed" }>;
}

export async function runTelegramAssistantTurn(
  env: ProviderEnv,
  messages: Row[],
  ownerId: string,
  loadOwnerRows: OwnerRows,
  callModel: ModelCaller = callAIModel
): Promise<TelegramAssistantTurnResult> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ownerId)) {
    throw new Error("Telegram owner identity is invalid.");
  }
  const usageEvents: TelegramAssistantUsage[] = [];
  const toolActivity: TelegramAssistantTurnResult["toolActivity"] = [];
  let finalAnswer = "";
  for (let round = 0; round < 3; round++) {
    const result = await callModel(env, messages, TELEGRAM_READ_TOOLS, true);
    usageEvents.push({ provider: result.provider, model: result.model, keyId: result.keyId, usage: result.usage });
    const calls = Array.isArray(result.message.tool_calls) ? result.message.tool_calls as ToolCall[] : [];
    if (!calls.length) {
      finalAnswer = typeof result.message.content === "string" ? result.message.content.trim() : "";
      break;
    }
    const normalizedCalls = calls.map((call, index) => ({ ...call, id: typeof call.id === "string" ? call.id : "telegram_tool_" + round + "_" + index }));
    messages.push({ role: "assistant", content: result.message.content ?? null, tool_calls: normalizedCalls });
    for (const call of normalizedCalls.slice(0, 3)) {
      const id = typeof call.id === "string" ? call.id : "telegram_tool_" + round + "_" + messages.length;
      const name = typeof call.function?.name === "string" ? call.function.name : "";
      let args: Row = {};
      try {
        const parsed: unknown = JSON.parse(call.function?.arguments ?? "{}");
        if (!isRecord(parsed)) throw new Error();
        args = parsed;
      } catch {
        messages.push({ role: "tool", tool_call_id: id, content: JSON.stringify({ error: "Tool arguments must be a JSON object." }) });
        toolActivity.push({ name: name || "unknown_tool", status: "failed" });
        continue;
      }
      try {
        const toolResult = await executeReadTool(name, args, ownerId, loadOwnerRows);
        messages.push({ role: "tool", tool_call_id: id, content: serializeToolResult(toolResult) });
        toolActivity.push({ name, status: "error" in toolResult ? "failed" : "completed" });
      } catch {
        messages.push({ role: "tool", tool_call_id: id, content: JSON.stringify({ error: "The owner-scoped read failed. No workspace data was changed." }) });
        toolActivity.push({ name: name || "unknown_tool", status: "failed" });
      }
    }
    for (const call of normalizedCalls.slice(3)) {
      const id = String(call.id);
      messages.push({ role: "tool", tool_call_id: id, content: JSON.stringify({ error: "Telegram allows at most three read operations in one assistant round. Review the available results before continuing." }) });
      toolActivity.push({ name: call.function?.name || "unknown_tool", status: "failed" });
    }
  }
  if (!finalAnswer) {
    const finalResult = await callModel(env, messages, [], false);
    usageEvents.push({ provider: finalResult.provider, model: finalResult.model, keyId: finalResult.keyId, usage: finalResult.usage });
    finalAnswer = typeof finalResult.message.content === "string" ? finalResult.message.content.trim() : "";
  }
  if (!finalAnswer) throw new Error("The AI provider returned an empty Telegram reply.");
  return { reply: finalAnswer, usageEvents, toolActivity };
}

export function getTelegramReadOnlyToolNames(): string[] {
  return TELEGRAM_READ_TOOLS.map(tool => tool.function.name);
}
