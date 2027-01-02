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

After adding or editing any setting, select **Deploy** in the Cloudflare dashboard. A saved edit is not necessarily active on the production Worker. Confirm you are editing `gigo-api` under its **Production** environment, not Preview or Build variables.

GiGo's root `wrangler.toml` already sets top-level `keep_vars = true`. Cloudflare documents this setting as preserving dashboard-managed runtime variables during Wrangler deploys. Keep it enabled; a Wrangler local-versus-dashboard configuration warning by itself does not prove that the remote variables were deleted. The repository now has a regression test that fails if this setting is removed or moved below a TOML section. Keep `WHOP_API_KEY` and `WHOP_WEBHOOK_SECRET` as Secrets. `WHOP_ACCOUNT_ID` and `WHOP_OWNER_USER_ID` remain Text variables; converting identifiers to Secrets is optional hardening, not a substitute for deploying the correct config.

The Whop API key must be an **Account API key** for the same business ID. Grant at least `access_pass:basic:read` for the verification probe. Grant only the scopes needed for the operations you want to enable. Whop returns 401 for an invalid/expired key and 403 when a key lacks a required permission; GiGo must not try to bypass provider permissions.

### If Analytics still reports settings missing

1. Open `gigo-api` → **Settings** → **Variables and Secrets** and confirm the four exact names above are listed in the **Production** environment.
2. Confirm `WHOP_API_KEY` is type **Secret**. Cloudflare does not reveal its value after saving; do not try to read or copy it back.
3. Confirm the Cloudflare build is deploying the repository's `main` branch from the repository root and is reading the root `wrangler.toml` (the file with top-level `keep_vars = true`). Do not assume the configuration-diff warning means deletion; use Analytics' owner-authenticated status check to determine whether GiGo actually sees the variables.
4. If Analytics reports either ID missing after a deployment, re-check the Production environment (not Preview and not Build variables), save the variables, and deploy the Worker configuration from the Dashboard. Then refresh Analytics.
5. If the same IDs disappear again, capture the deployment's source commit and Worker version ID before changing anything else. Compare the deployed commit's root `wrangler.toml` with `main`; the next diagnostic is whether Cloudflare is deploying a different branch/config path or whether the variables were saved in a different environment.

Do not paste any API key, webhook secret, owner UUID or other credential into chat or deployment logs.

The status response reports only missing names and boolean readiness fields. It never returns the configured values.

## 2. Deploy and verify the API connection

Save the Worker settings and deploy the `gigo-api` Worker. Sign in to GiGo as the configured owner, then the authenticated client can call:

`GET /api/v1/integrations/whop/verify`

This performs a real, minimal products read against the configured Whop account. A successful result confirms that the API key is accepted and the account scope is reachable. The status endpoint reports configuration presence; it does not prove the key works. The verification request follows normal HTTPS redirects from Whop's API host (the API's documented endpoint may redirect at the edge), and transport failures are reported separately as timeout, redirect, TLS, or network errors. HTTP 401 is reported as an invalid/expired API key; HTTP 403 is reported as an insufficient-scope/permission response. These diagnostics never include the API key or raw transport exception. Analytics now exposes a **Verify Whop API connection** button. It calls the owner-authenticated verification route, which performs a minimal products read and reports whether Whop accepted the key and the configured business account is reachable. This verification is read-only and does not grant additional scopes.

## Webhook delivery diagnostics

The owner-authenticated read-only routes below use the server-side Account API key. They are intended to compare the webhook's attached resource with the configured business account and inspect failed payment delivery metadata without exposing full customer payloads:

| GiGo route | Capability |
|---|---|
| `GET /api/v1/integrations/whop/manage/webhooks` | List configured account webhooks and compare each `resource_id` with `WHOP_ACCOUNT_ID` |
| `GET /api/v1/integrations/whop/manage/webhooks/{webhook_id}` | Retrieve one webhook's API version/date, attached resource, enabled state, subscribed/testable events, child-resource setting and delivery-health fields |
| `GET /api/v1/integrations/whop/manage/webhooks/{webhook_id}/deliveries` | Inspect recent `payment.succeeded` deliveries, response codes, payload key names, and account-ID candidates |

The individual-registration diagnostic uses Whop's read-only webhook-detail endpoint and an API response version that includes the current delivery-health and child-resource metadata. It projects an explicit allowlist; the signing secret and full provider response are never returned. A null or absent `child_resource_events` value means Whop did not return that setting, not that it is disabled. The displayed `api_version_date` is the webhook's pinned **event payload version**, not the API version used for the detail lookup. The delivery diagnostic intentionally omits full request/response bodies, customer information, and secrets. Whop retains delivery attempts for 30 days; its delivery-list endpoint may return a partial or empty page under its bounded read budget. Use these data to distinguish registration configuration, missing delivery attempts, and a delivery rejected by GiGo. All diagnostics are read-only and do not replay events or change webhook configuration.

