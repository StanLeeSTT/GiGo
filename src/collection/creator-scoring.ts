const WEIGHTS = {
  audience_fit: 20,
  authenticity_engagement: 20,
  credibility_reputation: 15,
  reach_consistency: 10,
  commercial_potential: 15,
  brand_values: 10,
  operational_readiness: 5,
  legal_rights_readiness: 5
} as const;

type Dimension = keyof typeof WEIGHTS;
export interface CreatorAssessmentInput {
  platform: string;
  name: string;
  profile_url: string;
  niche?: string | null;
  follower_count?: number | null;
  recent_views?: number[];
  evidence?: unknown[];
  verified_dimensions?: Partial<Record<Dimension, boolean>>;
  has_competing_offer?: boolean | null;
  verified_fraud_or_impersonation?: boolean;
  rights_or_safety_blocker?: boolean;
}

function safeCount(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/**
 * Converts verified public creator facts into the existing Partner Studio candidate
 * shape. Unknown dimensions are deliberately omitted; no score is fabricated.
 */
export function assessCreatorCandidate(input: CreatorAssessmentInput) {
  const views = (input.recent_views ?? []).filter((value) => Number.isSafeInteger(value) && value >= 0).slice(0, 5);
  const followerCount = safeCount(input.follower_count);
  const medianViews = median(views);
  const components: Partial<Record<Dimension, number>> = {};
  for (const key of Object.keys(WEIGHTS) as Dimension[]) {
    if (input.verified_dimensions?.[key] === true) components[key] = WEIGHTS[key];
    else if (input.verified_dimensions?.[key] === false) components[key] = 0;
  }

  // Reach is the only dimension inferred from channel/video statistics, and only
  // when at least three distinct recent uploads have public view counts.
  if (views.length >= 3) {
    const max = Math.max(...views);
    const spread = medianViews && medianViews > 0 ? max / medianViews : max === 0 ? 1 : Infinity;
    components.reach_consistency = spread <= 4 ? WEIGHTS.reach_consistency : 0;
  }

  const dueDiligence = {
    hard_stop: input.has_competing_offer === true
      || input.verified_fraud_or_impersonation === true
      || input.rights_or_safety_blocker === true,
    hard_stop_reasons: [
      ...(input.has_competing_offer === true ? ["verified_direct_competing_offer"] : []),
      ...(input.verified_fraud_or_impersonation === true ? ["verified_fraud_or_impersonation"] : []),
      ...(input.rights_or_safety_blocker === true ? ["rights_or_safety_blocker"] : [])
    ],
    audience_range_check: followerCount === null ? "unknown" : followerCount >= 10000 && followerCount <= 100000 ? "within_target" : "outside_target",
    recent_views_sample_count: views.length,
    recent_views_median: medianViews,
    missing_dimensions: (Object.keys(WEIGHTS) as Dimension[]).filter((key) => typeof components[key] !== "number")
  };
  const complete = (Object.keys(WEIGHTS) as Dimension[]).every((key) => typeof components[key] === "number");
  const total = complete ? (Object.keys(WEIGHTS) as Dimension[]).reduce((sum, key) => sum + (components[key] ?? 0), 0) : null;
  const recommendation = dueDiligence.hard_stop ? "hard_stop"
    : total === null ? "investigate"
    : total >= 80 ? "shortlist"
    : total >= 65 ? "investigate" : "not_recommend";

  return {
    name: input.name.trim().slice(0, 200),
    platform: input.platform.trim().toLowerCase().slice(0, 80),
    profile_url: input.profile_url,
    niche: input.niche?.trim().slice(0, 240) || null,
    follower_count: followerCount,
    average_views: views.length ? Math.round(views.reduce((sum, value) => sum + value, 0) / views.length) : null,
    has_competing_offer: input.has_competing_offer ?? null,
    score_components: components,
    total_score: total,
    recommendation,
    evidence: Array.isArray(input.evidence) ? input.evidence.slice(0, 30) : [],
    due_diligence: dueDiligence
  };
}

export interface CollectionCreatorItem {
  id: string;
  source_url: string | null;
  source_platform: string | null;
  source_type: string;
  observed_at: string | null;
  access_method: string;
  permission_context: Record<string, unknown>;
  record: Record<string, unknown>;
}

/** Build a Partner Studio draft only from a supported, owner-visible collection item. */
export function assessYouTubeCollectionItem(item: CollectionCreatorItem) {
  const record = item.record;
  if (item.source_platform !== "youtube" || item.source_type !== "creator_channel"
    || item.access_method !== "youtube_data_api_v3" || !item.source_url
    || typeof record.channel_id !== "string" || typeof record.channel_title !== "string") {
    throw new Error("Collection item is not a verified YouTube creator-channel record.");
  }
  const followerRaw = record.subscriber_count;
  const followerCount = typeof followerRaw === "string" && /^[0-9]+$/.test(followerRaw) && Number.isSafeInteger(Number(followerRaw)) ? Number(followerRaw) : null;
  const videos = Array.isArray(record.recent_videos) ? record.recent_videos : [];
  const views = videos.slice(0, 5).map((video) => {
    if (!video || typeof video !== "object") return null;
    const value = (video as Record<string, unknown>).view_count;
    return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
  }).filter((value): value is number => value !== null);
  const provenance = {
    collection_item_id: item.id,
    source_url: item.source_url,
    source_platform: item.source_platform,
    observed_at: item.observed_at,
    access_method: item.access_method,
    permission_context: item.permission_context,
    channel_evidence: record.evidence ?? null,
    recent_video_sample: videos.slice(0, 5)
  };
  return assessCreatorCandidate({
    platform: "youtube",
    name: record.channel_title,
    profile_url: item.source_url,
    niche: typeof record.query === "string" ? record.query : null,
    follower_count: followerCount,
    recent_views: views,
    evidence: [provenance]
  });
}
