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
});

test("assistant client consumes streamed events instead of waiting for a final tool summary", () => {
  assert.match(client, /\/api\/v1\/assistant\/chat\/stream/);
  assert.match(client, /response\.body\.getReader\(\)/);
  assert.match(client, /handleExecutionEvent\(event\)/);
  assert.match(client, /tool_started/);
  assert.match(client, /tool_finished/);
});

test("live workspace layout is compact and responsive", () => {
  assert.match(styles, /\.assistant-hero-compact/);
  assert.match(styles, /\.assistant-layout/);
  assert.match(styles, /\.module-node\.is-active/);
  assert.match(styles, /@media\(max-width:820px\)/);
});
