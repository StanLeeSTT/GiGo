import test from "node:test";
import assert from "node:assert/strict";
import { createCollectionWorkerStore } from "../src/collection/store.ts";

const item = {
  itemKey: "example",
  sourceUrl: "https://example.com/",
  sourcePlatform: "web",
  sourceType: "web",
  observedAt: "2026-11-20T10:00:00.000Z",
  accessMethod: "public_web_permitted",
  permissionContext: { robots_checked: true },
  record: { title: "Example" }
};

test("worker store uses Supabase secret key as apikey without a Bearer header", async () => {
  const calls = [];
  const store = createCollectionWorkerStore({
    supabaseUrl: "https://project.supabase.co/",
    serviceKey: "sb_secret_example",
    fetcher: async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify([]), { status: 200 });
    }
  });

  assert.deepEqual(await store.claim(2, 180), []);
  assert.equal(calls[0].url, "https://project.supabase.co/rest/v1/rpc/gigo_claim_collection_jobs");
  assert.equal(calls[0].init.headers.apikey, "sb_secret_example");
  assert.equal("authorization" in calls[0].init.headers, false);
  assert.deepEqual(JSON.parse(calls[0].init.body), { p_limit: 2, p_lease_seconds: 180 });
});

test("worker store calls persistence lifecycle RPCs with the lease token", async () => {
  const calls = [];
  const responses = [true, "inserted", true, "retry_scheduled"];
  const store = createCollectionWorkerStore({
    supabaseUrl: "https://project.supabase.co",
    serviceKey: "sb_secret_example",
    fetcher: async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify(responses.shift()), { status: 200 });
    }
  });

  assert.equal(await store.progress("job-1", "lease-1", { pages: 1, items: 1, requests: 2 }, { cursor: "next" }), true);
  assert.equal(await store.persistItem("job-1", "lease-1", item), "inserted");
  assert.equal(await store.finish("job-1", "lease-1", "completed"), true);
  assert.equal(await store.retry("job-1", "lease-1", { message: "temporary" }, 60), "retry_scheduled");
  assert.equal(calls.length, 4);
  assert.ok(calls.every((call) => call.init.headers.apikey === "sb_secret_example"));
  assert.ok(calls.every((call) => !("authorization" in call.init.headers)));
  assert.equal(calls[1].url.endsWith("/gigo_collection_worker_item"), true);
  const itemBody = JSON.parse(calls[1].init.body);
  assert.equal(itemBody.p_item.itemKey, "example");
  assert.deepEqual(itemBody.p_item.permissionContext, { robots_checked: true });
});

test("worker store distinguishes a lost lease from a duplicate dataset item", async () => {
  const results = ["duplicate", "lease_lost"];
  const store = createCollectionWorkerStore({
    supabaseUrl: "https://project.supabase.co",
    serviceKey: "sb_secret_example",
    fetcher: async () => new Response(JSON.stringify(results.shift()), { status: 200 })
  });
  assert.equal(await store.persistItem("job-1", "lease-1", item), "duplicate");
  assert.equal(await store.persistItem("job-1", "lease-1", item), "lease_lost");
});

test("legacy service-role JWT keys use the Authorization header", async () => {
  let headers;
  const store = createCollectionWorkerStore({
    supabaseUrl: "https://project.supabase.co",
    serviceKey: "legacy.jwt.key",
    fetcher: async (_url, init) => {
      headers = init.headers;
      return new Response("true", { status: 200 });
    }
  });
  await store.finish("job-1", "lease-1", "completed");
  assert.equal(headers.authorization, "Bearer legacy.jwt.key");
});

test("worker store does not expose database response bodies in errors", async () => {
  const store = createCollectionWorkerStore({
    supabaseUrl: "https://project.supabase.co",
    serviceKey: "sb_secret_example",
    fetcher: async () => new Response(JSON.stringify({ message: "sensitive database detail" }), { status: 500 })
  });
  await assert.rejects(store.claim(), /database request failed \(500\)/);
  await assert.rejects(store.claim(), (error) => !error.message.includes("sensitive database detail"));
});

test("worker store preserves cooperative cancellation heartbeat outcomes", async () => {
  const outcomes = ["renewed", "cancel_requested", "lease_lost"];
  const store = createCollectionWorkerStore({
    supabaseUrl: "https://project.supabase.co",
    serviceKey: "sb_secret_example",
    fetcher: async () => new Response(JSON.stringify(outcomes.shift()), { status: 200 })
  });
  assert.equal(await store.heartbeat("job-1", "lease-1"), "renewed");
  assert.equal(await store.heartbeat("job-1", "lease-1"), "cancel_requested");
  assert.equal(await store.heartbeat("job-1", "lease-1"), "lease_lost");
});


test("worker store promotes only the fixed supported provider health versions", async () => {
  const calls = [];
  const store = createCollectionWorkerStore({
    supabaseUrl: "https://project.supabase.co",
    serviceKey: "sb_secret_example",
    fetcher: async (url, init) => { calls.push({ url, init }); return new Response("true", { status: 200 }); }
  });
  assert.equal(await store.promoteProviderHealth("provider-1", "apify-web-scraper-v1"), true);
  assert.equal(await store.promoteProviderHealth("provider-2", "decodo-web-data-api-v1"), true);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls.map(call => JSON.parse(call.init.body).p_check_version), ["apify-web-scraper-v1", "decodo-web-data-api-v1"]);
  assert.equal(calls.every(call => call.url.endsWith("/gigo_set_collection_provider_health")), true);
  assert.throws(() => store.promoteProviderHealth("provider-3", "unknown-v1"), /unsupported/i);
});


test("targeted provider health reservation is Decodo-only and calls its dedicated RPC", async () => {
  const calls = [];
  const store = createCollectionWorkerStore({
    supabaseUrl: "https://project.supabase.co",
    serviceKey: "sb_secret_example",
    fetcher: async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ reserved: true, provider_key: "decodo", requests_reserved: 1, requests_remaining: 7 }), { status: 200 });
    }
  });
  assert.deepEqual(await store.reserveProviderHealthUsage("123e4567-e89b-42d3-a456-426614174000"), { requestsReserved: 1, requestsRemaining: 7 });
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.endsWith("/gigo_reserve_collection_provider_health_usage"));
  assert.deepEqual(JSON.parse(calls[0].init.body), { p_provider_id: "123e4567-e89b-42d3-a456-426614174000" });
  await assert.rejects(store.reserveProviderHealthUsage("not-a-uuid"), /valid provider ID/);
});
