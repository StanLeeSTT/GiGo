import test from "node:test";
import assert from "node:assert/strict";
import { assessCreatorCandidate } from "../src/collection/creator-scoring.ts";

const base = {
  platform: "YouTube", name: "Creator", profile_url: "https://www.youtube.com/channel/UC123",
  follower_count: 45000, recent_views: [52000, 61000, 74000, 68000, 59000],
  evidence: [{ provider: "youtube_data_api_v3", observed_at: "2026-12-16T00:00:00Z" }]
};

test("creator assessment never fills unknown scoring dimensions", () => {
  const result = assessCreatorCandidate(base);
  assert.equal(result.follower_count, 45000);
  assert.equal(result.total_score, null);
  assert.equal(result.recommendation, "investigate");
  assert.equal(result.score_components.reach_consistency, 10);
  assert.equal(result.due_diligence.missing_dimensions.includes("audience_fit"), true);
});

test("verified dimensions are weighted only when explicitly evidenced", () => {
  const result = assessCreatorCandidate({
    ...base,
    verified_dimensions: {
      audience_fit: true, authenticity_engagement: false,
      credibility_reputation: true, commercial_potential: true,
      brand_values: true, operational_readiness: false, legal_rights_readiness: true
    }
  });
  assert.equal(result.total_score, 75);
  assert.equal(result.recommendation, "investigate");
});

test("direct competing offer overrides a high score", () => {
  const result = assessCreatorCandidate({
    ...base,
    has_competing_offer: true,
    verified_dimensions: {
      audience_fit: true, authenticity_engagement: true, credibility_reputation: true,
      commercial_potential: true, brand_values: true, operational_readiness: true, legal_rights_readiness: true
    }
  });
  assert.equal(result.total_score, 100);
  assert.equal(result.recommendation, "hard_stop");
  assert.deepEqual(result.due_diligence.hard_stop_reasons, ["verified_direct_competing_offer"]);
});

test("recent view sample is capped at five and requires three public values", () => {
  const result = assessCreatorCandidate({ ...base, recent_views: [100, 200, 300, 400, 500, 999999] });
  assert.equal(result.average_views, 300);
  assert.equal(result.due_diligence.recent_views_sample_count, 5);
  const sparse = assessCreatorCandidate({ ...base, recent_views: [100, 200] });
  assert.equal(sparse.score_components.reach_consistency, undefined);
});

test("verified YouTube collection item maps to an evidence-backed Partner Studio draft", async () => {
  const { assessYouTubeCollectionItem } = await import("../src/collection/creator-scoring.ts");
  const result = assessYouTubeCollectionItem({
    id: "item-1", source_url: "https://www.youtube.com/channel/UC123",
    source_platform: "youtube", source_type: "creator_channel", observed_at: "2026-12-16T00:00:00Z",
    access_method: "youtube_data_api_v3", permission_context: { public_api_data: true },
    record: {
      channel_id: "UC123", channel_title: "Creator", subscriber_count: "45000",
      query: "automation creators", recent_videos: [
        { view_count: 52000 }, { view_count: 61000 }, { view_count: 74000 },
        { view_count: 68000 }, { view_count: 59000 }
      ],
      evidence: { provider: "youtube_data_api_v3" }
    }
  });
  assert.equal(result.platform, "youtube");
  assert.equal(result.follower_count, 45000);
  assert.equal(result.average_views, 62800);
  assert.equal(result.recommendation, "investigate");
  assert.equal(result.evidence[0].collection_item_id, "item-1");
});

test("YouTube collection mapper rejects search leads and unverified sources", async () => {
  const { assessYouTubeCollectionItem } = await import("../src/collection/creator-scoring.ts");
  assert.throws(() => assessYouTubeCollectionItem({
    id: "item-2", source_url: "https://example.com", source_platform: "web",
    source_type: "search_result", observed_at: null, access_method: "searxng_json",
    permission_context: {}, record: {}
  }), /not a verified YouTube creator-channel record/);
});
