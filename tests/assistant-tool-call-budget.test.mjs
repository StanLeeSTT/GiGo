import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const runtime = readFileSync(new URL("../src/assistant/runtime.ts", import.meta.url), "utf8");

test("assistant declares and enforces the same five-call batch limit", () => {
  assert.match(runtime, /at most five executable calls per round/);
  assert.match(runtime, /const boundedToolCalls = toolCalls\.slice\(0, 5\)/);
  assert.match(runtime, /tool_calls: boundedToolCalls/);
  assert.match(runtime, /for \(const call of boundedToolCalls\)/);
});

test("every over-budget tool call receives an explicit deferred tool result", () => {
  assert.match(runtime, /for \(const call of toolCalls\.slice\(boundedToolCalls\.length\)\)/);
  assert.match(runtime, /TOOL_BATCH_LIMIT_REACHED/);
  assert.match(runtime, /tool_call_id: callId/);
  assert.match(runtime, /status: "failed"/);
});
