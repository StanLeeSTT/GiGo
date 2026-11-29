export type CollectionDispatchResult =
  | { status: "dispatched" }
  | { status: "not_configured" }
  | { status: "failed" };

/**
 * Dispatch the trusted GitHub Actions runner for one or more already-queued,
 * owner-approved collection jobs. The token is a server-only, repository-scoped
 * Actions:write credential. Never include it in logs or API responses.
 */
export async function dispatchCollectionBatch(
  token: string | undefined,
  fetcher: typeof fetch = fetch
): Promise<CollectionDispatchResult> {
  if (!token?.trim()) return { status: "not_configured" };
  try {
    const response = await fetcher(
      "https://api.github.com/repos/StanLeeSTT/GiGo/actions/workflows/collection-batch.yml/dispatches",
      {
        method: "POST",
        headers: {
          authorization: "Bearer " + token.trim(),
          accept: "application/vnd.github+json",
          "content-type": "application/json",
          "x-github-api-version": "2022-11-28",
          "user-agent": "GiGo-Collection-Dispatcher"
        },
        body: JSON.stringify({ ref: "feat/universal-collection-engine" }),
        signal: AbortSignal.timeout(8000)
      }
    );
    return response.status === 204 ? { status: "dispatched" } : { status: "failed" };
  } catch {
    return { status: "failed" };
  }
}
