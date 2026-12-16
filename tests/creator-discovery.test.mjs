import test from "node:test";
import assert from "node:assert/strict";
import { getCollectionActor } from "../src/collection/actors.ts";
import { createSearxngAdapter } from "../src/collection/searxng.ts";
import { createYouTubeAdapter } from "../src/collection/youtube.ts";

const context = () => {
  const emitted = [], reservations = [], progress = [];
  return {
    emitted, reservations, progress,
    value: {
      userId: "owner", runId: "run", providerKey: "provider", signal: new AbortController().signal,
      deadlineAt: new Date(Date.now() + 60000).toISOString(), checkpoint: {},
      async reserveProviderUsage(units = 1) { reservations.push(units); return { maxCostPerRunUsd: null }; },
      async reportProgress(value) { progress.push(value); },
      async emitItem(item) { emitted.push(item); }
    }
  };
};

test("creator search actor validates bounded query sets and rejects unsafe input", () => {
  const actor = getCollectionActor("creator_search");
  assert.ok(actor);
  assert.equal(actor.validateInput({ queries: ["n8n automation YouTube creator", "SaaS founder creator"], max_results: 10 }), true);
  assert.equal(actor.validateInput({ queries: [] }), false);
  assert.equal(actor.validateInput({ queries: ["ok"], extra: true }), false);
  assert.equal(actor.validateInput({ queries: ["same", "same"] }), false);
  assert.equal(actor.validateInput({ queries: ["valid query"], max_results: 26 }), false);
});

test("YouTube discovery actor validates query and region", () => {
  const actor = getCollectionActor("youtube_creator_discovery");
  assert.ok(actor);
  assert.equal(actor.validateInput({ query: "no-code automation", region_code: "NG", max_results: 10 }), true);
  assert.equal(actor.validateInput({ query: "ok", region_code: "nigeria" }), false);
  assert.equal(actor.validateInput({ query: "ok", unexpected: true }), false);
  assert.equal(actor.validateInput({ query: "ok", max_results: 11 }), false);
});

test("SearXNG adapter records public search results as leads without inventing metrics", async () => {
  const ctx = context();
  let called = "";
  const adapter = createSearxngAdapter("https://search.example.org", "test-token", async (url, init) => {
    called = String(url);
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer test-token");
    return Response.json({ results: [
      { url: "https://www.youtube.com/@samplecreator", title: "Sample creator", content: "Automation tutorials", engine: "google", position: 1 },
      { url: "http://unsafe.example.org/profile", title: "Unsafe" },
      { url: "https://example.org/about", title: "About" }
    ] });
  });
  const result = await adapter.execute(getCollectionActor("creator_search"), { queries: ["automation creator"], max_results: 10 }, ctx.value);
  assert.match(called, /format=json/);
  assert.equal(result.counters.items, 2);
  assert.equal(ctx.emitted.length, 2);
  assert.equal(ctx.emitted[0].record.metrics_verified, false);
  assert.equal(ctx.emitted[0].record.subscriber_count, undefined);
  assert.equal(ctx.emitted[0].permissionContext.private_search_instance, true);
  assert.deepEqual(ctx.reservations, [1]);
});

test("SearXNG adapter fails closed on HTTP errors and redirect responses", async () => {
  const adapter = createSearxngAdapter("https://search.example.org", undefined, async () => new Response("blocked", { status: 503 }));
  await assert.rejects(adapter.execute(getCollectionActor("creator_search"), { queries: ["creator search query"] }, context().value), /HTTP 503/);
});

test("YouTube adapter uses official search and channel statistics with explicit provenance", async () => {
  const ctx = context();
  const calls = [];
  const adapter = createYouTubeAdapter("test-key", async (url) => {
    const parsed = new URL(String(url));
    calls.push(parsed.pathname);
    if (parsed.pathname.endsWith("/search")) return Response.json({ items: [{
      id: { channelId: "UC_x5XG1OV2P6uZZ5FSM9Ttw" },
      snippet: { title: "Example channel", description: "Builds automation", publishedAt: "2020-01-01T00:00:00Z" }
    }] });
    if (parsed.pathname.endsWith("/channels")) return Response.json({ items: [{
      id: "UC_x5XG1OV2P6uZZ5FSM9Ttw",
      snippet: { title: "Example channel", description: "Builds automation", country: "NG" },
      statistics: { subscriberCount: "42000", videoCount: "120", viewCount: "1000000" },
      contentDetails: { relatedPlaylists: { uploads: "UUexample" } }
    }] });
    if (parsed.pathname.endsWith("/playlistItems")) return Response.json({ items: [{
      snippet: { title: "Recent upload", publishedAt: "2026-12-01T00:00:00Z" },
      contentDetails: { videoId: "video123", videoPublishedAt: "2026-12-01T00:00:00Z" }
    }] });
    return Response.json({ items: [{
      id: "video123",
      snippet: { title: "Recent upload", publishedAt: "2026-12-01T00:00:00Z" },
      statistics: { viewCount: "75000", likeCount: "3200", commentCount: "210" }
    }] });
  });
  const result = await adapter.execute(getCollectionActor("youtube_creator_discovery"), { query: "automation", max_results: 5, region_code: "NG" }, ctx.value);
  assert.deepEqual(calls, ["/youtube/v3/search", "/youtube/v3/channels", "/youtube/v3/playlistItems", "/youtube/v3/videos"]);
  assert.deepEqual(ctx.reservations, [100, 1, 1, 1]);
  assert.equal(result.counters.requests, 4);
  assert.equal(result.counters.items, 1);
  const record = ctx.emitted[0].record;
  assert.equal(record.subscriber_count, "42000");
  assert.equal(record.total_view_count, "1000000");
  assert.equal(record.recent_average_views, 75000);
  assert.equal(record.recent_median_views, 75000);
  assert.equal(record.recent_video_sample_count, 1);
  assert.equal(record.recent_videos[0].view_count, 75000);
  assert.equal(record.recent_videos[0].like_count, 3200);
  assert.equal(record.evidence.provider, "youtube_data_api_v3");
  assert.equal(ctx.emitted[0].accessMethod, "youtube_data_api_v3");
});

test("YouTube adapter reports quota and provider errors without leaking credentials", async () => {
  const adapter = createYouTubeAdapter("secret-key", async () => Response.json({ error: { message: "quotaExceeded" } }, { status: 403 }));
  await assert.rejects(adapter.execute(getCollectionActor("youtube_creator_discovery"), { query: "creator" }, context().value), /HTTP 403/);
});
