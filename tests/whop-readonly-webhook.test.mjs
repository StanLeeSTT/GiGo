import test from "node:test";
import assert from "node:assert/strict";
import { diagnoseWhopEventAccount, normalizeWhopSalesEvent, resolveWhopEventAccountId, verifyWhopWebhook } from "../src/integrations/whop.ts";
import { projectWhopWebhookDetails } from "../src/integrations/whop-management.ts";

async function signedRequest(body, secret, now = Math.floor(Date.now() / 1000), signingKey = secret) {
  const id = "msg_test_123";
  const timestamp = String(now);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(signingKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const message = new TextEncoder().encode(id + "." + timestamp + "." + body);
  const signature = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", key, message))));
  return new Request("https://gigo.example/api/v1/webhooks/whop", {
    method: "POST",
    headers: { "webhook-id": id, "webhook-timestamp": timestamp, "webhook-signature": "v1," + signature },
    body
  });
}

test("Whop webhook verifier validates the raw signed body and rejects stale timestamps", async () => {
  const secret = "ws_test_webhook_secret";
  const body = JSON.stringify({ type: "payment.succeeded", data: { id: "pay_123", amount: 12.5, currency: "usd" } });
  const request = await signedRequest(body, secret);
  assert.equal(await verifyWhopWebhook(request, body, secret), true);
  assert.equal(await verifyWhopWebhook(request, body + " ", secret), false);
  assert.equal(await verifyWhopWebhook(request, body, secret, Date.now() + 10 * 60 * 1000), false);
});

test("Whop event normalizer stores only allowlisted sales facts", () => {
  const event = normalizeWhopSalesEvent("msg_1", {
    type: "payment.succeeded",
    timestamp: "2026-11-24T12:00:00.000Z",
    data: {
      id: "pay_1",
      product: { id: "prod_1" },
      plan: { id: "plan_1" },
      affiliate: { id: "aff_1" },
      amount: 20,
      currency: "usd",
      status: "paid",
      customer: { email: "private@example.com" },
      metadata: { campaign_id: "campaign_1", private_note: "do not store" }
    }
  });
  assert.ok(event);
  assert.equal(event.paymentId, "pay_1");
  assert.equal(event.partnerId, "aff_1");
  assert.equal(event.amount, 20);
  assert.deepEqual(event.safeMetadata, { campaign_id: "campaign_1" });
  assert.equal("customer" in event, false);
  assert.equal(normalizeWhopSalesEvent("msg_2", { type: "payment.succeeded", data: { id: "pay_2", amount: "99999999999999999999", currency: "usd" } }).amount, null);
  assert.equal(normalizeWhopSalesEvent("msg_2", { type: "membership.activated", data: {} }), null);
});

test("Whop normalizer accepts scalar resource and affiliate identifiers", () => {
  const event = normalizeWhopSalesEvent("msg_scalar", {
    type: "payment.succeeded",
    data: { id: "pay_root", payment: "pay_1", product: "prod_1", plan: "plan_1", affiliate: "aff_1", amount: 10, currency: "usd" }
  });
  assert.equal(event?.paymentId, "pay_1");
  assert.equal(event?.productId, "prod_1");
  assert.equal(event?.planId, "plan_1");
  assert.equal(event?.partnerId, "aff_1");
});

test("Whop normalizer reads the current nested money objects and variant_id", () => {
  const event = normalizeWhopSalesEvent("msg_nested_money", {
    account_id: "biz_example123",
    api_version: "v1",
    type: "payment.succeeded",
    timestamp: "2026-12-09T02:00:00.000Z",
    data: {
      id: "pay_nested",
      currency: "invalid currency",
      total: { amount: "49.99", currency: "usd", decimals: 2 },
      amount_charged: { amount: "49.99", currency: "usd", decimals: 2 },
      product: { id: "prod_nested" },
      variant_id: "plan_variant"
    }
  });
  assert.ok(event);
  assert.equal(event.paymentId, "pay_nested");
  assert.equal(event.productId, "prod_nested");
  assert.equal(event.planId, "plan_variant");
  assert.equal(event.amount, 49.99);
  assert.equal(event.currency, "USD");
});

test("Whop normalizer falls back to nested amount_charged and rejects negative money values", () => {
  const fallback = normalizeWhopSalesEvent("msg_amount_charged", {
    type: "payment.failed",
    data: { id: "pay_failed", amount_charged: { amount: "12.50", currency: "ngn" } }
  });
  assert.equal(fallback?.amount, 12.5);
  assert.equal(fallback?.currency, "NGN");

  const invalid = normalizeWhopSalesEvent("msg_negative", {
    type: "payment.succeeded",
    data: { id: "pay_negative", total: { amount: "-12.50", currency: "usd" } }
  });
  assert.equal(invalid?.amount, null);
  assert.equal(invalid?.currency, "USD");
});

test("Whop ws_ secrets are verified only as the exact literal dashboard value", async () => {
  const secret = "ws_dGVzdA==";
  const body = JSON.stringify({ type: "payment.succeeded", data: { id: "pay_exact" } });
  const exact = await signedRequest(body, secret);
  const decodedSuffix = await signedRequest(body, secret, Math.floor(Date.now() / 1000), "test");
  assert.equal(await verifyWhopWebhook(exact, body, secret), true);
  assert.equal(await verifyWhopWebhook(decodedSuffix, body, secret), false);
});


test("Whop account resolver accepts current and legacy account identifier locations", () => {
  const expected = "biz_example123";
  assert.equal(resolveWhopEventAccountId({ account_id: expected, data: {} }), expected);
  assert.equal(resolveWhopEventAccountId({ data: { account_id: expected } }), expected);
  assert.equal(resolveWhopEventAccountId({ company_id: expected, data: {} }), expected);
  assert.equal(resolveWhopEventAccountId({ data: { company_id: expected } }), expected);
  assert.equal(resolveWhopEventAccountId({ data: { company: { id: expected } } }), expected);
  assert.equal(resolveWhopEventAccountId({ account_id: expected, data: { account_id: expected } }), expected);
});

test("Whop account resolver rejects missing, wrong-shape, and conflicting account identifiers", () => {
  const expected = "biz_example123";
  assert.equal(resolveWhopEventAccountId({ type: "payment.created", data: { id: "pay_1" } }), null);
  assert.equal(resolveWhopEventAccountId({ account_id: "", data: {} }), null);
  assert.equal(resolveWhopEventAccountId({ account_id: expected, data: { account_id: "biz_other999" } }), null);
  assert.equal(resolveWhopEventAccountId({ account_id: expected, company_id: "biz_other999" }), null);
  assert.equal(resolveWhopEventAccountId({ company_id: expected, data: { company: { id: "biz_other999" } } }), null);
});


test("Whop account diagnostics distinguish missing, conflicting, mismatched and matching IDs without returning values", () => {
  const expected = "biz_example123";
  const missing = diagnoseWhopEventAccount({ type: "payment.succeeded", data: { id: "pay_1" } }, expected);
  assert.equal(missing.reason, "missing_or_invalid");
  assert.deepEqual(missing.accountFieldsPresent, []);
  assert.equal(missing.validAccountIdCount, 0);
  assert.equal(missing.matchesConfiguredAccount, false);
  const invalid = diagnoseWhopEventAccount({ account_id: "", data: { account_id: 42 } }, expected);
  assert.equal(invalid.reason, "missing_or_invalid");
  assert.deepEqual(invalid.accountFieldsPresent, ["account_id", "data.account_id"]);
  const conflict = diagnoseWhopEventAccount({ account_id: expected, data: { account_id: "biz_other999" } }, expected);
  assert.equal(conflict.reason, "conflicting");
  assert.equal(conflict.validAccountIdCount, 2);
  assert.equal(conflict.conflictingAccountIds, true);
  assert.equal(conflict.matchesConfiguredAccount, false);
  const mismatch = diagnoseWhopEventAccount({ data: { account_id: "biz_other999" } }, expected);
  assert.equal(mismatch.reason, "mismatch");
  assert.equal(mismatch.validAccountIdCount, 1);
  const match = diagnoseWhopEventAccount({ account_id: expected, data: { account_id: expected } }, expected);
  assert.equal(match.reason, "matched");
  assert.equal(match.matchesConfiguredAccount, true);
  assert.equal(match.validAccountIdCount, 2);
  for (const result of [missing, invalid, conflict, mismatch, match]) {
    assert.deepEqual(Object.keys(result).sort(), ["accountFieldsPresent", "conflictingAccountIds", "matchesConfiguredAccount", "reason", "validAccountIdCount"].sort());
    const publicSafe = { reason: result.reason, account_fields_present: result.accountFieldsPresent, valid_account_id_count: result.validAccountIdCount, conflicting_account_ids: result.conflictingAccountIds, matches_configured_account: result.matchesConfiguredAccount };
    assert.equal(JSON.stringify(publicSafe).includes(expected), false);
    assert.equal(JSON.stringify(publicSafe).includes("biz_other999"), false);
  }
});


test("Whop webhook detail projection exposes configuration and health but never secrets", () => {
  const projected = projectWhopWebhookDetails({
    id: "hook_AkAtSmtFZnoxn",
    resource_id: "biz_example123",
    url: "https://gigo.example/api/v1/webhooks/whop",
    title: "GiGo production",
    enabled: true,
    events: ["payment.succeeded", "refund.created"],
    api_version: "v1",
    api_version_date: "2026-12-04-2",
    child_resource_events: false,
    testable_events: ["payment.succeeded"],
    consecutive_failures: 2,
    disabled_at: null,
    disabled_reason: null,
    failing_since: "2026-12-10T00:00:00.000Z",
    last_failure_at: "2026-12-10T00:00:00.000Z",
    webhook_secret: "ws_do_not_return"
  }, "biz_example123");
  assert.ok(projected);
  assert.equal(projected.resource_matches_configured_account, true);
  assert.equal(projected.child_resource_events, false);
  assert.equal(projected.api_version_date, "2026-12-04-2");
  assert.equal(projected.consecutive_failures, 2);
  assert.equal("webhook_secret" in projected, false);
  assert.equal(JSON.stringify(projected).includes("ws_do_not_return"), false);
  assert.equal(projectWhopWebhookDetails({ id: "biz_example123" }, "biz_example123"), null);
});
