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
