import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");

test("collection run creation attempts only the trusted server-side batch dispatch", () => {
  assert.ok(source.includes('import { dispatchCollectionBatch } from "./collection/dispatch";'));
  assert.ok(source.includes("GITHUB_COLLECTION_DISPATCH_TOKEN?: string;"));
  assert.ok(source.includes("GITHUB_COLLECTION_RUNNER_REF?: string;"));
  assert.ok(source.includes("dispatchCollectionBatch(env.GITHUB_COLLECTION_DISPATCH_TOKEN, fetch, env.GITHUB_COLLECTION_RUNNER_REF)"));
  assert.ok(source.includes('dispatch.status === "dispatched"'));
  assert.ok(source.includes('dispatch.status === "not_configured"'));
  assert.ok(source.includes('dispatch.status === "failed"'));
  assert.ok(source.includes("execution_enabled: executionEnabled"));
  assert.ok(source.includes("dispatch_status: dispatch.status"));
});

test("collection planning distinguishes healthy provider readiness from dispatch configuration", () => {
  assert.ok(source.includes("const dispatchConfigured = Boolean(env.GITHUB_COLLECTION_DISPATCH_TOKEN?.trim())"));
  assert.ok(source.includes("dispatch_configured: dispatchConfigured"));
  assert.ok(source.includes("the actual dispatch result is reported separately."));
});
