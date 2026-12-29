import test from "node:test";
import assert from "node:assert/strict";
import { contextTerms, rankConversationContext, rankMemoryContext, shouldLoadWorkspaceContext } from "../src/assistant/context-retrieval.ts";

test("context terms remove generic words, duplicates and unsafe punctuation", () => {
  assert.deepEqual(contextTerms("Please continue GiGo scheduler, scheduler!"), ["gigo","scheduler"]);
});

test("memory retrieval ranks exact relevant content above incidental category matches", () => {
  const rows = [
    { id: "a", category: "project", content: "Whop webhook diagnostics", is_active: true, updated_at: "2026-12-01" },
    { id: "b", category: "project", content: "GiGo scheduler heartbeat and Operations Centre reliability", is_active: true, updated_at: "2026-12-02" },
    { id: "c", category: "project", content: "GiGo scheduler heartbeat", is_active: false, updated_at: "2026-12-03" }
  ];
  const ranked = rankMemoryContext("GiGo scheduler heartbeat", rows);
  assert.equal(ranked[0].id, "b");
  assert.equal(ranked.some(row => row.id === "c"), false);
});

test("memory retrieval returns an empty result when the query has no useful terms", () => {
  assert.deepEqual(rankMemoryContext("please continue again", []), []);
});

test("conversation retrieval prefers matching owner statements and preserves provenance", () => {
  const rows = [
    { id: "assistant", role: "assistant", content: "We discussed scheduler reliability and heartbeat migration.", created_at: "2026-12-13T10:00:00Z" },
    { id: "user", role: "user", content: "Please finish GiGo scheduler heartbeat reliability.", created_at: "2026-12-12T10:00:00Z" },
    { id: "tool", role: "tool", content: "GiGo scheduler heartbeat reliability", created_at: "2026-12-13T11:00:00Z" }
  ];
  const ranked = rankConversationContext("GiGo scheduler heartbeat reliability", rows);
  assert.equal(ranked[0].id, "user");
  assert.deepEqual(ranked[0].matched_terms, ["gigo","scheduler","heartbeat","reliability"]);
  assert.equal(ranked.some(row => row.id === "tool"), false);
});

test("conversation retrieval bounds excerpts and result count", () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({
    id: String(i), role: "user", content: "GiGo scheduler " + "x".repeat(1500), created_at: new Date(2026, 0, i + 1).toISOString()
  }));
  const ranked = rankConversationContext("GiGo scheduler", rows, 99);
  assert.equal(ranked.length, 8);
  assert.equal(ranked[0].content.length, 1200);
});

test("workspace snapshot is loaded for resume and planning requests, not ordinary chat", () => {
  assert.equal(shouldLoadWorkspaceContext("Please continue the GiGo project"), true);
  assert.equal(shouldLoadWorkspaceContext("What are my next steps?"), true);
  assert.equal(shouldLoadWorkspaceContext("What is today’s briefing?"), true);
  assert.equal(shouldLoadWorkspaceContext("Brief me on what we haven’t done yet"), true);
  assert.equal(shouldLoadWorkspaceContext("What work remains unfinished?"), true);
  assert.equal(shouldLoadWorkspaceContext("Tell me a joke"), false);
});


test("memory and conversation matching uses whole terms, not incidental substrings", () => {
  const rows = [
    { id: "substring", category: "marketing", content: "A marketing update", is_active: true },
    { id: "exact", category: "notes", content: "Art direction for the GiGo interface", is_active: true }
  ];
  const ranked = rankMemoryContext("art", rows);
  assert.deepEqual(ranked.map(row => row.id), ["exact"]);
  const conversations = rankConversationContext("art", [
    { id: "substring", role: "assistant", content: "The marketing workflow is ready" },
    { id: "exact", role: "user", content: "I want art direction improved" }
  ]);
  assert.deepEqual(conversations.map(row => row.id), ["exact"]);
});

test("workspace snapshot is loaded for remaining development and completion requests", () => {
  assert.equal(shouldLoadWorkspaceContext("Continue the remaining development work"), true);
  assert.equal(shouldLoadWorkspaceContext("What is left to finish?"), true);
  assert.equal(shouldLoadWorkspaceContext("Help me complete the project"), true);
});
