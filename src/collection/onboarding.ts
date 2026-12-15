export const SAFE_HTTP_PROVIDER_KEY = "gigo_safe_http_batch";

export function buildSafeHttpProviderRegistration(userId: string) {
  return {
    user_id: userId,
    provider_key: SAFE_HTTP_PROVIDER_KEY,
    display_name: "GiGo Safe HTTP Batch",
    provider_type: "web_crawl",
    status: "configured",
    access_mode: "public_web_permitted",
    capabilities: ["web_fetch"],
    configuration: {
      execution_mode: "batch_runner",
      runner: "github_actions",
      adapter_key: SAFE_HTTP_PROVIDER_KEY,
      adapter_version: 1,
      network_policy: "public_https_only",
      authentication: "none"
    },
    quota_state: { state: "unknown", max_concurrent_runs: 1 }
  } as const;
}

export function isSafeHttpProviderRegistrationRequest(input: Record<string, unknown> | null): boolean {
  return Boolean(input && Object.keys(input).length === 1 && input.provider_key === SAFE_HTTP_PROVIDER_KEY);
}


export type ExternalCollectionProviderKey = "apify" | "decodo" | "searxng" | "youtube_data_api";
export type SupportedCollectionProviderKey = typeof SAFE_HTTP_PROVIDER_KEY | ExternalCollectionProviderKey;

const externalProviderDefinitions = {
  apify: {
    displayName: "Apify Web Scraper",
    credentialRef: "APIFY_API_TOKEN",
    checkVersion: "apify-web-scraper-v1"
  },
  decodo: {
    displayName: "Decodo Web Data API",
    credentialRef: "DECODO_API_KEY",
    checkVersion: "decodo-web-data-api-v1"
  }
} as const;

/**
 * Creates a non-secret provider record. Credentials are supplied only as
 * GitHub Actions repository secrets and are never accepted by this API.
 */
export function buildExternalCollectionProviderRegistration(
  userId: string,
  providerKey: ExternalCollectionProviderKey
) {
  const definition = externalProviderDefinitions[providerKey];
  return {
    user_id: userId,
    provider_key: providerKey,
    display_name: definition.displayName,
    provider_type: "web_crawl",
    status: "configured",
    access_mode: "external_service",
    capabilities: ["web_fetch"],
    configuration: {
      execution_mode: "batch_runner",
      runner: "github_actions",
      adapter_key: providerKey,
      adapter_version: 1,
      network_policy: "public_https_only",
      authentication: "bearer_secret",
      credential_ref: definition.credentialRef
    },
    quota_state: { state: providerKey === "youtube_data_api" ? "google_daily_quota_required" : providerKey === "searxng" ? "self_hosted_capacity_required" : "owner_quota_required", max_concurrent_runs: 1 }
  } as const;
}

export function isCollectionProviderRegistrationRequest(
  input: Record<string, unknown> | null
): input is { provider_key: SupportedCollectionProviderKey } {
  return Boolean(input && Object.keys(input).length === 1
    && (input.provider_key === SAFE_HTTP_PROVIDER_KEY
      || input.provider_key === "apify"
      || input.provider_key === "decodo"\n      || input.provider_key === "searxng"\n      || input.provider_key === "youtube_data_api"));
}
