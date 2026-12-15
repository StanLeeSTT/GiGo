import test from "node:test";
import assert from "node:assert/strict";
import { getTelegramReadOnlyToolNames, runTelegramAssistantTurn } from "../src/integrations/telegram-assistant.ts";

const ownerId = "11111111-1111-4111-8111-111111111111";
const modelResult = (message) => ({ message, provider: "test-provider", model: "test-model", keyId: "test-key", usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } });

test("Telegram exposes only the explicit read-only workspace tool allowlist", () => {
  assert.deepEqual(getTelegramReadOnlyToolNames(), [
    "workspace_projects_list",
    "workspace_tasks_list",
    "workspace_jobs_list",
    "workspace_research_list",
    "workspace_products_list",
    "workspace_partner_candidates_list",
    "workspace_analytics_snapshot"
  ]);
  assert.ok(getTelegramReadOnlyToolNames().every(name => name.endsWith("_list") || name === "workspace_analytics_snapshot"));
});

test("Telegram assistant runs an owner-scoped read-only task query and returns the model's final answer", async () => {
  const calls = [];
  const loadOwnerRows = async (table, select, requestedOwner, limit) => {
    calls.push({ table, select, requestedOwner, limit });
    if (table === "tasks") return [
      { id: "task-1", title: "Finish GiGo", status: "todo", due_at: "2020-01-01T00:00:00Z" },
      { id: "task-2", title: "Completed task", status: "done", due_at: "2020-01-01T00:00:00Z" }
    ];
    return [];
  };
  let round = 0;
  const callModel = async (_env, messages, tools, withTools) => {
    round++;
    if (round === 1) {
      assert.equal(withTools, true);
      assert.ok(tools.some(tool => tool.function.name === "workspace_tasks_list"));
      return modelResult({ tool_calls: [{ id: "call_tasks", type: "function", function: { name: "workspace_tasks_list", arguments: JSON.stringify({ status: "todo" }) } }] });
    }
    assert.equal(withTools, true);
    const toolMessage = messages.find(message => message.role === "tool" && message.tool_call_id === "call_tasks");
    assert.ok(toolMessage);
    const result = JSON.parse(toolMessage.content);
    assert.equal(result.tasks.length, 1);
    assert.equal(result.tasks[0].id, "task-1");
    assert.equal(result.returned_records, 1);
    assert.equal(result.scanned_records, 2);
    assert.equal(result.limit, 200);
    assert.equal(result.may_be_truncated, false);
    return modelResult({ content: "You have one matching open task: Finish GiGo." });
  };
  const result = await runTelegramAssistantTurn({}, [{ role: "user", content: "What tasks are still open?" }], ownerId, loadOwnerRows, callModel);
  assert.equal(result.reply, "You have one matching open task: Finish GiGo.");
  assert.deepEqual(result.toolActivity, [{ name: "workspace_tasks_list", status: "completed" }]);
  assert.equal(result.usageEvents.length, 2);
  assert.ok(calls.every(call => call.requestedOwner === ownerId));
  assert.equal(calls[0].table, "tasks");
});

test("Telegram analytics reads only owner-scoped records and computes overdue tasks", async () => {
  const calls = [];
  const loadOwnerRows = async (table, _select, requestedOwner) => {
    calls.push({ table, requestedOwner });
    if (table === "tasks") return [
      { id: "a", status: "todo", due_at: "2020-01-01T00:00:00Z" },
      { id: "b", status: "done", due_at: "2020-01-01T00:00:00Z" }
    ];
    return table === "projects" ? [{ id: "p", status: "active" }] : [];
  };
  let round = 0;
  const callModel = async (_env, messages, _tools, withTools) => {
    round++;
    if (round === 1) return modelResult({ tool_calls: [{ id: "call_analytics", function: { name: "workspace_analytics_snapshot", arguments: "{}" } }] });
    const toolMessage = messages.find(message => message.role === "tool" && message.tool_call_id === "call_analytics");
    const snapshot = JSON.parse(toolMessage.content);
    assert.equal(snapshot.projects.returned_records, 1);
    assert.equal(snapshot.tasks.overdue, 1);
    assert.equal(snapshot.tasks.by_status.todo, 1);
    return modelResult({ content: "One task is overdue." });
  };
  const result = await runTelegramAssistantTurn({}, [], ownerId, loadOwnerRows, callModel);
  assert.equal(result.reply, "One task is overdue.");
  assert.equal(calls.length, 5);
  assert.ok(calls.every(call => call.requestedOwner === ownerId));
});

