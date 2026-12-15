import type { CollectionAdapter, CollectionExecutionContext } from "./types";

const API = "https://www.googleapis.com/youtube/v3";
const MAX_RESPONSE_BYTES = 1024 * 1024;

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) throw new Error("YouTube API response exceeded the size limit.");
  const text = await response.text();
  if (text.length > MAX_RESPONSE_BYTES) throw new Error("YouTube API response exceeded the size limit.");
  const payload: unknown = JSON.parse(text);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("YouTube API returned invalid JSON.");
  if (!response.ok) {
    const error = (payload as Record<string, unknown>).error as Record<string, unknown> | undefined;
    const message = typeof error?.message === "string" ? error.message.slice(0, 180) : "request rejected";
    throw new Error("YouTube Data API request failed (HTTP " + response.status + "): " + message);
  }
  return payload as Record<string, unknown>;
}

async function digest(value: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), (v) => v.toString(16).padStart(2, "0")).join("");
}

export function createYouTubeAdapter(apiKey: string, fetcher: typeof fetch = fetch): CollectionAdapter {
  if (!apiKey || apiKey.length > 512) throw new Error("YouTube Data API key is not configured.");
  return {
    key: "youtube_data_api",
    executionModes: ["batch_runner", "external_api", "worker_fetch"],
    supports: (capabilities) => capabilities.every((capability) => ["social_discovery", "social_metrics", "video_metadata", "lead_discovery"].includes(capability)),
    async execute(_actor, input, context: CollectionExecutionContext) {
      const query = String(input.query ?? "").trim();
      const regionCode = typeof input.region_code === "string" ? input.region_code : undefined;
      const maxResults = Math.min(Number(input.max_results ?? 10), 25);
      const completed = Boolean(context.checkpoint?.search_completed);
      let requests = Number(context.checkpoint?.requests ?? 0);
      let items = 0;
      if (!completed) {
        // search.list has its own 100-request/day default bucket; never paginate implicitly.
        await context.reserveProviderUsage(100);
        const searchUrl = new URL(API + "/search");
        searchUrl.searchParams.set("part", "snippet");
        searchUrl.searchParams.set("type", "channel");
        searchUrl.searchParams.set("q", query);
        searchUrl.searchParams.set("maxResults", String(maxResults));
        searchUrl.searchParams.set("key", apiKey);
        if (regionCode) searchUrl.searchParams.set("regionCode", regionCode);
        const search = await readJson(await fetcher(searchUrl, { headers: { accept: "application/json" }, signal: context.signal, redirect: "error" }));
        requests++;
        const searchItems = Array.isArray(search.items) ? search.items : [];
        const ids = searchItems.map((raw) => {
          const row = raw as Record<string, unknown>;
          const id = row.id as Record<string, unknown> | undefined;
          const snippet = row.snippet as Record<string, unknown> | undefined;
          return { channelId: typeof id?.channelId === "string" ? id.channelId : "", title: typeof snippet?.title === "string" ? snippet.title : "", description: typeof snippet?.description === "string" ? snippet.description : "", publishedAt: typeof snippet?.publishedAt === "string" ? snippet.publishedAt : null };
        }).filter((row) => /^UC[a-zA-Z0-9_-]{22}$/.test(row.channelId));
        const unique = [...new Map(ids.map((row) => [row.channelId, row])).values()];
        if (unique.length) {
          // channels.list costs one unit per request, independent of result count.
          await context.reserveProviderUsage(1);
          const channelUrl = new URL(API + "/channels");
          channelUrl.searchParams.set("part", "snippet,statistics,contentDetails");
          channelUrl.searchParams.set("id", unique.map((row) => row.channelId).join(","));
          channelUrl.searchParams.set("key", apiKey);
          const channelPayload = await readJson(await fetcher(channelUrl, { headers: { accept: "application/json" }, signal: context.signal, redirect: "error" }));
          requests++;
          const channels = Array.isArray(channelPayload.items) ? channelPayload.items : [];
          for (const raw of channels) {
            const row = raw as Record<string, unknown>;
            const snippet = row.snippet as Record<string, unknown> | undefined;
            const stats = row.statistics as Record<string, unknown> | undefined;
            const channelId = typeof row.id === "string" ? row.id : "";
            if (!channelId) continue;
            const title = typeof snippet?.title === "string" ? snippet.title : unique.find((item) => item.channelId === channelId)?.title ?? "";
            const url = "https://www.youtube.com/channel/" + channelId;
            await context.emitItem({
              itemKey: await digest(url), sourceUrl: url, sourcePlatform: "youtube", sourceType: "creator_channel",
              observedAt: new Date().toISOString(), accessMethod: "youtube_data_api_v3",
              permissionContext: { provider: "youtube_data_api", public_api_data: true, oauth_user_data: false },
              record: {
                platform: "youtube", channel_id: channelId, channel_title: title,
                description: typeof snippet?.description === "string" ? snippet.description.slice(0, 2000) : null,
                custom_url: typeof snippet?.customUrl === "string" ? snippet.customUrl : null,
                published_at: typeof snippet?.publishedAt === "string" ? snippet.publishedAt : null,
                country: typeof snippet?.country === "string" ? snippet.country : null,
                subscriber_count: typeof stats?.subscriberCount === "string" ? stats.subscriberCount : null,
                video_count: typeof stats?.videoCount === "string" ? stats.videoCount : null,
                total_view_count: typeof stats?.viewCount === "string" ? stats.viewCount : null,
                hidden_subscriber_count: stats?.hiddenSubscriberCount === true,
                uploads_playlist_id: typeof (row.contentDetails as Record<string, unknown> | undefined)?.relatedPlaylists === "object"
                  ? ((row.contentDetails as Record<string, unknown>).relatedPlaylists as Record<string, unknown>).uploads ?? null : null,
                evidence: { source_url: url, provider: "youtube_data_api_v3", observed_at: new Date().toISOString(), fields: ["channel_title","subscriber_count","video_count","total_view_count","country","published_at"] },
                query, metrics_note: "Subscriber and lifetime view counts are official API snapshots; recent average views and engagement are not inferred."
              }
            });
            items++;
          }
        }
      }
      const checkpoint = { search_completed: true, requests };
      await context.reportProgress({ pages: 1, items, requests, checkpoint });
      return { status: "completed", counters: { pages: 1, items, requests }, checkpoint };
    }
  };
}
