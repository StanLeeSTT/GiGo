# GiGo external provider readiness

Last audited: 2027-01-01. This document distinguishes code support, configuration, live verification and permission to execute. A registered tool is not automatically a connected provider.

## Provider matrix

| Provider / capability | Current evidence | Remaining gate |
|---|---|---|
| Telegram | One owner connection is enabled in production; bot/webhook health check is being added. | Run Settings → Verify bot and webhook; resolve any webhook mismatch. |
| Whop | Read-only account verification exists; management adapter is present. Previous account-ID mismatch caused the integration to be paused. | Run Settings → Verify Whop account binding. Keep mutations disabled until the expected account matches. |
| Brevo | Domain/sender were configured in Brevo previously; no verified Worker API key was observed in this audit. Read-only account, sender and domain verification is being added. | Add `BREVO_API_KEY` as a Cloudflare Worker secret and `BREVO_SENDER_EMAIL` as a Worker variable, then run Settings → Verify Brevo account and sender. No email is sent by this check. |
| Gmail | OAuth integration code exists, but no owner OAuth connection is currently established. | Configure OAuth credentials and complete owner consent only if Gmail is still wanted. The proposed Gmail Reply-To remains unconfigured. |
| Maxun | Integration scaffold and status route exist, but there is no deployed Maxun service. | Deploy a self-hosted Maxun service over HTTPS and configure `MAXUN_BASE_URL` / `MAXUN_API_KEY`; otherwise keep unavailable. |
| Apify | Collection provider row is configured; quota state says owner quota required; no health timestamp. Credential reference is `APIFY_API_TOKEN`. | Confirm the GitHub Actions secret exists and run the provider health workflow. The account check is read-only. |
| Decodo | Collection provider row is configured; quota state says owner quota required; no health timestamp. Credential reference is `DECODO_API_KEY`. | Add/confirm the GitHub Actions secret and monthly quota, then run the provider health workflow. Its probe consumes one request. |
| GiGo Safe HTTP Batch | Collection provider is configured for the GitHub Actions runner; no health timestamp. | Run the provider health workflow with the non-mutating example target. |
| YouTube Data API | A Google Cloud key was previously created and restricted to YouTube Data API v3; runtime verification is not established. | Ensure the workflow/Worker secret is configured under the exact expected name and run a read-only API test. |
| SearXNG | Designed as an ephemeral loopback-only runtime, not a persistent public service. | Verify it from the collection runner when that workflow runs. |
| Instagram / TikTok / Facebook / X / LinkedIn | No complete, verified official API credentials/scopes were established in this audit. | Obtain the platform's approved API access and scopes. Do not bypass login, private-content or platform restrictions. |

## Execution boundaries

- Provider health checks are read-only. They must never send messages, publish, create paid runs or alter provider configuration.
- Outbound email, publishing and payments remain disabled or approval-gated. Financial execution remains permanently denied.
- The requested 30-attempt daily email ceiling is a future hard cap, not permission to start sending. Gradual ramp-up and explicit owner approval are still required.
- Unknown or unverified provider states must be treated as unavailable by the AI. It must not infer access from a registry entry or a saved credential reference.
- Never paste API keys or OAuth secrets into ChatGPT. Configure them as Cloudflare Worker secrets or GitHub Actions secrets as appropriate.

## Health-check locations

- In GiGo Settings: verify Telegram, Whop, Maxun and Brevo.
- For Apify, Decodo and GiGo Safe HTTP Batch: run the repository workflow `.github/workflows/collection-provider-health.yml` from GitHub Actions. The Decodo probe consumes one request.
