import test from "node:test";
import assert from "node:assert/strict";
import { verifyBrevoAccount } from "../src/integrations/brevo.ts";

test("Brevo verification never calls a write endpoint and verifies account, sender and domain", async () => {
  const calls = [];
  const responses = [
    new Response(JSON.stringify({ email: "account@example.com" }), { status: 200 }),
    new Response(JSON.stringify({ senders: [{ email: "partners@example.com", active: true }] }), { status: 200 }),
    new Response(JSON.stringify({ domain: "example.com", verified: true, authenticated: true }), { status: 200 })
  ];
  const result = await verifyBrevoAccount({ BREVO_API_KEY: "test-key", BREVO_SENDER_EMAIL: "partners@example.com" }, async (url, init) => {
    calls.push({ url: String(url), method: init?.method, apiKey: new Headers(init?.headers).get("api-key") });
    return responses.shift();
  });
  assert.equal(result.status, "verified");
  assert.equal(result.account_verified, true);
  assert.equal(result.sender_status, "active");
  assert.equal(result.domain_verified, true);
  assert.equal(result.domain_authenticated, true);
  assert.equal(calls.length, 3);
  assert.ok(calls.every(call => call.method === "GET"));
  assert.ok(calls.every(call => call.apiKey === "test-key"));
  assert.ok(calls.some(call => call.url.endsWith("/v3/account")));
  assert.ok(calls.some(call => call.url.endsWith("/v3/senders")));
  assert.ok(calls.some(call => call.url.endsWith("/v3/senders/domains/example.com")));
});

test("Brevo verification reports missing credentials without making a request", async () => {
  let called = false;
  const result = await verifyBrevoAccount({}, async () => { called = true; throw new Error("unexpected"); });
  assert.equal(result.status, "not_configured");
  assert.equal(called, false);
});

test("Brevo verification blocks an active sender whose domain is not authenticated", async () => {
  const responses = [
    new Response(JSON.stringify({ email: "account@example.com" }), { status: 200 }),
    new Response(JSON.stringify({ senders: [{ email: "partners@example.com", active: true }] }), { status: 200 }),
    new Response(JSON.stringify({ domain: "example.com", verified: true, authenticated: false }), { status: 200 })
  ];
  const result = await verifyBrevoAccount({ BREVO_API_KEY: "test-key", BREVO_SENDER_EMAIL: "partners@example.com" }, async () => responses.shift());
  assert.equal(result.status, "domain_not_authenticated");
  assert.equal(result.domain_authenticated, false);
});

test("Brevo verification does not treat an inactive sender as ready", async () => {
  const responses = [
    new Response(JSON.stringify({ email: "account@example.com" }), { status: 200 }),
    new Response(JSON.stringify({ senders: [{ email: "partners@example.com", active: false }] }), { status: 200 })
  ];
  const result = await verifyBrevoAccount({ BREVO_API_KEY: "test-key", BREVO_SENDER_EMAIL: "partners@example.com" }, async () => responses.shift());
  assert.equal(result.status, "sender_not_active");
  assert.equal(result.domain_verified, undefined);
});
