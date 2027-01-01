import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const runtime = readFileSync(new URL("../src/assistant/runtime.ts", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
const page = readFileSync(new URL("../public/assistant.html", import.meta.url), "utf8");
const client = readFileSync(new URL("../public/assistant.js", import.meta.url), "utf8");
const styles = readFileSync(new URL("../public/styles.css", import.meta.url), "utf8");

test("assistant runtime emits real tool start and finish events around execution", () => {
  assert.match(runtime, /type AssistantProgressCallback/);
  assert.match(runtime, /type: "tool_started"/);
  assert.match(runtime, /type: "tool_finished"/);
  assert.match(runtime, /type: "tool_skipped"/);
  assert.match(runtime, /emitAssistantProgress\(onProgress/);
  assert.match(runtime, /Live UI telemetry must never interrupt tool execution/);
});

test("live stream endpoint is authenticated and emits server-sent events", () => {
  assert.match(worker, /\/api\/v1\/assistant\/chat\/stream/);
  assert.match(worker, /verifiedUserId\(token, env\)/);
  assert.match(worker, /text\/event-stream/);
  assert.match(worker, /handleAssistantChat\(request, env, token, sendEvent\)/);
  assert.match(worker, /type: "final"/);
});

test("assistant UI presents the module map and live execution panel", () => {
  assert.match(page, /id="module-map"/);
  assert.match(page, /id="module-preview-frame"/);
  assert.match(page, /data-workspace-module="Research"/);
  assert.match(page, /data-workspace-module="Operations"/);
  assert.match(page, /id="execution-current"/);
  assert.match(page, /id="tool-activity"/);
  assert.match(page, /id="workflow-timeline"/);
  assert.match(page, /LIVE WORKFLOW TRACE/);
});

test("assistant client consumes streamed events instead of waiting for a final tool summary", () => {
  assert.match(client, /\/api\/v1\/assistant\/chat\/stream/);
  assert.match(client, /response\.body\.getReader\(\)/);
  assert.match(client, /handleExecutionEvent\(event\)/);
  assert.match(client, /tool_started/);
  assert.match(client, /tool_finished/);
  assert.match(client, /addWorkflowStep/);
  assert.ok(client.includes('event.status==="completed"?"completed":"failed"'));
  assert.ok(styles.includes("backdrop-filter:blur(22px)"));
  assert.ok(styles.includes(".workflow-step.is-failed"));
});

test("live workspace layout is compact and responsive", () => {
  assert.match(styles, /\.assistant-hero-compact/);
  assert.match(styles, /\.assistant-layout/);
  assert.match(styles, /\.module-node\.is-active/);
  assert.match(styles, /@media\(max-width:820px\)/);
});

test("Assistant task creation uses stable persisted tool identity and atomic idempotent RPC", () => {
  assert.match(runtime, /async function taskCreateIdempotencyKey/);
  assert.match(runtime, /gigo-task-create:v1:/);
  assert.match(runtime, /requestIdentity/);
  assert.match(runtime, /gigo_get_or_create_assistant_message/);
  assert.match(client, /const requestId=crypto\.randomUUID\(\)/);
  assert.match(client, /request_id:requestId/);
  assert.match(runtime, /crypto\.subtle\.digest\("SHA-256"/);
  assert.match(runtime, /gigo_create_task/);
  assert.match(runtime, /already_exists: alreadyExists/);
  assert.match(runtime, /tasks_get/);
  assert.match(runtime, /round-\$\{round\}-call-\$\{callIndex\}/);
  assert.doesNotMatch(runtime, /\/rest\/v1\/tasks\?select=id,project_id,title,description,status,priority,due_at,created_at", "POST"/);
});

test("task idempotency migration is owner scoped, conflict safe and does not elevate RPC privileges", () => {
  const migration = readFileSync(new URL("../supabase/migrations/0070_task_create_idempotency.sql", import.meta.url), "utf8");
  assert.match(migration, /assistant_messages_user_request_id_uidx/);
  assert.match(migration, /gigo_get_or_create_assistant_message/);
  assert.match(migration, /metadata->>'request_id'/);
  assert.match(migration, /unique index if not exists tasks_user_idempotency_key_uidx/);
  assert.match(migration, /on public\.tasks\(user_id, idempotency_key\)/);
  assert.match(migration, /security invoker/);
  assert.match(migration, /auth\.uid\(\)/);
  assert.match(migration, /on conflict \(user_id, idempotency_key\)/);
  assert.match(migration, /idempotency_payload is distinct from normalized_payload/);
  assert.match(migration, /from anon/);
  assert.match(migration, /to authenticated/);
  assert.match(migration, /project not found in the authenticated owner workspace/);
});
