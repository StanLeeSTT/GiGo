export const SAFE_HTTP_PROVIDER_KEY = "gigo_safe_http_batch";

export function buildSafeHttpProviderRegistration(userId: string) {
  return {
    user_id: userId, provider_key: SAFE_HTTP_PROVIDER_KEY, display_name: "GiGo Safe HTTP Batch",
    provider_type: "web_crawl", status: "configured", access_mode: "public_web_permitted",
    capabilities: ["web_fetch"],
    configuration: { execution_mode: "batch_runner", runner: "github_actions", adapter_key: SAFE_HTTP_PROVIDER_KEY, adapter_version: 1, network_policy: "public_https_only", authentication: "none" },
    quota_state: { state: "unknown", max_concurrent_runs: 1 }
  } as const;
}
export function isSafeHttpProviderRegistrationRequest(input: Record<string, unknown> | null): boolean {
  return Boolean(input && Object.keys(input).length === 1 && input.provider_key === SAFE_HTTP_PROVIDER_KEY);
}

export type ExternalCollectionProviderKey = "apify" | "decodo" | "searxng" | "youtube_data_api";
export type SupportedCollectionProviderKey = typeof SAFE_HTTP_PROVIDER_KEY | ExternalCollectionProviderKey;
const externalProviderDefinitions = {
  apify: { displayName: "Apify Web Scraper", credentialRef: "APIFY_API_TOKEN", providerType: "web_crawl", capabilities: ["web_fetch"], networkPolicy: "public_https_only", authentication: "bearer_secret", checkVersion: "apify-web-scraper-v1" },
  decodo: { displayName: "Decodo Web Data API", credentialRef: "DECODO_API_KEY", providerType: "web_crawl", capabilities: ["web_fetch"], networkPolicy: "public_https_only", authentication: "bearer_secret", checkVersion: "decodo-web-data-api-v1" },
  searxng: { displayName: "GiGo Private SearXNG Search", credentialRef: "", providerType: "search", capabilities: ["web_search"], networkPolicy: "runner_loopback_http", authentication: "none", checkVersion: "searxng-json-v1" },
  youtube_data_api: { displayName: "YouTube Data API v3", credentialRef: "YOUTUBE_DATA_API_KEY", providerType: "social_api", capabilities: ["social_discovery", "social_metrics", "video_metadata", "lead_discovery"], networkPolicy: "google_official_api", authentication: "api_key", checkVersion: "youtube-data-api-v1" }
} as const;

/** Credentials are supplied only as server-side runner secrets, never through this API. */
export function buildExternalCollectionProviderRegistration(userId: string, providerKey: ExternalCollectionProviderKey) {
  const definition = externalProviderDefinitions[providerKey];
  return {
    user_id: userId, provider_key: providerKey, display_name: definition.displayName,
    provider_type: definition.providerType, status: "configured", access_mode: providerKey === "searxng" ? "self_hosted" : "external_service",
    capabilities: definition.capabilities,
    configuration: {
      execution_mode: "batch_runner", runner: "github_actions", adapter_key: providerKey, adapter_version: 1,
      network_policy: definition.networkPolicy, authentication: definition.authentication,
      ...(providerKey === "searxng" ? {} : { credential_ref: definition.credentialRef })
    },
    quota_state: { state: providerKey === "youtube_data_api" ? "google_daily_quota_required" : providerKey === "searxng" ? "ephemeral_github_runner" : "owner_quota_required", max_concurrent_runs: 1 }
  } as const;
}
export function isCollectionProviderRegistrationRequest(input: Record<string, unknown> | null): input is { provider_key: SupportedCollectionProviderKey } {
  return Boolean(input && Object.keys(input).length === 1
    && (input.provider_key === SAFE_HTTP_PROVIDER_KEY || input.provider_key === "apify" || input.provider_key === "decodo"
      || input.provider_key === "searxng" || input.provider_key === "youtube_data_api"));
}
