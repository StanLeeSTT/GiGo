import type { CollectionAdapter, CollectionExecutionContext } from "./types";

const MAX_RESPONSE_BYTES = 1024 * 1024;
const MAX_RESULTS = 25;

function parseBase(value: string): URL {
  const url = new URL(value);
  const loopback = url.hostname === "127.0.0.1" || url.hostname === "localhost" || url.hostname === "[::1]";
  if (!loopback || url.protocol !== "http:" || url.username || url.password || url.search || url.hash
      || url.port !== "8888" || url.pathname !== "/") {
    throw new Error("GiGo SearXNG must use HTTP on the local runner loopback address only.");
  }
  return url;
}

async function boundedJson(response: Response): Promise<Record<string, unknown>> {
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) throw new Error("SearXNG response exceeded the size limit.");
  if (!response.body) throw new Error("SearXNG returned an empty response.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES) { await reader.cancel(); throw new Error("SearXNG response exceeded the size limit."); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("SearXNG returned an invalid response.");
  return value as Record<string, unknown>;
}

async function digest(value: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), (v) => v.toString(16).padStart(2, "0")).join("");
}

export function createSearxngAdapter(baseUrl = "http://127.0.0.1:8888", fetcher: typeof fetch = fetch): CollectionAdapter {
  const base = parseBase(baseUrl);
  return {
    key: "searxng",
    executionModes: ["batch_runner"],
    supports: (capabilities) => capabilities.every((capability) => capability === "web_search"),
    async execute(_actor, input, context: CollectionExecutionContext) {
      const queries = input.queries as string[];
      const maxResults = Math.min(Number(input.max_results ?? 10), MAX_RESULTS);
      const completed = new Set(Array.isArray(context.checkpoint?.completed_queries) ? context.checkpoint.completed_queries as string[] : []);
      let requests = Number(context.checkpoint?.requests ?? 0);
      let items = 0;
      for (const query of queries) {
        if (context.signal.aborted) throw new Error("Collection cancelled.");
        if (completed.has(query)) continue;
        await context.reserveProviderUsage(1);
        const endpoint = new URL("/search", base);
        endpoint.searchParams.set("q", query);
        endpoint.searchParams.set("format", "json");
        endpoint.searchParams.set("safesearch", "1");
        endpoint.searchParams.set("language", "all");
        const response = await fetcher(endpoint, {
          headers: { accept: "application/json" },
          signal: context.signal,
          redirect: "error"
        });
        requests++;
        if (!response.ok) throw new Error("SearXNG search failed with HTTP " + response.status + ".");
        const payload = await boundedJson(response);
        const results = Array.isArray(payload.results) ? payload.results.slice(0, maxResults) : [];
        for (const raw of results) {
          if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
          const row = raw as Record<string, unknown>;
          if (typeof row.url !== "string" || typeof row.title !== "string") continue;
          let source: URL;
          try { source = new URL(row.url); } catch { continue; }
          if (source.protocol !== "https:" || source.username || source.password || !source.hostname.includes(".")) continue;
          const url = source.toString();
          const itemKey = await digest(url);
          await context.emitItem({
            itemKey, sourceUrl: url, sourcePlatform: "web", sourceType: "search_result",
            observedAt: new Date().toISOString(), accessMethod: "searxng_json_search",
            permissionContext: { provider: "searxng", private_search_instance: true, public_result_url: true, authenticated_target_access: false },
            record: {
              url, title: row.title.slice(0, 500),
              snippet: typeof row.content === "string" ? row.content.slice(0, 2000) : null,
              engine: typeof row.engine === "string" ? row.engine.slice(0, 80) : null,
              category: typeof row.category === "string" ? row.category.slice(0, 80) : null,
              query, result_position: typeof row.position === "number" ? row.position : null,
              provider: "searxng", metrics_verified: false
            }
          });
          items++;
        }
        completed.add(query);
        await context.reportProgress({ pages: completed.size, items, requests, checkpoint: { completed_queries: [...completed], requests } });
      }
      return { status: "completed", counters: { pages: completed.size, items, requests }, checkpoint: { completed_queries: [...completed], requests } };
    }
  };
}
