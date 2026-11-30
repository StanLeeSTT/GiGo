export type CollectionDispatchResult =
  | { status: "dispatched" }
  | { status: "not_configured" }
  | { status: "failed" };

function trustedWorkflowRef(value?: string): string {
  const ref = typeof value === "string" && value.trim() ? value.trim() : "main";
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]{0,119}$/.test(ref)
    || ref.includes("..") || ref.includes("//") || ref.endsWith("/")) return "main";
  return ref;
}

/**
 * Dispatch the trusted GitHub Actions runner for already-queued collection jobs.
 * The token and optional ref are server-side configuration; never accept a ref
 * from the browser or job payload. Production defaults to main, while a trusted Worker can select another ref
 * after the workflow exists on GitHub's default branch. This does not bypass
 * GitHub's workflow_dispatch default-branch requirement.
 */
export async function dispatchCollectionBatch(
  token: string | undefined,
  fetcher: typeof fetch = fetch,
  runnerRef?: string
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
        body: JSON.stringify({ ref: trustedWorkflowRef(runnerRef) }),
        signal: AbortSignal.timeout(8000)
      }
    );
    return response.status === 204 ? { status: "dispatched" } : { status: "failed" };
  } catch {
    return { status: "failed" };
  }
}
