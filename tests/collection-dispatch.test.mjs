import test from "node:test";
import assert from "node:assert/strict";
import { dispatchCollectionBatch } from "../src/collection/dispatch.ts";

test("collection dispatch is inert when its optional server token is absent", async () => {
  let calls = 0;
  const result = await dispatchCollectionBatch(undefined, async () => { calls++; return new Response(null, { status: 204 }); });
  assert.deepEqual(result, { status: "not_configured" });
  assert.equal(calls, 0);
});

test("collection dispatch invokes only the fixed trusted workflow on main", async () => {
  let captured;
  const result = await dispatchCollectionBatch("test-token", async (url, init) => {
    captured = { url, init };
    return new Response(null, { status: 204 });
  });
  assert.deepEqual(result, { status: "dispatched" });
  assert.equal(captured.url, "https://api.github.com/repos/StanLeeSTT/GiGo/actions/workflows/collection-batch.yml/dispatches");
  assert.equal(captured.init.method, "POST");
  assert.equal(captured.init.headers.authorization, "Bearer test-token");
  assert.deepEqual(JSON.parse(captured.init.body), { ref: "main" });
  assert.equal(captured.init.headers["x-github-api-version"], "2022-11-28");
});

test("collection dispatch fails closed without exposing provider error bodies", async () => {
  const result = await dispatchCollectionBatch("secret-token", async () => new Response("secret details", { status: 403 }));
  assert.deepEqual(result, { status: "failed" });
  assert.equal(JSON.stringify(result).includes("secret"), false);
});

test("collection dispatch handles network errors without leaking the token", async () => {
  const result = await dispatchCollectionBatch("secret-token", async () => { throw new Error("secret-token network failure"); });
  assert.deepEqual(result, { status: "failed" });
});

test("collection dispatch can target a trusted feature branch for pre-merge runner verification", async () => {
  let body;
  const result = await dispatchCollectionBatch("test-token", async (_url, init) => {
    body = JSON.parse(init.body);
    return new Response(null, { status: 204 });
  }, "feat/universal-collection-engine");
  assert.deepEqual(result, { status: "dispatched" });
  assert.deepEqual(body, { ref: "feat/universal-collection-engine" });
});

test("collection dispatch rejects malformed runner refs and safely falls back to main", async () => {
  let body;
  await dispatchCollectionBatch("test-token", async (_url, init) => {
    body = JSON.parse(init.body);
    return new Response(null, { status: 204 });
  }, "../untrusted");
  assert.deepEqual(body, { ref: "main" });
});
