import type { CollectionActorDefinition } from "./types";

export interface PublicPageInput extends Record<string, unknown> { urls: string[]; max_pages?: number; }
export interface CreatorSearchInput extends Record<string, unknown> { queries: string[]; max_results?: number; }
export interface YouTubeDiscoveryInput extends Record<string, unknown> { query: string; max_results?: number; region_code?: string; }

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function isPermittedPublicUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length < 12 || value.length > 2048) return false;
  try {
    const url = new URL(value), host = url.hostname.toLowerCase().replace(/^\\[|\\]$/g, "");
    if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) return false;
    if (!host.includes(".") || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return false;
    if (/^[0-9.]+$/.test(host) || host.includes(":")) return false;
    if (host.split(".").some((label) => !label || label.length > 63 || label.startsWith("-") || label.endsWith("-"))) return false;
    return true;
  } catch { return false; }
}
function validQueries(value: unknown): value is string[] {
  return Array.isArray(value) && value.length >= 1 && value.length <= 5
    && value.every((query) => typeof query === "string" && query.trim().length >= 3 && query.length <= 240)
    && new Set(value.map((query) => query.trim().toLowerCase())).size === value.length;
}

export const collectionActors: readonly CollectionActorDefinition[] = [
  {
    key: "public_page_metadata", version: 1, name: "Public Page Metadata",
    description: "Collects basic metadata from explicitly supplied public web pages where access is permitted. Does not log in, bypass controls or collect private data.",
    category: "web_crawl", requiredCapabilities: ["web_fetch"],
    policyTags: ["public_web_only", "robots_and_terms_required", "no_authentication", "no_private_data"],
    inputSchema: { type: "object", properties: { urls: { type: "array", minItems: 1, maxItems: 10, items: { type: "string", format: "uri", maxLength: 2048 } }, max_pages: { type: "integer", minimum: 1, maximum: 10, default: 5 } }, required: ["urls"], additionalProperties: false },
    outputSchema: { type: "object", properties: { url: { type: "string" }, title: { type: ["string", "null"] }, description: { type: ["string", "null"] }, canonical_url: { type: ["string", "null"] } }, required: ["url"] },
    maxItems: 10, maxDurationMs: 90000,
    validateInput(value: unknown): value is PublicPageInput {
      if (!isRecord(value) || Object.keys(value).some((key) => !["urls", "max_pages"].includes(key))) return false;
      if (!Array.isArray(value.urls) || value.urls.length < 1 || value.urls.length > 10 || value.urls.some((url) => !isPermittedPublicUrl(url))) return false;
      if (new Set(value.urls.map((url) => new URL(url).href)).size !== value.urls.length) return false;
      return value.max_pages === undefined || (Number.isInteger(value.max_pages) && Number(value.max_pages) >= 1 && Number(value.max_pages) <= 10);
    }
  },
  {
    key: "creator_search", version: 1, name: "Evidence-backed Creator Search",
    description: "Searches a configured private SearXNG instance for public creator/channel pages. Search snippets are leads only; audience metrics and contact details remain unknown until separately verified.",
    category: "social_discovery", requiredCapabilities: ["web_search"],
    policyTags: ["public_search_only", "evidence_required", "no_metric_inference", "no_contact", "no_authentication"],
    inputSchema: { type: "object", properties: { queries: { type: "array", minItems: 1, maxItems: 5, items: { type: "string", minLength: 3, maxLength: 240 } }, max_results: { type: "integer", minimum: 1, maximum: 10, default: 10 } }, required: ["queries"], additionalProperties: false },
    outputSchema: { type: "object", properties: { url: { type: "string" }, title: { type: "string" }, snippet: { type: ["string", "null"] }, query: { type: "string" }, metrics_verified: { const: false } }, required: ["url", "title", "query", "metrics_verified"] },
    maxItems: 125, maxDurationMs: 120000,
    validateInput(value: unknown): value is CreatorSearchInput {
      return isRecord(value) && Object.keys(value).every((key) => ["queries", "max_results"].includes(key))
        && validQueries(value.queries)
        && (value.max_results === undefined || (Number.isInteger(value.max_results) && Number(value.max_results) >= 1 && Number(value.max_results) <= 10));
    }
  },
  {
    key: "youtube_creator_discovery", version: 1, name: "YouTube Creator Discovery",
    description: "Uses the official YouTube Data API to discover public channels and retrieve channel-level statistics with explicit observation provenance.",
    category: "social_discovery", requiredCapabilities: ["social_discovery", "social_metrics", "video_metadata"],
    policyTags: ["official_api_only", "quota_reserved", "public_data_only", "no_metric_inference", "no_contact"],
    inputSchema: { type: "object", properties: { query: { type: "string", minLength: 3, maxLength: 200 }, max_results: { type: "integer", minimum: 1, maximum: 10, default: 10 }, region_code: { type: "string", pattern: "^[A-Z]{2}$" } }, required: ["query"], additionalProperties: false },
    outputSchema: { type: "object", properties: { channel_id: { type: "string" }, channel_title: { type: "string" }, subscriber_count: { type: ["string", "null"] }, video_count: { type: ["string", "null"] }, total_view_count: { type: ["string", "null"] }, evidence: { type: "object" } }, required: ["channel_id", "channel_title", "evidence"] },
    maxItems: 10, maxDurationMs: 180000,
    validateInput(value: unknown): value is YouTubeDiscoveryInput {
      return isRecord(value) && Object.keys(value).every((key) => ["query", "max_results", "region_code"].includes(key))
        && typeof value.query === "string" && value.query.trim().length >= 3 && value.query.length <= 200
        && (value.max_results === undefined || (Number.isInteger(value.max_results) && Number(value.max_results) >= 1 && Number(value.max_results) <= 10))
        && (value.region_code === undefined || (typeof value.region_code === "string" && /^[A-Z]{2}$/.test(value.region_code)));
    }
  }
];

export function listCollectionActors(): CollectionActorDefinition[] { return collectionActors.map((actor) => ({ ...actor })); }
export function getCollectionActor(key: string, version?: number): CollectionActorDefinition | null {
  return collectionActors.find((candidate) => candidate.key === key && (version === undefined || candidate.version === version)) ?? null;
}
