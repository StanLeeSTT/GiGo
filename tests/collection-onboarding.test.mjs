import test from "node:test";
import assert from "node:assert/strict";
import { buildSafeHttpProviderRegistration, buildExternalCollectionProviderRegistration, isSafeHttpProviderRegistrationRequest, isCollectionProviderRegistrationRequest } from "../src/collection/onboarding.ts";

test("safe HTTP provider registration is fixed, non-secret and starts non-healthy", () => {
  const row = buildSafeHttpProviderRegistration("owner-uuid");
  assert.equal(row.provider_key, "gigo_safe_http_batch");
  assert.equal(row.status, "configured");
  assert.deepEqual(row.capabilities, ["web_fetch"]);
  assert.equal(row.configuration.runner, "github_actions");
  assert.equal(JSON.stringify(row).includes("secret"), false);
  assert.equal("api_key" in row.configuration, false);
});

test("provider registration accepts only the exact supported provider key", () => {
  assert.equal(isSafeHttpProviderRegistrationRequest({ provider_key: "gigo_safe_http_batch" }), true);
  assert.equal(isSafeHttpProviderRegistrationRequest({ provider_key: "crawlee" }), false);
  assert.equal(isSafeHttpProviderRegistrationRequest({ provider_key: "gigo_safe_http_batch", status: "healthy" }), false);
  assert.equal(isSafeHttpProviderRegistrationRequest(null), false);
});


test("Apify and Decodo registrations contain only fixed non-secret runner configuration", () => {
  for (const [key, credentialRef] of [["apify", "APIFY_API_TOKEN"], ["decodo", "DECODO_API_KEY"]]) {
    const row = buildExternalCollectionProviderRegistration("owner-uuid", key);
    assert.equal(row.provider_key, key);
    assert.equal(row.status, "configured");
    assert.equal(row.access_mode, "external_service");
    assert.deepEqual(row.capabilities, ["web_fetch"]);
    assert.equal(row.configuration.runner, "github_actions");
    assert.equal(row.configuration.credential_ref, credentialRef);
    assert.equal(row.configuration.authentication, "bearer_secret");
    assert.equal(JSON.stringify(row).includes("test-token"), false);
    assert.equal(JSON.stringify(row).includes("api_key"), false);
  }
});

test("provider registration accepts only a one-key allowlisted request", () => {
  assert.equal(isCollectionProviderRegistrationRequest({ provider_key: "gigo_safe_http_batch" }), true);
  assert.equal(isCollectionProviderRegistrationRequest({ provider_key: "apify" }), true);
  assert.equal(isCollectionProviderRegistrationRequest({ provider_key: "decodo" }), true);
  assert.equal(isCollectionProviderRegistrationRequest({ provider_key: "instagram" }), false);
  assert.equal(isCollectionProviderRegistrationRequest({ provider_key: "apify", status: "healthy" }), false);
  assert.equal(isCollectionProviderRegistrationRequest(null), false);
});


test("SearXNG and YouTube registrations use fixed capability and credential contracts", () => {
  const searxng = buildExternalCollectionProviderRegistration("owner-uuid", "searxng");
  assert.equal(searxng.provider_type, "search");
  assert.deepEqual(searxng.capabilities, ["web_search"]);
  assert.equal(searxng.access_mode, "self_hosted");
  assert.equal(searxng.configuration.network_policy, "runner_loopback_http");
  assert.equal(searxng.configuration.authentication, "none");
  assert.equal("credential_ref" in searxng.configuration, false);
  const youtube = buildExternalCollectionProviderRegistration("owner-uuid", "youtube_data_api");
  assert.equal(youtube.provider_type, "social_api");
  assert.deepEqual(youtube.capabilities, ["social_discovery", "social_metrics", "video_metadata", "lead_discovery"]);
  assert.equal(youtube.configuration.credential_ref, "YOUTUBE_DATA_API_KEY");
  assert.equal(youtube.configuration.authentication, "api_key");
  assert.equal(isCollectionProviderRegistrationRequest({ provider_key: "searxng" }), true);
  assert.equal(isCollectionProviderRegistrationRequest({ provider_key: "youtube_data_api" }), true);
});