test("Telegram rejects unknown or mutating tool calls without executing them", async () => {
  let databaseReads = 0;
  let round = 0;
  const callModel = async (_env, messages) => {
    round++;
    if (round === 1) return modelResult({ tool_calls: [{ id: "call_write", function: { name: "tasks_create", arguments: JSON.stringify({ title: "Do not create" }) } }] });
    const toolMessage = messages.find(message => message.role === "tool" && message.tool_call_id === "call_write");
    assert.match(JSON.parse(toolMessage.content).error, /not available in Telegram/i);
    return modelResult({ content: "I can read workspace records here, but cannot create tasks yet." });
  };
  const result = await runTelegramAssistantTurn({}, [], ownerId, async () => { databaseReads++; return []; }, callModel);
  assert.equal(databaseReads, 0);
  assert.equal(result.toolActivity[0].status, "failed");
  assert.match(result.reply, /cannot create tasks/i);
});

test("Telegram assistant refuses an invalid owner identity before calling tools", async () => {
  let called = false;
  await assert.rejects(() => runTelegramAssistantTurn({}, [], "not-a-uuid", async () => [], async () => {
    called = true;
    return modelResult({ content: "no" });
  }), /owner identity is invalid/i);
  assert.equal(called, false);
});

test("Telegram bounds oversized read-only tool results without emitting malformed JSON", async () => {
  let round = 0;
  const callModel = async (_env, messages) => {
    round++;
    if (round === 1) return modelResult({ tool_calls: [{ type: "function", function: { name: "workspace_projects_list", arguments: "{}" } }] });
    const toolMessage = messages.find(message => message.role === "tool");
    const payload = JSON.parse(toolMessage.content);
    assert.equal(payload.truncated, true);
    assert.ok(payload.preview.length <= 9000);
    return modelResult({ content: "I found projects, with some details shortened for context." });
  };
  const result = await runTelegramAssistantTurn({}, [], ownerId, async () => [
    { id: "large", name: "Large project", description: "x".repeat(15000), status: "active" }
  ], callModel);
  assert.match(result.reply, /details shortened/i);
});

test("Telegram partner tool only reads saved candidates and preserves unknown metrics", async () => {
  let requested = null;
  let round = 0;
  const callModel = async (_env, messages, tools) => {
    round++;
    if (round === 1) {
      assert.ok(tools.some(tool => tool.function.name === "workspace_partner_candidates_list"));
      return modelResult({ tool_calls: [{ id: "partner_list", function: { name: "workspace_partner_candidates_list", arguments: "{}" } }] });
    }
    const toolMessage = messages.find(message => message.role === "tool" && message.tool_call_id === "partner_list");
    const result = JSON.parse(toolMessage.content);
    assert.equal(result.partner_candidates[0].name, "Creator Example");
    assert.equal(result.partner_candidates[0].follower_count, null);
    assert.equal(result.partner_candidates[0].average_views, null);
    assert.equal(result.partner_candidates[0].evidence[0], "https://example.com/profile");
    return modelResult({ content: "This saved candidate has no recorded audience metrics, so it is not yet qualified." });
  };
  const result = await runTelegramAssistantTurn({}, [], ownerId, async (table, select, userId, limit) => {
    requested = { table, select, userId, limit };
    return [{ id: "c1", name: "Creator Example", platform: "YouTube", profile_url: "https://example.com/profile", follower_count: null, average_views: null, evidence: ["https://example.com/profile"], status: "researching" }];
  }, callModel);
  assert.equal(requested.table, "partner_candidates");
  assert.equal(requested.userId, ownerId);
  assert.equal(requested.limit, 30);
  assert.match(result.reply, /not yet qualified/i);
});
