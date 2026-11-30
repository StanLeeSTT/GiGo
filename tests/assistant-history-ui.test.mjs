import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../public/assistant.html", import.meta.url), "utf8");
const client = readFileSync(new URL("../public/assistant.js", import.meta.url), "utf8");
const api = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");

test("Assistant page exposes a saved-conversation history panel", () => {
  assert.ok(page.includes('id="history-toggle"'));
  assert.ok(page.includes('id="conversation-history"'));
  assert.ok(page.includes('id="conversation-list"'));
  assert.ok(client.includes('api.request("/api/v1/conversations")'));
  assert.ok(client.includes('api.request("/api/v1/messages?conversation_id="'));
  assert.ok(client.includes("async function restoreConversation(id)"));
  assert.ok(client.includes("async function loadConversationHistory()"));
});

test("conversation restore uses the authenticated owner-scoped assistant resources", () => {
  assert.ok(api.includes('"/api/v1/conversations": "assistant_conversations"'));
  assert.ok(api.includes('"/api/v1/messages": "assistant_messages"'));
  assert.ok(api.includes('authorization: `Bearer ${token}`'));
  assert.ok(api.includes('conversation_id=eq.${encodeURIComponent(conversationId)}'));
  assert.ok(api.includes('order=created_at.asc&limit=200'));
});

test("conversation list and restore API return authenticated owner data through the Worker", async () => {
  const worker = (await import("../src/index.ts")).default;
  const originalFetch = globalThis.fetch;
  const ownerId = "11111111-1111-4111-8111-111111111111";
  const conversationId = "22222222-2222-4222-8222-222222222222";
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    calls.push({ url, authorization: new Headers(init.headers).get("authorization") });
    if (url.pathname === "/auth/v1/user") {
      return new Response(JSON.stringify({ id: ownerId }), { status: 200 });
    }
    if (url.pathname === "/rest/v1/assistant_conversations") {
      return new Response(JSON.stringify([{ id: conversationId, title: "Saved test chat", updated_at: "2026-11-30T07:00:00Z" }]), { status: 200 });
    }
    if (url.pathname === "/rest/v1/assistant_messages") {
      assert.equal(url.searchParams.get("conversation_id"), "eq." + conversationId);
      return new Response(JSON.stringify([{ id: "33333333-3333-4333-8333-333333333333", conversation_id: conversationId, role: "user", content: "Recover my last chat" }]), { status: 200 });
    }
    throw new Error("Unexpected test request: " + url.pathname);
  };
  try {
    const env = { SUPABASE_URL: "https://test-project.supabase.co", SUPABASE_ANON_KEY: "test-anon-key", ALLOWED_ORIGINS: "https://gigo.test" };
    const headers = { authorization: "Bearer owner-session-token", origin: "https://gigo.test" };
    const listResponse = await worker.fetch(new Request("https://gigo.test/api/v1/conversations", { headers }), env);
    assert.equal(listResponse.status, 200);
    const listBody = await listResponse.json();
    assert.equal(listBody.data[0].id, conversationId);

    const messageResponse = await worker.fetch(new Request("https://gigo.test/api/v1/messages?conversation_id=" + conversationId, { headers }), env);
    assert.equal(messageResponse.status, 200);
    const messageBody = await messageResponse.json();
    assert.equal(messageBody.data[0].content, "Recover my last chat");
    assert.ok(calls.every(call => call.authorization === "Bearer owner-session-token"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
