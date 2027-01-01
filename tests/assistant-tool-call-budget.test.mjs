import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const runtime = readFileSync(new URL("../src/assistant/runtime.ts", import.meta.url), "utf8");

test("assistant declares and enforces the same five-call batch limit", () => {
  assert.match(runtime, /at most five executable calls per round/);
  assert.match(runtime, /const boundedToolCalls = toolCalls\.slice\(0, 5\)/);
  assert.match(runtime, /tool_calls: toolCalls/);
  assert.match(runtime, /for \(let callIndex = 0; callIndex < boundedToolCalls\.length; callIndex\+\+\)/);
  assert.match(runtime, /const call = boundedToolCalls\[callIndex\]/);
});

test("every over-budget tool call receives an explicit deferred tool result", () => {
  assert.match(runtime, /for \(const call of toolCalls\.slice\(boundedToolCalls\.length\)\)/);
  assert.match(runtime, /TOOL_BATCH_LIMIT_REACHED/);
  assert.match(runtime, /tool_call_id: callId/);
  assert.match(runtime, /status: "failed"/);
});

test("invalid tool arguments report the correct skipped reason", () => {
  assert.match(runtime, /Invalid tool arguments; action was not executed/);
  assert.doesNotMatch(runtime, /reason: "Tool batch limit reached" \}\);/);
});

test("over-budget tool calls emit a deferred progress event without execution", () => {
  assert.match(runtime, /TOOL_BATCH_LIMIT_REACHED/);
  assert.match(runtime, /Tool batch limit reached; action was deferred and not executed/);
  assert.match(runtime, /type: "tool_skipped"/);
});

 
test("assistant exposes a successful tool result whose completion audit could not be recorded", () => {
  assert.match(runtime, /const resultAudited = await writeAutonomyAudit/);
  assert.match(runtime, /if \(!resultAudited\)/);
  assert.match(runtime, /result\.audit_warning = "The tool returned, but GiGo could not confirm that its result was recorded in the autonomy audit log/);
  assert.match(runtime, /Check the workspace and audit history before repeating any operation/);
});