## Webhook event handling and account binding

The receiver verifies the Standard Webhooks signature and parses the JSON envelope before classifying the event. GiGo stores only four allow-listed sales events: `payment.succeeded`, `payment.failed`, `refund.created`, and `dispute.created`.

A validly signed event outside that allow-list (including `account.updated`) is acknowledged with HTTP `204` and ignored. It is not account-bound, written to the sales ledger, or acted upon. Signature verification still happens first: an invalid signature receives `401`.

For each supported sales event, GiGo still requires a valid account identifier and an exact match with the configured `WHOP_ACCOUNT_ID`. Missing, conflicting, or mismatched identifiers receive `403`; GiGo does not accept a payment from an unknown account. A database persistence failure receives retryable HTTP `503`. Successful writes use the unique owner/event key and `resolution=ignore-duplicates` so delivery retries do not create duplicate ledger rows.

A Whop dashboard test-button response showing a payment account mismatch is not, by itself, proof that a genuine payment event has the same payload shape or identity. Do not label the test fixture synthetic unless its payload or a provider-confirmed sandbox delivery establishes that. Use a signed, docs-shaped route test and then a genuine Whop sandbox event (where available) to verify end-to-end payment binding. Never weaken account binding, expose candidate IDs in public diagnostics, or create a real charge just to test the webhook.

## 3. Owner-authenticated management routes

All routes require the signed-in GiGo owner session. The Account API key is used only server-side. The current merged implementation supports the read routes below plus a deliberately limited set of approval-bound product and membership changes described later in this document.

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

### Owner-approved action workflow (first guarded write increment)

The Worker now includes a two-step, owner-only approval bridge for a deliberately limited non-payment action set. It is not an unrestricted write API.

1. Create an approval with `POST /api/v1/integrations/whop/manage/approvals`, a signed-in owner session and an `Idempotency-Key` header. The JSON body contains `resource`, `action`, optional `resource_id`, and exact `parameters`.
2. GiGo hashes the normalized provider request and creates a 30-minute, high-risk Operations Centre approval. The full request is bound to the approval; changing any parameter invalidates it.
3. Review and approve the request in Operations Centre. A generic approval or a chat message is not enough.
4. Execute with `POST /api/v1/integrations/whop/manage/execute`, the same `Idempotency-Key`, and JSON containing `approval_id`, `resource`, `action`, `resource_id` and the exact same `parameters`.
5. GiGo atomically consumes the approval through the service-role RPC before contacting Whop, then records the provider result in the durable execution ledger and Operations Centre audit.

Initial guarded actions in merged main (usable only after the Worker deployment and required secrets are independently verified):
- Products: create, update and delete.
- Memberships: cancel, pause, resume and uncancel. Pause requests cannot set `void_payments=true`.

