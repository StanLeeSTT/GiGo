const API_ORIGIN = "https://gigo-api.thegreatmind601.workers.dev";

export async function onRequest({ request }) {
  const incomingUrl = new URL(request.url);
  const upstreamUrl = new URL(incomingUrl.pathname + incomingUrl.search, API_ORIGIN);

  // This is a fixed-origin API bridge, not a general-purpose URL proxy.
  // Preserve the original method, body, authorization and Origin headers so
  // the Worker can enforce its existing method and exact-origin checks.
  return fetch(new Request(upstreamUrl.toString(), request));
}
