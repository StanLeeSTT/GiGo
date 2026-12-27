import test from "node:test";
import assert from "node:assert/strict";
import { createBrevoAdapter, outboundIdempotencyKey, OUTBOUND_PROVIDER_ADAPTERS } from "../src/outreach/providers.ts";

const message = {
  id: "11111111-1111-4111-8111-111111111111",
  recipientId: "22222222-2222-4222-8222-222222222222",
  purpose: "transactional",
  recipientIsRegisteredContact: false,
  to: "recipient@example.com",
  fromEmail: "partners@gigo.jo3.org",
  fromName: "GiGo Partnerships",
  replyTo: "thegreatmind601@gmail.com",
  subject: "Your requested account update",
  text: "Hello, this is the requested account update.\n\n— STANLEE"
};

test("Brevo sends only validated transactional messages with the expected API payload", async () => {
  let captured;
  const adapter = createBrevoAdapter({
    apiKey: "test-brevo-key",
    fetchImpl: async (url, init) => {
      captured = { url, init };
      return new Response(JSON.stringify({ messageId: "<brevo-message-123>" }), { status: 201 });
    }
  });
  const result = await adapter.send(message, "transactional_api", outboundIdempotencyKey(message.id));
  assert.deepEqual(result, { kind: "accepted", providerMessageId: "<brevo-message-123>" });
  assert.equal(captured.url, "https://api.brevo.com/v3/smtp/email");
  assert.equal(captured.init.headers["api-key"], "test-brevo-key");
  const payload = JSON.parse(captured.init.body);
  assert.deepEqual(payload.sender, { name: "GiGo Partnerships", email: "partners@gigo.jo3.org" });
  assert.deepEqual(payload.to, [{ email: "recipient@example.com" }]);
  assert.deepEqual(payload.replyTo, { email: "thegreatmind601@gmail.com" });
  assert.equal(payload.textContent, message.text);
});

test("Brevo rejects promotional outreach and malformed messages before provider access", async () => {
  let calls = 0;
  const adapter = createBrevoAdapter({
    apiKey: "test-brevo-key",
    fetchImpl: async () => { calls++; return new Response(JSON.stringify({ messageId: "unexpected" }), { status: 201 }); }
  });
  const promotional = await adapter.send({ ...message, purpose: "relationship_outreach" }, "marketing_campaign", outboundIdempotencyKey(message.id));
  assert.equal(promotional.kind, "rejected_before_send");
  const invalid = await adapter.send({ ...message, to: "not-an-email" }, "transactional_api", outboundIdempotencyKey(message.id));
  assert.equal(invalid.kind, "rejected_before_send");
  const mismatch = await adapter.send(message, "marketing_campaign", outboundIdempotencyKey(message.id));
  assert.equal(mismatch.kind, "rejected_before_send");
  assert.equal(calls, 0);
});

test("Brevo never automatically retries ambiguous provider or network outcomes", async () => {
  const serverError = createBrevoAdapter({ apiKey: "test-key", fetchImpl: async () => new Response("{}", { status: 503 }) });
  assert.equal((await serverError.send(message, "transactional_api", outboundIdempotencyKey(message.id))).kind, "unknown");
  const networkError = createBrevoAdapter({ apiKey: "test-key", fetchImpl: async () => { throw new Error("connection lost"); } });
  assert.equal((await networkError.send(message, "transactional_api", outboundIdempotencyKey(message.id))).kind, "unknown");
  const limited = createBrevoAdapter({ apiKey: "test-key", fetchImpl: async () => new Response("{}", { status: 429 }) });
  const result = await limited.send(message, "transactional_api", outboundIdempotencyKey(message.id));
  assert.equal(result.kind, "rejected_before_send");
  assert.equal(result.retryable, true);
});

test("Brevo adapter is not registered, so adding credentials cannot activate sending", () => {
  assert.deepEqual(OUTBOUND_PROVIDER_ADAPTERS, []);
});
