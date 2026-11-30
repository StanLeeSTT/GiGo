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
