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

## 3. Supported read-only management routes

All routes require the signed-in GiGo owner session. The API key is only used server-side. In this release the connector is deliberately **read-only**:

| GiGo route | Capability |
|---|---|
| `GET /api/v1/integrations/whop/manage/products` | List products |
| `GET /api/v1/integrations/whop/manage/products/{id}` | Retrieve a product |
| `GET /api/v1/integrations/whop/manage/plans` | List pricing plans |
| `GET /api/v1/integrations/whop/manage/plans/{id}` | Retrieve a plan |
| `GET /api/v1/integrations/whop/manage/memberships` | List customer memberships |
| `GET /api/v1/integrations/whop/manage/memberships/{id}` | Retrieve a membership |
| `GET /api/v1/integrations/whop/manage/payments` | Read payment history |
| `GET /api/v1/integrations/whop/manage/payments/{id}` | Retrieve a payment |
| `GET /api/v1/integrations/whop/manage/transfers/{id}` | Retrieve a transfer (requires Whop transfer-read scope) |
| `GET /api/v1/integrations/whop/manage/withdrawals/{id}` | Retrieve a withdrawal (requires Whop withdrawal and payout-destination read scopes) |

Transfer and withdrawal detail routes use Whop's documented retrieve endpoints. The connector redacts payout destination and bank-account fields from returned data. The API key must still have the relevant Whop scopes; a 403 is surfaced as a permission failure, never bypassed.

### Write-operation status

All POST, PATCH and DELETE routes currently return `423 WHOP_MUTATIONS_TEMPORARILY_DISABLED` without contacting Whop. This includes product/plan changes, membership actions, refunds, captures, voids, retries, payouts and transfers. Confirmation headers and idempotency keys alone are not sufficient safeguards.

Writes will be re-enabled only after the Operations Centre has a tested owner-bound approval contract, exact-parameter binding, durable pre/post audit events, bounded amount/currency limits, replay protection, failure recovery and reconciliation. No autonomous money movement is enabled. When writes are eventually enabled, each mutation will also require an `Idempotency-Key` bound to the exact approved request; this header by itself does not authorize an operation. A forward-only migration draft, `0055_whop_durable_action_approvals.sql`, now adds a single-use Whop execution ledger and service-role-only consume/finalize RPCs tied to the existing Operations Centre approval record. It also records approval decisions and execution outcomes in the Operations Centre audit stream. **This migration has not been applied, and the Worker is not yet wired to these RPCs; writes remain disabled.**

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

- Owner-authenticated, server-side read access to products, plans, memberships and payment records.
- Read-only transfer and withdrawal detail retrieval using Whop's documented API routes.
- Redaction of payout-destination and bank-account data in provider responses.
- All mutation methods fail closed with HTTP 423 until GiGo's durable Operations Centre approval/audit controls are implemented.
- Owner-session enforcement, fixed Whop API host/version, account-scoped list filters, request-size limits, provider credential redaction and request timeouts.
- Existing signed sales webhook and owner-only Analytics reporting remain separate.

### Approved next implementation areas

Build and test the remaining management surface against Whop's current official API contract and actual key permissions:

- Payouts: withdrawal visibility, quotes, saved payout methods and payout execution.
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
