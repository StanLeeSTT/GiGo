# Connect Whop to GiGo — management API and signed webhooks

GiGo now has a server-side Whop management adapter in addition to its existing signed sales webhook and owner-only sales report. The adapter uses Whop's current REST API at `https://api.whop.com/api/v1` and pins requests to API version date `2026-12-04-2`.

## 1. Cloudflare Worker settings

Open Cloudflare → Workers & Pages → `gigo-api` → Settings → Variables and Secrets.

Set:

| Name | Type | Value |
|---|---|---|
| `WHOP_API_KEY` | Secret | Your Whop Account API key |
| `WHOP_WEBHOOK_SECRET` | Secret | Signing secret for the GiGo webhook |
| `WHOP_ACCOUNT_ID` | Text | Your Whop business ID (`biz_...`) |
| `WHOP_OWNER_USER_ID` | Text | Your GiGo owner's Supabase Auth UUID |

Keep the existing `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SECRET_KEY` (or existing service-role secret), and trusted HTTPS `ALLOWED_ORIGINS` settings unchanged. Never place the Whop API key or webhook secret in GitHub, browser JavaScript, or ChatGPT.

The Whop API key must be an **Account API key** for the same business ID. Grant only the scopes needed for the operations you want to enable. Whop returns 403 when a key lacks a required permission; GiGo must not try to bypass provider permissions.

## 2. Deploy and verify the API connection

Save the Worker settings and deploy the `gigo-api` Worker. Sign in to GiGo as the configured owner, then the authenticated client can call:

`GET /api/v1/integrations/whop/verify`

This performs a real, minimal products read against the configured Whop account. A successful result confirms that the API key is accepted and the account scope is reachable. The status screen only reports whether a key is present; it does not prove the key works.

## 3. Supported management routes

All routes require the signed-in GiGo owner session. The API key is only used server-side.

| GiGo route | Capability |
|---|---|
| `GET /api/v1/integrations/whop/manage/products` | List products |
| `POST /api/v1/integrations/whop/manage/products` | Create a product |
| `GET /api/v1/integrations/whop/manage/products/{id}` | Retrieve a product |
| `PATCH /api/v1/integrations/whop/manage/products/{id}` | Update product details and affiliate settings |
| `DELETE /api/v1/integrations/whop/manage/products/{id}` | Delete a product |
| `GET /api/v1/integrations/whop/manage/plans` | List pricing plans |
| `POST /api/v1/integrations/whop/manage/plans` | Create a plan |
| `PATCH /api/v1/integrations/whop/manage/plans/{id}` | Update plan pricing/settings |
| `DELETE /api/v1/integrations/whop/manage/plans/{id}` | Delete a plan |
| `GET /api/v1/integrations/whop/manage/memberships` | List customer memberships |
| `POST /api/v1/integrations/whop/manage/memberships/{id}/{action}` | Supported membership actions |
| `GET /api/v1/integrations/whop/manage/payments` | Read payment history |
| `POST /api/v1/integrations/whop/manage/payments/{id}/refund` | Request a refund |
| `POST /api/v1/integrations/whop/manage/payments/{id}/capture` | Capture a payment |
| `POST /api/v1/integrations/whop/manage/payments/{id}/void` | Void a payment |
| `POST /api/v1/integrations/whop/manage/payments/{id}/retry` | Retry a payment |

Membership actions currently allow `cancel`, `extend`, `pause`, `reactivate`, `resume`, `resync-access`, `apply-promo-code`, `assign-affiliate`, and `transfer`. The provider still decides which actions and fields are permitted by the API key.

### Write-operation safeguards

Every write requires both:
- `x-gigo-confirm-action: I_CONFIRM_WHOP_CHANGE`
- A unique `Idempotency-Key` header (8–255 safe characters).

GiGo injects the configured business ID into product, plan, membership and payment requests rather than trusting a caller-supplied account identifier. List routes accept only an allow-list of filter parameters. Provider responses have known credential fields such as `client_secret` removed.

The confirmation header is a deliberate action guard, not a substitute for the future Operations Centre approval/audit workflow. Do not call write routes from autonomous jobs until that approval workflow is connected and tested.

## 4. Signed sales webhook

Create a Whop webhook at:

`https://gigo-api.thegreatmind601.workers.dev/api/v1/webhooks/whop`

Subscribe to:
- `payment.succeeded`
- `payment.failed`
- `refund.created`
- `dispute.created`

Copy the webhook signing secret into `WHOP_WEBHOOK_SECRET`. The receiver verifies signatures, rejects stale timestamps and account mismatches, deduplicates delivery IDs, and stores only allow-listed sales facts.

## 5. Approved full-management direction and current implementation boundary

The owner has explicitly approved expanding GiGo from sales monitoring to full Whop business management. This approval changes GiGo's product policy; it does **not** mean every endpoint is already implemented, every API-key scope is granted, or Whop has enabled every financial capability for this account.

### Implemented in this PR (not live until merged, deployed and verified)

- Product and plan list/create/update/delete routes.
- Membership list and documented membership actions.
- Payment history and explicitly confirmed refund/capture/void/retry requests.
- Owner-session enforcement, business scoping, allow-listed list filters, request-size limits, provider credential redaction, timeout and idempotency requirements.
- Existing signed sales webhook and owner-only Analytics reporting remain separate.

### Approved next implementation areas

Build and test the remaining management surface against Whop's current official API contract and actual key permissions:

- Payout and withdrawal visibility, quotes, saved payout methods and payout execution.
- Transfers and balance/ledger visibility and reconciliation.
- Full affiliate/partner administration and commissions.
- Refund/dispute lifecycle and other supported payment operations.
- API-key and webhook administration only where Whop exposes supported, appropriately scoped endpoints.

Do not invent endpoint paths, permission names or request bodies. Confirm the current official API contract, version date, required scopes, account eligibility and sandbox behaviour before implementing each capability. Whop may reject operations that are not enabled for this business.

### Financial and operational safeguards

- The owner has authorized the product direction for GiGo to perform financial operations. Each operation must still follow a configured authorization policy; high-impact money movement should require a fresh, explicit owner approval unless the owner later configures a bounded automation policy.
- Every mutation must use an idempotency key and durable audit record with actor, action, target, amount/currency where applicable, policy/approval reference, provider response identifier and outcome. Never log secrets or unnecessary payment credentials.
- Add limits, duplicate detection, replay protection, clear confirmation summaries, failure handling and reconciliation before enabling payout/transfer automation.
- Never infer approval from a chat statement about general capability when a specific live money movement is being initiated. A specific high-impact transaction must be authorized through GiGo's approval workflow.
- Keep autonomous financial actions disabled until Operations Centre approvals, durable audit logging, policy limits and sandbox/end-to-end tests are connected.
- GiGo's signed webhook remains independent of the API key. The API connection is not live until the Worker is deployed and the authenticated verification request succeeds.
- The adapter does not create any paid Whop or Cloudflare service. Whop's fees, eligibility checks and account permissions remain controlled by Whop.
