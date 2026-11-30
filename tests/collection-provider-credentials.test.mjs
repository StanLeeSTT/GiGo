import test from "node:test";
import assert from "node:assert/strict";
import { findSingleProvider, verifyApifyCredential, verifyDecodoCredential } from "../scripts/collection-batch-worker.mjs";

test("Apify health verification uses the documented read-only account endpoint", async () => {
  let call;
  const result = await verifyApifyCredential("test-apify-token", async (url, init) => {
    call = { url, init };
    return new Response(JSON.stringify({ data: { username: "owner-account", id: "account-1" } }), { status: 200 });
  });
  assert.deepEqual(result, { verified: true });
  assert.equal(call.url, "https://api.apify.com/v2/users/me");
  assert.equal(call.init.method, "GET");
  assert.equal(call.init.headers.authorization, "Bearer test-apify-token");
});

test("Decodo health verification performs one bounded official Web Data API probe", async () => {
  let call;
  const result = await verifyDecodoCredential("test-decodo-key", async (url, init) => {
    call = { url, init };
    return new Response(JSON.stringify({ results: [{ status_code: 200, content: '{"proxy":{"ip":"203.0.113.10"}}' }] }), { status: 200 });
  });
  assert.deepEqual(result, { verified: true, requests_used: 1 });
  assert.equal(call.url, "https://data.decodo.com/v1/scrape");
  assert.equal(call.init.headers.authorization, "Bearer test-decodo-key");
  assert.deepEqual(JSON.parse(call.init.body), { url: "https://ip.decodo.com/json" });
});

test("provider credential verification never exposes tokens in errors", async () => {
  await assert.rejects(() => verifyApifyCredential("secret-token", async () => new Response("{}", { status: 401 })), error => {
    assert.match(error.message, /credential verification failed/i);
    assert.equal(error.message.includes("secret-token"), false);
    return true;
  });
  await assert.rejects(() => verifyDecodoCredential("secret-key", async () => new Response("{}", { status: 403 })), error => {
    assert.match(error.message, /credential verification failed/i);
    assert.equal(error.message.includes("secret-key"), false);
    return true;
  });
});

test("provider lookup returns null when not registered and rejects ambiguous or mismatched rows", async () => {
  const config = {
    adapter_key: "decodo", adapter_version: 1, execution_mode: "batch_runner",
    runner: "github_actions", network_policy: "public_https_only",
    authentication: "bearer_secret", credential_ref: "DECODO_API_KEY"
  };
  const fetcher = rows => async (_url, init) => {
    assert.equal(init.headers.apikey, "sb_secret_example");
    return new Response(JSON.stringify(rows), { status: 200 });
  };
  assert.equal(await findSingleProvider("https://db.supabase.co", "sb_secret_example", "decodo", fetcher([])), null);
  const row = { id: "provider-1", status: "configured", capabilities: ["web_fetch"], configuration: config };
  assert.equal((await findSingleProvider("https://db.supabase.co", "sb_secret_example", "decodo", fetcher([row]))).id, "provider-1");
  await assert.rejects(() => findSingleProvider("https://db.supabase.co", "sb_secret_example", "decodo", fetcher([row, row])), /ambiguous/i);
  await assert.rejects(() => findSingleProvider("https://db.supabase.co", "sb_secret_example", "decodo", fetcher([{ ...row, configuration: {} }])), /configuration/i);
});