The Analytics verification action is not an OAuth consent flow and does not create or grant an API key. The verification probe uses the `account_id` query parameter required by the live Products API response and a read-only `first=1` request; see the [official Products API reference](https://docs.whop.com/api-reference/products/list-products). The Products list endpoint requires the `access_pass:basic:read` permission. Grant that minimum permission for the verification probe; add other scopes only when the corresponding GiGo capability is enabled and its official endpoint contract has been reviewed. Create/manage the Account API key from your Whop dashboard under **Developer → Account API keys**. Use Whop's [official API-key setup guide](https://whop.com/blog/how-to-use-the-whop-api/) to find the section and manage key permissions. Select only the permissions required for intended features, then save the key only as a Cloudflare Worker secret. The Whop API uses a server-side Bearer key and a dated `Api-Version-Date` header; GiGo pins its current API adapter version. See the [official Whop API documentation](https://docs.whop.com/api-reference/overview) and [Whop developer documentation index](https://docs.whop.com/llms.txt).

The approval request must be created and executed through the same owner account. Requests without a verified owner session, required Supabase credentials, a matching approved record, or the original idempotency key fail closed. Provider timeouts and server errors are recorded as unknown/reconciliation-required; they are never blindly retried. A consumed approval cannot be reused.

**Still disabled:** payment refunds/retries/voids, charges, payouts, withdrawals, transfers, plan and affiliate administration, disputes, webhook/API-key administration and any action that moves money. Those require endpoint-specific scope verification, amount/currency policy limits, reconciliation and additional tests. The approval bridge being present does not authorize autonomous financial execution.

Migration `0055_whop_durable_action_approvals.sql` has been applied and live-verified in the connected Supabase project (version `20261205213913`). The execution ledger, consumed timestamp, approval-consumption/finalization RPCs, audit trigger and RLS were verified. Do not use the historical `GIGO_ONE_FILE_SETUP.sql` bundle against the existing project. Main-branch CI has passed, but production Worker deployment and owner-authenticated live Whop verification remain unconfirmed; the integration is not yet certified production-ready.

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

### Implemented in merged main (production availability still depends on verified deployment)

- Owner-authenticated, server-side read access to products, plans, memberships and payment records.
- Read-only transfer and withdrawal detail retrieval using Whop's documented API routes.
- Redaction of payout-destination and bank-account data in provider responses.
- Product create/update/delete and membership cancel/pause/resume/uncancel are routed through exact owner-bound Operations Centre approval, single-use consumption and durable execution audit. Unsupported mutation routes remain fail-closed with HTTP 423.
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

## Webhook payload compatibility and verification

GiGo verifies the exact raw request body against Whop's Standard Webhooks headers (`webhook-id`, `webhook-timestamp`, and `webhook-signature`). Keep the complete `ws_...` signing secret exactly as shown in Whop. Do not strip the prefix or substitute a decoded suffix. Requests outside the five-minute timestamp window are rejected.

The receiver resolves the account identifier from the envelope-level `account_id` or legacy `company_id`, and also supports `data.account_id`, `data.company_id`, and the legacy nested `data.company.id` location. If multiple non-empty account identifiers are present, they must all match; missing or conflicting identifiers are rejected (fail closed). This prevents a payload field from overriding a different account identity. Current v1 payment payloads can express money as nested objects such as `data.total.amount` and `data.amount_charged.amount`, with currency inside the same object. GiGo normalizes those fields while storing only the allow-listed event facts; it does not store customer contact details or infer net proceeds.

Subscribe the production webhook to the required reporting events: `payment.succeeded`, `payment.failed`, `refund.created`, and `dispute.created`. A successful API connection check does not prove that a Whop webhook is registered or that delivery works. Use Whop's webhook delivery/test facility where the selected event is testable, then confirm the endpoint returns 2xx and the owner-only Analytics ledger records the event. Do not create a real charge solely to test delivery. Unknown event types are acknowledged without being added to the sales ledger.

## Webhook account-mismatch diagnostics

When a signed Whop request fails account binding, GiGo still rejects it with HTTP 403. The response now differentiates:

- `WHOP_ACCOUNT_ID_MISSING`: no usable account identifier was present in the supported envelope fields.
- `WHOP_ACCOUNT_ID_CONFLICT`: two or more supported fields supplied different account identifiers.
- `WHOP_ACCOUNT_ID_MISMATCH`: one consistent identifier was supplied, but it did not match the configured `WHOP_ACCOUNT_ID`.

The response includes only safe diagnostic metadata: the field paths present, the count of valid identifiers, whether those identifiers conflicted, and whether the configured account matched. It never returns the actual configured or candidate account IDs, customer information, payment details, or secrets. Signature verification and strict account matching remain mandatory; diagnostics do not create a bypass or accept an unbound event.

After deploying a build containing this diagnostic change, send one Whop test event and inspect the returned `error.account_diagnostics` object. Use its `reason` and `account_fields_present` values to determine which payload field Whop supplied. Do not change the Cloudflare business ID or weaken account binding based on a generic mismatch alone.


## Live schema verification — 2027-01-02 follow-up

- Supabase read-only table inspection confirms production has `creator_course_distributions`, but it does NOT currently have `whop_experience_id`, `whop_course_id` or `course_published_at`. Migration 0082 is pending; native Whop course distribution must not be treated as production-ready.
- Production's public schema currently has no `creative_assets` table (only `creative_briefs` among creative/image-named tables). The image-generation API/storage workflow is therefore not operational in this production database. Migration 0054 (which creates the image-generation storage/usage foundation) and migration 0081 (which extends creative asset lineage/studio fields) must be validated and applied in the correct order before image generation can be enabled.
- Supabase reports no existing development branches for project `evluebrvgleewebddhjl`. Creating one may incur hourly compute/usage charges and was not attempted. No production schema mutation was performed.
- Immediate release gate: provision a genuinely isolated, no-cost PostgreSQL/Supabase test target (or obtain owner approval for any quoted branch cost), apply migrations 0054, 0081 and 0082 in dependency order, run schema/RLS/function tests, then re-check production separately. Do not enable Klein 4B or execute Whop writes before this is complete.


## Isolated creative/Whop migration validation — 2027-01-02

- PR #156 merged as `38f613ba4d7040b6ab47c1d3f25b19ce9374ac7d`. It adds a disposable PostgreSQL 16 CI integration test for migrations 0054, 0081 and 0082, including the minimal auth/storage contracts needed to exercise RLS and owner-scoped quota reservation.
- The first isolated run exposed a real PL/pgSQL ambiguity in migration 0054: the `ON CONFLICT (user_id, usage_date)` target collided with the `RETURNS TABLE usage_date` output variable. The migration now uses the named primary-key constraint `creative_generation_daily_usage_pkey`.
- Final exact-head PostgreSQL workflow run 53270930359 passed: workflow lease concurrency, task idempotency/owner isolation, outbound quota integration, and creative/Whop migration validation. The migration test confirmed the creative asset schema and owner RLS, the 400-Neuron reservation function, Whop provider ID constraints and published-course consistency.
- This is isolated migration validation only. It does not mean migrations 0054, 0081 or 0082 have been applied to the live Supabase project. Production still lacks `creative_assets` and the three Whop course ID/timestamp columns. Apply only in a deliberate production release after review and backup/rollback planning.


## Whop approval recovery follow-up — 2027-01-02

- PR #157 adds an owner-only recovery endpoint and Product Studio control for rejected, cancelled or expired Whop course-stage approvals. It reads the exact owner-scoped Operations approval and clears the saved pending pointer only when recovery is safe. Still-pending approvals remain untouched; approved stages must execute through the original exact approval ID. Completed provider IDs are preserved.
- The first exact-head CI run 53271264656 passed TypeScript and build but failed `db:bundle:check` because the 0054 quota-function correction from PR #156 had not yet been mirrored in `supabase/GIGO_ONE_FILE_SETUP.sql`. The bundle was synchronized on PR #157 head `69568fca98a8fafb5b9377782500f69fdee50fff`; no fresh exact-head CI result was available at handoff time. Do not merge PR #157 until the full checks pass.
- The PR does not call Whop or create/publish any provider resource. No production migration, Worker deployment, partner email or payment was performed.


## Production Supabase migration release — 2027-01-02

Owner explicitly authorized applying the three previously pending migrations to the production Supabase project. All three were applied successfully through the Supabase migration operation, in dependency order:

1. `20270102082334_creative_image_generation` (source `0054_creative_image_generation.sql`): private `gigo-creative-private` Storage bucket (5 MiB JPEG cap), three owner-folder Storage policies, `creative_assets`, `creative_generation_daily_usage`, and the fixed 400-Neuron reservation function capped at 8,000 reserved Neurons/day.
2. `20270102082342_creative_studio_asset_lineage` (source `0081_creative_studio_asset_lineage.sql`): studio, asset role, parent lineage, rights status and actual Neuron metadata, with checks and indexes.
3. `20270102082347_whop_course_distribution_provider_ids` (source `0082_whop_course_distribution_provider_ids.sql`): Whop experience/course IDs and course publication timestamp, with provider-ID format and publication-consistency constraints.

Post-apply verification succeeded: all three migration entries appear in the remote migration ledger; all three tables/column groups exist; RLS is enabled on both creative tables; the private bucket exists; all three storage policies and the creative asset owner policy exist; the quota RPC exists and is executable by `authenticated` but not `anon` or `PUBLIC`; affected creative asset and course distribution tables contained zero rows at verification.

The quota RPC is intentionally SECURITY DEFINER so it can atomically reserve usage while the ledger denies direct authenticated writes. Its body requires `auth.uid()`, only permits the fixed 400-Neuron reservation, caps daily usage at 8,000 and has a fixed search_path; the Supabase security advisor flags authenticated SECURITY DEFINER RPCs generally, so this specific finding is documented as an intentional, constrained RPC rather than ignored. Other pre-existing security/performance advisor findings remain and are not represented as fixed.

No database backup was created through the available connector actions; no destructive table/data operation was included in these migrations, and affected application tables were empty at the time of the migration. The Worker was not deployed or switched to Klein 4B. Live Whop mutations, course publication, partner emails and payments were not performed. Next gates: finish the Whop approval recovery PR after reconciling its mergeability, implement and test the actual Klein 4B private reference-image/multipart path, then deploy and run an end-to-end owner-authenticated image generation smoke test before enabling customer-facing image generation.
