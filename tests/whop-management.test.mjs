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

test("Whop product mutations remain disabled until durable approval and audit are implemented", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; return new Response("{}", { status: 200 }); };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/products", {
    method: "POST",
    headers: { "content-type": "application/json", "x-gigo-confirm-action": "I_CONFIRM_WHOP_CHANGE", "idempotency-key": "create-prod-12345" },
    body: JSON.stringify({ title: "GiGo test product" })
  });
  const response = await handleWhopManagementRequest(request, env, new URL(request.url));
  const payload = await response.json();
  assert.equal(response.status, 423);
  assert.equal(payload.error.code, "WHOP_MUTATIONS_TEMPORARILY_DISABLED");
  assert.equal(called, false);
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

test("Whop payment mutations remain disabled even with confirmation and idempotency headers", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; return new Response(JSON.stringify({ id: "pay_123", status: "refunded" }), { status: 200 }); };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/payments/pay_123/refund", {
    method: "POST",
    headers: { "content-type": "application/json", "x-gigo-confirm-action": "I_CONFIRM_WHOP_CHANGE", "idempotency-key": "refund-12345678" },
    body: JSON.stringify({ reason: "duplicate" })
  });
  const response = await handleWhopManagementRequest(request, env, new URL(request.url));
  assert.equal(response.status, 423);
  assert.equal(called, false);
});

test("Whop transfer and withdrawal records are read-only and redact payout destination data", async () => {
  const seen = [];
  globalThis.fetch = async (url) => {
    seen.push(String(url));
    return new Response(JSON.stringify({
      id: "wdrl_123456",
      status: "completed",
      payout_token: { id: "potk_123", nickname: "Business bank", account_number: "1234567890" },
      amount: 100,
      currency: "usd"
    }), { status: 200 });
  };
  const transferUrl = new URL("https://gigo.test/api/v1/integrations/whop/manage/transfers/ctt_123456");
  const transfer = await handleWhopManagementRequest(new Request(transferUrl), env, transferUrl);
  assert.equal(transfer.status, 200);
  assert.match(seen[0], /transfers\/ctt_123456$/);

  const withdrawalUrl = new URL("https://gigo.test/api/v1/integrations/whop/manage/withdrawals/wdrl_123456");
  const withdrawal = await handleWhopManagementRequest(new Request(withdrawalUrl), env, withdrawalUrl);
  const payload = await withdrawal.json();
  assert.equal(withdrawal.status, 200);
  assert.match(seen[1], /withdrawals\/wdrl_123456$/);
  assert.equal(payload.data.payout_token, undefined);
  assert.equal(JSON.stringify(payload).includes("1234567890"), false);
});

test("unsupported resources and missing secrets fail closed", async () => {
  const badRoute = new Request("https://gigo.test/api/v1/integrations/whop/manage/arbitrary");
  assert.equal((await handleWhopManagementRequest(badRoute, env, new URL(badRoute.url))).status, 404);
  const missing = new Request("https://gigo.test/api/v1/integrations/whop/verify");
  assert.equal((await handleWhopManagementRequest(missing, { WHOP_ACCOUNT_ID: env.WHOP_ACCOUNT_ID }, new URL(missing.url))).status, 503);
});
