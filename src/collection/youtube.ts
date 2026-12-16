import type { CollectionAdapter, CollectionExecutionContext } from "./types";

const API = "https://www.googleapis.com/youtube/v3";
const MAX_RESPONSE_BYTES = 1024 * 1024;
const MAX_RECENT_VIDEOS = 5;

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

function apiUrl(path: string, params: Record<string, string>, apiKey: string): URL {
  const url = new URL(API + path);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  url.searchParams.set("key", apiKey);
  return url;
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
      const maxResults = Math.min(Math.max(Number(input.max_results ?? 10), 1), 25);
      const completed = Boolean(context.checkpoint?.search_completed);
      let requests = Number(context.checkpoint?.requests ?? 0);
      let items = 0;
      if (!completed) {
        // search.list has a separate 100-unit cost; no automatic pagination.
        await context.reserveProviderUsage(100);
        const search = await readJson(await fetcher(apiUrl("/search", {
          part: "snippet", type: "channel", q: query, maxResults: String(maxResults),
          ...(regionCode ? { regionCode } : {})
        }, apiKey), { headers: { accept: "application/json" }, signal: context.signal, redirect: "error" }));
        requests++;
        const searchItems = Array.isArray(search.items) ? search.items : [];
        const ids = searchItems.map((raw) => {
          const row = raw as Record<string, unknown>;
          const id = row.id as Record<string, unknown> | undefined;
          const snippet = row.snippet as Record<string, unknown> | undefined;
          return {
            channelId: typeof id?.channelId === "string" ? id.channelId : "",
            title: typeof snippet?.title === "string" ? snippet.title : ""
          };
        }).filter((row) => /^UC[a-zA-Z0-9_-]{22}$/.test(row.channelId));
        const unique = [...new Map(ids.map((row) => [row.channelId, row])).values()];
        const channels: Record<string, unknown>[] = [];
        if (unique.length) {
          await context.reserveProviderUsage(1);
          const channelPayload = await readJson(await fetcher(apiUrl("/channels", {
            part: "snippet,statistics,contentDetails",
            id: unique.map((row) => row.channelId).join(",")
          }, apiKey), { headers: { accept: "application/json" }, signal: context.signal, redirect: "error" }));
          requests++;
          channels.push(...(Array.isArray(channelPayload.items) ? channelPayload.items as Record<string, unknown>[] : []));
        }

        // Sample up to five most recent uploads per channel. One playlistItems.list
        // call costs one unit per channel; a single videos.list call enriches up to 50 IDs.
        const channelSamples = new Map<string, { videos: { videoId: string; publishedAt: string | null; title: string | null }[]; uploadsPlaylistId: string | null }>();
        const videoIds: string[] = [];
        for (const channel of channels) {
          if (context.signal.aborted) throw new Error("Collection cancelled.");
          const channelId = typeof channel.id === "string" ? channel.id : "";
          const details = channel.contentDetails as Record<string, unknown> | undefined;
          const playlists = details?.relatedPlaylists as Record<string, unknown> | undefined;
          const uploads = typeof playlists?.uploads === "string" ? playlists.uploads : null;
          const samples: { videoId: string; publishedAt: string | null; title: string | null }[] = [];
          if (uploads) {
            await context.reserveProviderUsage(1);
            const playlist = await readJson(await fetcher(apiUrl("/playlistItems", {
              part: "snippet,contentDetails", playlistId: uploads, maxResults: String(MAX_RECENT_VIDEOS)
            }, apiKey), { headers: { accept: "application/json" }, signal: context.signal, redirect: "error" }));
            requests++;
            for (const raw of (Array.isArray(playlist.items) ? playlist.items : [])) {
              const row = raw as Record<string, unknown>;
              const snippet = row.snippet as Record<string, unknown> | undefined;
              const details = row.contentDetails as Record<string, unknown> | undefined;
              const videoId = typeof details?.videoId === "string" ? details.videoId : "";
              if (!videoId) continue;
              samples.push({
                videoId,
                publishedAt: typeof details?.videoPublishedAt === "string" ? details.videoPublishedAt : typeof snippet?.publishedAt === "string" ? snippet.publishedAt : null,
                title: typeof snippet?.title === "string" ? snippet.title.slice(0, 300) : null
              });
              videoIds.push(videoId);
            }
          }
          channelSamples.set(channelId, { videos: samples, uploadsPlaylistId: uploads });
        }

        const videoStats = new Map<string, { title: string | null; publishedAt: string | null; viewCount: number | null; likeCount: number | null; commentCount: number | null }>();
        const uniqueVideoIds = [...new Set(videoIds)].slice(0, 50);
        if (uniqueVideoIds.length) {
          await context.reserveProviderUsage(1);
          const videos = await readJson(await fetcher(apiUrl("/videos", {
            part: "snippet,statistics", id: uniqueVideoIds.join(",")
          }, apiKey), { headers: { accept: "application/json" }, signal: context.signal, redirect: "error" }));
          requests++;
          for (const raw of (Array.isArray(videos.items) ? videos.items : [])) {
            const row = raw as Record<string, unknown>;
            const snippet = row.snippet as Record<string, unknown> | undefined;
            const stats = row.statistics as Record<string, unknown> | undefined;
            const numeric = (value: unknown) => typeof value === "string" && /^\d+$/.test(value) ? Number(value) : null;
            if (typeof row.id !== "string") continue;
            videoStats.set(row.id, {
              title: typeof snippet?.title === "string" ? snippet.title.slice(0, 300) : null,
              publishedAt: typeof snippet?.publishedAt === "string" ? snippet.publishedAt : null,
              viewCount: numeric(stats?.viewCount),
              likeCount: numeric(stats?.likeCount),
              commentCount: numeric(stats?.commentCount)
            });
          }
        }

        for (const channel of channels) {
          const channelId = typeof channel.id === "string" ? channel.id : "";
          if (!channelId) continue;
          const snippet = channel.snippet as Record<string, unknown> | undefined;
          const stats = channel.statistics as Record<string, unknown> | undefined;
          const sample = channelSamples.get(channelId);
          const recentVideos = (sample?.videos ?? []).map((video) => {
            const measured = videoStats.get(video.videoId);
            return {
              video_id: video.videoId, url: "https://www.youtube.com/watch?v=" + video.videoId,
              title: measured?.title ?? video.title, published_at: measured?.publishedAt ?? video.publishedAt,
              view_count: measured?.viewCount ?? null, like_count: measured?.likeCount ?? null,
              comment_count: measured?.commentCount ?? null,
              evidence: { provider: "youtube_data_api_v3", observed_at: new Date().toISOString(), fields: ["title", "published_at", "view_count", "like_count", "comment_count"] }
            };
          });
          const views = recentVideos.map((video) => video.view_count).filter((value): value is number => typeof value === "number");
          const sortedViews = [...views].sort((a, b) => a - b);
          const median = sortedViews.length ? (sortedViews.length % 2
            ? sortedViews[(sortedViews.length - 1) / 2]
            : (sortedViews[sortedViews.length / 2 - 1] + sortedViews[sortedViews.length / 2]) / 2) : null;
          const average = views.length ? Math.round(views.reduce((sum, value) => sum + value, 0) / views.length) : null;
          const url = "https://www.youtube.com/channel/" + channelId;
          const observedAt = new Date().toISOString();
          await context.emitItem({
            itemKey: await digest(url), sourceUrl: url, sourcePlatform: "youtube", sourceType: "creator_channel",
            observedAt, accessMethod: "youtube_data_api_v3",
            permissionContext: { provider: "youtube_data_api", public_api_data: true, oauth_user_data: false },
            record: {
              platform: "youtube", channel_id: channelId,
              channel_title: typeof snippet?.title === "string" ? snippet.title : "",
              description: typeof snippet?.description === "string" ? snippet.description.slice(0, 2000) : null,
              custom_url: typeof snippet?.customUrl === "string" ? snippet.customUrl : null,
              published_at: typeof snippet?.publishedAt === "string" ? snippet.publishedAt : null,
              country: typeof snippet?.country === "string" ? snippet.country : null,
              subscriber_count: typeof stats?.subscriberCount === "string" ? stats.subscriberCount : null,
              video_count: typeof stats?.videoCount === "string" ? stats.videoCount : null,
              total_view_count: typeof stats?.viewCount === "string" ? stats.viewCount : null,
              hidden_subscriber_count: stats?.hiddenSubscriberCount === true,
              uploads_playlist_id: sample?.uploadsPlaylistId ?? null,
              recent_video_sample_count: recentVideos.length,
              recent_video_view_sample_count: views.length,
              recent_average_views: average,
              recent_median_views: median,
              recent_videos: recentVideos,
              evidence: {
                source_url: url, provider: "youtube_data_api_v3", observed_at: observedAt,
                fields: ["channel_title", "subscriber_count", "video_count", "total_view_count", "country", "published_at"],
                recent_video_sample_count: recentVideos.length,
                recent_video_stats_url: "https://www.youtube.com/channel/" + channelId + "/videos"
              },
              query,
              metrics_note: "Recent view average and median are calculated only from the bounded sample of the five latest uploads with public view counts. Likes and comments are sampled public counts, not an engagement rate. Missing or hidden metrics remain unknown."
            }
          });
          items++;
        }
      }
      const checkpoint = { search_completed: true, requests };
      await context.reportProgress({ pages: 1, items, requests, checkpoint });
      return { status: "completed", counters: { pages: 1, items, requests }, checkpoint };
    }
  };
}
