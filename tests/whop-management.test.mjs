import test from "node:test";
import assert from "node:assert/strict";
import { handleWhopManagementRequest } from "../src/integrations/whop-management.ts";

const env = { WHOP_API_KEY: "whop_test_secret", WHOP_ACCOUNT_ID: "biz_test1234" };
const originalFetch = globalThis.fetch;

test.afterEach(() => { globalThis.fetch = originalFetch; });

test("Whop verify calls the fixed API host with the account scope and never returns credentials", async () => {
  let seen;
  globalThis.fetch = async (url, init) => {
    seen = { url: String(url), init };
    return new Response(JSON.stringify({ data: [{ id: "prod_123" }] }), { status: 200 });
  };
  const response = await handleWhopManagementRequest(new Request("https://gigo.test/api/v1/integrations/whop/verify"), env, new URL("https://gigo.test/api/v1/integrations/whop/verify"));
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.data.authenticated, true);
  assert.match(seen.url, /^https:\/\/api\.whop\.com\/api\/v1\/products\?account_id=biz_test1234/);
  assert.equal(new Headers(seen.init.headers).get("authorization"), "Bearer whop_test_secret");
  assert.equal(JSON.stringify(payload).includes("whop_test_secret"), false);
});

test("Whop product creation is owner-confirmed, idempotent and account-scoped", async () => {
  let seen;
  globalThis.fetch = async (url, init) => {
    seen = { url: String(url), init, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ id: "prod_new", client_secret: "must-not-leak" }), { status: 201 });
  };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/products", {
    method: "POST",
    headers: { "content-type": "application/json", "x-gigo-confirm-action": "I_CONFIRM_WHOP_CHANGE", "idempotency-key": "create-prod-12345" },
    body: JSON.stringify({ title: "GiGo test product", account_id: "biz_attacker", confirm: true })
  });
  const response = await handleWhopManagementRequest(request, env, new URL(request.url));
  const payload = await response.json();
  assert.equal(response.status, 201);
  assert.equal(seen.body.account_id, env.WHOP_ACCOUNT_ID);
  assert.equal(seen.body.confirm, undefined);
  assert.equal(new Headers(seen.init.headers).get("idempotency-key"), "create-prod-12345");
  assert.equal(payload.data.client_secret, undefined);
});

test("Whop mutations fail closed without the explicit confirmation header", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; return new Response("{}", { status: 200 }); };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/products", {
    method: "POST", headers: { "content-type": "application/json", "idempotency-key": "create-prod-12345" }, body: JSON.stringify({ title: "Nope" })
  });
  const response = await handleWhopManagementRequest(request, env, new URL(request.url));
  assert.equal(response.status, 428);
  assert.equal(called, false);
});

test("Whop payment actions require explicit confirmation and an idempotency key", async () => {
  let seen;
  globalThis.fetch = async (url, init) => {
    seen = { url: String(url), init };
    return new Response(JSON.stringify({ id: "pay_123", status: "refunded" }), { status: 200 });
  };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/payments/pay_123/refund", {
    method: "POST",
    headers: { "content-type": "application/json", "x-gigo-confirm-action": "I_CONFIRM_WHOP_CHANGE", "idempotency-key": "refund-12345678" },
    body: JSON.stringify({ reason: "duplicate" })
  });
  const response = await handleWhopManagementRequest(request, env, new URL(request.url));
  assert.equal(response.status, 200);
  assert.match(seen.url, /\/payments\/pay_123\/refund$/);
});

test("unsupported resources and missing secrets fail closed", async () => {
  const badRoute = new Request("https://gigo.test/api/v1/integrations/whop/manage/arbitrary");
  assert.equal((await handleWhopManagementRequest(badRoute, env, new URL(badRoute.url))).status, 404);
  const missing = new Request("https://gigo.test/api/v1/integrations/whop/verify");
  assert.equal((await handleWhopManagementRequest(missing, { WHOP_ACCOUNT_ID: env.WHOP_ACCOUNT_ID }, new URL(missing.url))).status, 503);
});
