import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const runtime = readFileSync(new URL("../src/assistant/runtime.ts", import.meta.url), "utf8");
const registry = readFileSync(new URL("../src/assistant/registry.ts", import.meta.url), "utf8");
const autonomy = readFileSync(new URL("../src/assistant/autonomy.ts", import.meta.url), "utf8");

function registryEntries() {
  return registry.split("\n").flatMap((line) => {
    const match = line.match(/id:"([^"]+)".*state:"(available|planned)"/);
    return match ? [{ id: match[1], state: match[2] }] : [];
  });
}

function runtimeToolNames() {
  const lines = runtime.split("\n").filter((line) => line.includes('function: { name: "'));
  return lines.map((line) => line.match(/function: \{ name: "([^"]+)"/)?.[1]).filter(Boolean);
}

test("jobs_get is a read-only owner-scoped report retrieval tool", () => {
  assert.match(registry, /id:"jobs\.get".*state:"available".*approval:"none"/);
  assert.match(runtime, /name: "jobs_get".*Read one of the owner durable GiGo jobs by ID, including its persisted report/);
  assert.match(runtime, /if \(name === "jobs_get"\)[\s\S]*?validUuid\(args\.id\)/);
  assert.match(runtime, /jobs\?id=eq\." \+ encodeURIComponent\(String\(args\.id\)\)/);
  assert.match(runtime, /report: typeof progress\.result === "string" \? progress\.result\.slice\(0, 14000\) : null/);
});

test("workspace_snapshot is a read-only consolidated owner-scoped module inventory", () => {
  assert.match(registry, /id:"workspace\.snapshot".*state:"available".*approval:"none"/);
  assert.match(runtime, /name: "workspace_snapshot".*bounded, consolidated owner-scoped snapshot/);
  assert.match(runtime, /if \(name === "workspace_snapshot"\)/);
  assert.match(runtime, /"partner_candidates"/);
  assert.match(runtime, /"customer_support_cases"/);
  assert.match(runtime, /"outreach_campaigns"/);
  assert.match(runtime, /"creative_briefs"/);
  assert.match(runtime, /possibly_truncated: safeRows\.length === 40/);
  assert.match(runtime, /status: "unavailable", error:/);
  assert.match(runtime, /Classification note|Records are not automatically classified as test or real business work/);
  assert.match(autonomy, /workspace_snapshot: "observe"/);
});

test("every available assistant capability maps to one real runtime tool", () => {
  const entries = registryEntries();
  const available = entries.filter((entry) => entry.state === "available");
  const names = runtimeToolNames();
  const expected = available.map((entry) => entry.id.replaceAll(".", "_")).sort();

  assert.equal(new Set(entries.map((entry) => entry.id)).size, entries.length, "registry IDs must be unique");
  assert.deepEqual(expected, [...names].sort(), "available registry entries and model-exposed runtime tools must match exactly");

  const executeToolStart = runtime.indexOf("async function executeTool");
  const gateStart = runtime.indexOf("async function durableAutonomyGate");
  assert.ok(executeToolStart >= 0 && gateStart > executeToolStart, "tool execution dispatcher must exist");
  const dispatcher = runtime.slice(executeToolStart, gateStart);

  for (const name of names) {
    assert.ok(dispatcher.includes(`if (name === "${name}")`), `runtime tool ${name} must have an execution handler`);
  }
});


test("assistant can retrieve owner-private research documents and exact extracted passages", () => {
  assert.match(registry, /id:"research\.documents_list".*state:"available".*approval:"none"/);
  assert.match(registry, /id:"research\.document_passages_list".*state:"available".*approval:"none"/);
  assert.match(runtime, /name: "research_documents_list".*List owner-private uploaded documents/);
  assert.match(runtime, /name: "research_document_passages_list".*Read exact owner-private evidence passages/);
  assert.match(runtime, /if \(name === "research_documents_list"\)[\s\S]*?research_documents\?/);
  assert.match(runtime, /if \(name === "research_document_passages_list"\)[\s\S]*?research_evidence_passages\?/);
  assert.match(runtime, /review_status,reviewer_note/);
  assert.match(runtime, /claim verification/);
  assert.match(autonomy, /research_documents_list: "observe"/);
  assert.match(autonomy, /research_document_passages_list: "observe"/);
});
test("planned external capabilities are not advertised as callable runtime tools", () => {
  const planned = registryEntries().filter((entry) => entry.state === "planned");
  const names = new Set(runtimeToolNames());
  for (const entry of planned) {
    assert.equal(names.has(entry.id.replaceAll(".", "_")), false, `${entry.id} must remain clearly planned`);
  }
});

test("conversation creation capability description matches the implemented runtime", () => {
  const entry = registryEntries().find((item) => item.id === "conversations.create");
  assert.ok(entry, "conversation creation must be present in the capability registry");
  assert.ok(runtime.includes('name: "conversations_create"'));
  assert.ok(runtime.includes('if (name === "conversations_create")'));
  assert.doesNotMatch(registry, /conversations\.create[^\n]*not yet callable/i);
});

test("assistant capability guidance matches the implemented document and workspace workflows", () => {
  assert.ok(runtime.includes("Private research documents support owner-private uploads and text extraction for supported plain-text, HTML, CSV and text-layer PDF files"));
  assert.ok(runtime.includes("Scanned-only PDFs still require OCR, which is not available"));
  assert.ok(runtime.includes("Internal creative briefs, customer support cases, analytics snapshots and learning plans/milestones are executable through tools"));
  assert.ok(runtime.includes("Media generation, customer messaging, outbound outreach delivery and public launch publishing are not enabled"));
  assert.doesNotMatch(runtime, /It does not currently ingest uploaded PDFs, HTML or CSV files/);
});

test("GiGo operating prompt enforces single-owner always-on and product-factory standards", () => {
  assert.ok(runtime.includes("private assistant for one configured owner only"));
  assert.ok(runtime.includes("scheduled triggers, durable queues, bounded jobs, checkpoints, retries and event-driven notifications"));
  assert.ok(runtime.includes("A cron heartbeat or queued job is not proof of completed work"));
  assert.ok(runtime.includes("a saved product brief or outline is not a finished sellable product"));
  assert.ok(runtime.includes("A 40-page guide is a possible target for substantial products, never a page-count quota"));
  assert.ok(runtime.includes("website and any approved Telegram bot must share the same configured owner identity"));
  assert.ok(runtime.includes("Deduplicate by event and date, respect quiet hours and pause settings"));
});

test("durable job tool does not claim pending jobs are already executing", () => {
  assert.match(runtime, /Queue an internal GiGo task for background execution/);
  assert.match(runtime, /pending does not mean started/);
  assert.match(runtime, /Queue state only/);
  assert.doesNotMatch(runtime, /background executor is not active yet|background runner has not been deployed/);
});

test("workflow tools are owner-scoped and the scheduled executor is explicitly feature-gated", () => {
  assert.match(registry, /id:"workflows\.list".*state:"available"/);
  assert.match(registry, /id:"workflows\.get".*state:"available"/);
  assert.match(registry, /id:"workflows\.create".*state:"available"/);
  assert.match(runtime, /name: "workflows_create".*Save a bounded multi-step internal read-only workflow plan/);
  assert.match(runtime, /gigo_create_workflow/);
  assert.match(runtime, /WORKFLOW_EXECUTOR_ENABLED === "true"/);
  assert.match(runtime, /queued_workflow_executor_disabled/);
  assert.match(runtime, /workflow_executor_disabled; queued plans are not executing/);
  assert.doesNotMatch(runtime, /worker_disabled; queued plans are not executing/);
  assert.match(runtime, /the workflow-step executor is disabled/);
  assert.match(runtime, /workflows\?select=id,name,description,status/);
  assert.match(runtime, /workflow_steps\?select=id,step_key,action_name/);
  assert.match(autonomy, /workflows_create: "draft"/);
  assert.match(autonomy, /workflows_get: "observe"/);
});


test("assistant can retrieve one exact owner-owned task for persisted-state verification", () => {
  assert.ok(registry.includes('id:"tasks.get"'));
  assert.match(runtime, /name: "tasks_get".*Read one exact task owned by the user/);
  assert.ok(runtime.includes('if (name === "tasks_get")'));
  assert.ok(runtime.includes("validUuid(args.id)"));
  assert.ok(runtime.includes("tasks?select=id,project_id,title,description,status"));
  assert.match(runtime, /Task not found in this workspace/);
  assert.match(autonomy, /tasks_get: "observe"/);
});


test("task writes immediately read back persisted state and never hide an unverified write", () => {
  const createStart = runtime.indexOf('if (name === "tasks_create")');
  const updateStart = runtime.indexOf('if (name === "tasks_update_status")');
  const createEnd = runtime.indexOf('if (name === "tasks_update_status")', createStart);
  const updateEnd = runtime.indexOf('if (name === "conversations_list")', updateStart);
  const createBlock = runtime.slice(createStart, createEnd);
  const updateBlock = runtime.slice(updateStart, updateEnd);
  assert.match(createBlock, /gigo_create_task/);
  assert.match(createBlock, /const created = isObject\(result\) && isObject\(result\.task\) \? result\.task : null/);
  assert.match(createBlock, /already_exists: alreadyExists/);
  assert.match(createBlock, /tasks\?select=id,project_id,title,description,status,priority,due_at,completed_at,created_at,updated_at&id=eq\./);
  assert.match(createBlock, /verification: verified\s*\? \{ verified: true, task \}/);
  assert.match(createBlock, /reuse the same logical operation identity/);
  assert.match(updateBlock, /const verified = Boolean\(task && task\.status === args\.status\)/);
  assert.match(updateBlock, /verification: verified\s*\? \{ verified: true, task \}/);
  assert.match(updateBlock, /Use tasks_get with this exact ID before retrying/);
});


function autonomyToolActions() {
  const match = autonomy.match(/const TOOL_ACTIONS:[\s\S]*?= \{([\s\S]*?)\n\};/);
  assert.ok(match, "autonomy tool action map must exist");
  return new Map([...match[1].matchAll(/^\s*([a-z][a-z0-9_]*): "(observe|analyse|draft|internal_execute|external_execute|financial|unknown)",?$/gm)]
    .map((item) => [item[1], item[2]]));
}

test("every available registry tool has an explicit safe autonomy classification", () => {
  const available = registryEntries().filter((entry) => entry.state === "available");
  const actions = autonomyToolActions();

  for (const entry of available) {
    const toolName = entry.id.replaceAll(".", "_");
    const action = actions.get(toolName);
    assert.ok(action, `available tool ${toolName} must have an explicit autonomy action class`);
    assert.ok(
      ["observe", "analyse", "draft", "internal_execute"].includes(action),
      `available tool ${toolName} must not be external, financial or unknown (got ${action})`
    );
  }
});

test("runtime tool definitions, handlers, registry entries and autonomy classifications stay in parity", () => {
  const available = registryEntries().filter((entry) => entry.state === "available");
  const runtimeNames = runtimeToolNames();
  const actions = autonomyToolActions();
  const availableNames = available.map((entry) => entry.id.replaceAll(".", "_"));

  assert.deepEqual([...runtimeNames].sort(), [...availableNames].sort());
  for (const name of runtimeNames) {
    assert.ok(actions.has(name), `runtime tool ${name} must be classified before it can execute`);
    assert.ok(
      ["observe", "analyse", "draft", "internal_execute"].includes(actions.get(name)),
      `runtime tool ${name} must remain within the internal action boundary`
    );
  }
});
