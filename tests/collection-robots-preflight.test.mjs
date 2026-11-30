import test from "node:test";
import assert from "node:assert/strict";
import { createRobotsPreflightAdapter, robotsAllowsExternal } from "../scripts/collection-batch-worker.mjs";

function executionContext() {
  const progress = [];
  return {
    progress,
    value: {
      userId: "owner",
      runId: "run",
      providerKey: "apify",
      signal: new AbortController().signal,
      deadlineAt: new Date(Date.now() + 30000).toISOString(),
      checkpoint: {},
      async reserveProviderUsage() { return { maxCostPerRunUsd: 0.025 }; },
      async reportProgress(value) { progress.push(value); },
      async emitItem() {}
    }
  };
}

test("external provider preflight blocks robots-disallowed URLs before provider execution", async () => {
  let received;
  const base = {
    key: "apify",
    executionModes: ["batch_runner"],
    supports: () => true,
    async execute(_actor, input, context) {
      received = input.urls;
      await context.reportProgress({ pages: 1, items: 0, requests: 1, checkpoint: { completed_urls: input.urls } });
      return { status: "completed", counters: { pages: 1, items: 0, requests: 1 }, checkpoint: { completed_urls: input.urls } };
    }
  };
  const adapter = createRobotsPreflightAdapter(base, async url => url.pathname !== "/blocked");
  const state = executionContext();
  const result = await adapter.execute({}, {
    urls: ["https://blocked.example/blocked", "https://allowed.example/page"], max_pages: 2
  }, state.value);
  assert.deepEqual(received, ["https://allowed.example/page"]);
  assert.equal(result.status, "partial");
  assert.equal(result.counters.requests, 3);
  assert.deepEqual(result.checkpoint.robots_blocked_urls, ["https://blocked.example/blocked"]);
  assert.equal(state.progress[0].requests, 3);
});

test("external provider is not called when every submitted URL is disallowed", async () => {
  let calls = 0;
  const base = {
    key: "decodo",
    executionModes: ["batch_runner"],
    supports: () => true,
    async execute() { calls++; throw new Error("must not run"); }
  };
  const adapter = createRobotsPreflightAdapter(base, async () => false);
  const state = executionContext();
  const result = await adapter.execute({}, { urls: ["https://blocked.example/page"] }, state.value);
  assert.equal(calls, 0);
  assert.equal(result.status, "partial");
  assert.equal(result.counters.requests, 1);
  assert.deepEqual(result.checkpoint.completed_urls, ["https://blocked.example/page"]);
});

test("external provider fails closed when robots preflight cannot be completed", async () => {
  let calls = 0;
  const base = {
    key: "apify",
    executionModes: ["batch_runner"],
    supports: () => true,
    async execute() { calls++; return { status: "completed", counters: { pages: 0, items: 0, requests: 0 } }; }
  };
  const adapter = createRobotsPreflightAdapter(base, async () => { throw new Error("robots unavailable"); });
  const state = executionContext();
  await assert.rejects(() => adapter.execute({}, { urls: ["https://example.com/page"] }, state.value), /robots unavailable/);
  assert.equal(calls, 0);
});


test("external robots preflight requires a wildcard policy and fails closed on unsupported rules", () => {
  assert.equal(robotsAllowsExternal("User-agent: Googlebot\\nDisallow: /", "https://example.com/page"), false);
  const wildcard = "User-agent: *\\nDisallow: /private\\nAllow: /private/public";
  assert.equal(robotsAllowsExternal(wildcard, "https://example.com/public"), true);
  assert.equal(robotsAllowsExternal(wildcard, "https://example.com/private/data"), false);
  assert.equal(robotsAllowsExternal("User-agent: *\\nDisallow: /private*", "https://example.com/public"), false);
});


test("external robots preflight respects the actor page limit", async () => {
  const checked = [], received = [];
  const base = {
    key: "decodo",
    executionModes: ["batch_runner"],
    supports: () => true,
    async execute(_actor, input) {
      received.push(...input.urls);
      return { status: "completed", counters: { pages: 1, items: 0, requests: 1 }, checkpoint: { completed_urls: input.urls } };
    }
  };
  const adapter = createRobotsPreflightAdapter(base, async url => { checked.push(url.toString()); return true; });
  const result = await adapter.execute({}, {
    urls: ["https://first.example/page", "https://second.example/page"], max_pages: 1
  }, executionContext().value);
  assert.deepEqual(received, ["https://first.example/page"]);
  assert.deepEqual(checked, ["https://first.example/page"]);
  assert.equal(result.counters.requests, 2);
});
