## Research PDF extraction implementation — 2026-12-30

- Opened PR #120: bounded PDF text extraction for private Research Studio uploads. Branch: `feat/research-pdf-extraction`.
- Uses `pdfjs-serverless@1.3.1`, a PDF.js build intended for edge/serverless runtimes. PDF bytes are fetched only from the existing owner-authorized private Supabase Storage path after ownership and SHA-256/size checks.
- Extraction limits: 5 MiB input, first 30 pages, 300,000 total extracted characters, at most 50 evidence passages of 12,000 characters each. Page-level locators are stored as `page`; extraction provenance is `pdf_text`.
- Passages remain `unreviewed`; claim verification remains explicitly `not_performed`. No OCR or third-party document transfer is performed. A PDF with no extractable text returns an OCR-required error; scanned pages in mixed PDFs are recorded in source metadata.
- No migration is required: existing research evidence schema already accepts `page` locators and `pdf_text`.
- CI initially caught a malformed npm manifest/lockfile, missing imports/type mismatch, and a too-short invalid-PDF test fixture. These were corrected. Full GiGo checks on code commit `a22b1100c14424f604a28d746ca14c982b29736a` passed in run `52650820111`: npm ci, workflow YAML validation, TypeScript, Cloudflare Worker dry-run build, DB bundle check, full test suite, and high-severity npm audit gate.
- PR is not merged or deployed. No production migrations, Worker variable changes, workflow execution, external collection, emails, or financial actions were performed.
- Next: obtain a fresh exact-head CI run after this documentation reconciliation, then merge if all required checks remain green. After merge, wait for Cloudflare dashboard confirmation before treating PDF extraction as production-live.

# GiGo Production Readiness and Owner Handover

This checklist separates committed source code from a working deployment. Complete it in order. Do not paste credentials into chat, GitHub issues, source files or browser storage.

## 1. Current verified state

- Repository: `StanLeeSTT/GiGo`; default branch: `main`.
- Verified main HEAD at audit: `73dc8813244cca947d74d21a0822a4eb03f3ef65` (2026-12-01).
- PR #1 (main product/collection/Whop work) and PR #6 (research upload control repair) are both merged. No open pull requests were returned by the GitHub API at this audit.
- Latest main CI run inspected: `46710194100` on `73dc8813`, success. It passed TypeScript typecheck, Wrangler dry-run build, SQL bundle parity and all 264 tests.
- Cloudflare Worker: `gigo-api`. A Wrangler dry-run is a local bundle validation, not a production deployment. Production deployment and authenticated live smoke tests remain unverified from this audit.
- The owner confirmed migrations `0052` and `0053` were successfully applied. The owner previously reported `0049`–`0051` applied; this remains owner-reported. No live database introspection was performed in this audit. Do not rerun migrations `0052` or `0053`.
- Research uploads accept arbitrary file types in the private bucket, with a 5 MiB limit and owner-folder isolation. Automatic extraction remains TXT, HTML and CSV only; PDF/binary extraction is not implemented.
- Research upload event registration was repaired in PR #6. The merged tests cover handler placement and safe Storage diagnostics; the live authenticated upload/download/delete flow still needs an owner smoke test.
- No outbound email provider or social-network adapter is enabled. No external message or post has been sent by this work.
- GiGo must never execute money movement or financial commitments.

## 2. Reconcile the Supabase migration history

There are 53 ordered migration files, from `0001_initial_schema.sql` through `0053_allow_all_research_file_types.sql`. The repository files are source-of-truth proposals, not proof of database state.

1. Open the intended GiGo Supabase project and inspect its migration history.
2. If using Supabase CLI history, inspect `supabase_migrations.schema_migrations` (if present) and compare each version against the filenames in `supabase/migrations/`.
3. Confirm whether 0002 and 0003 were applied.
4. Identify the highest contiguous migration version applied. Investigate gaps rather than blindly applying later files.
5. Review each pending migration for compatibility with the live schema and data. Back up/export the database before applying schema changes.
6. Apply missing migrations in numeric order, one controlled batch at a time. Run the SQL from the repository exactly once per version and record the result.
7. Verify the resulting tables, RLS policies, grants and RPC functions before proceeding.

Later migration groups include:

- 0010–0021: Universal Collection Engine, worker leases, persistence, intelligence and lead evidence.
- 0022–0036: Outreach campaigns, approvals, recipient eligibility, templates, queue preparation, inbound safety and final send guards.
- 0037–0039: Durable autonomy governance, owner initialization, exact approval consumption and outbound signature/partnership rules.
- 0040–0042: Marketing assets, Customer Support cases and Creative Studio briefs.\n- 0043–0045: Research evidence traceability, private research document metadata and passage provenance.
- 0046: Decodo Web Data API provider controls.
- 0047: Server-only Whop read-only sales event ledger.
- 0048: Durable monthly Apify and Decodo quota policies, usage reservations and Apify run charge caps.
- 0049: Operations Centre mutation RPC and privilege hardening for jobs, approvals, notifications and schedules. Operation-event history is authenticated read-only; only the trusted service-role Worker can append audit entries.
- 0050: Provider-specific, service-role-only health promotion for Apify and Decodo after official credential verification.
- 0051: Private, single-owner Telegram connection, one-time pairing, webhook idempotency and durable briefing delivery receipts.\n- 0052: Private Supabase Storage bucket and owner-folder isolation policies for research documents.\n- 0053: Removes the bucket MIME allowlist while preserving private visibility, owner-folder isolation and the 5 MiB file-size limit.

Do not disable RLS to make an API request work. Fix the owner-scoped policy or RPC boundary.

## 3. Configure the Cloudflare Worker

Set exact browser origins. Never use wildcard CORS for this authenticated application.

Required Worker variables/secrets:

| Name | Kind | Purpose |
|---|---|---|
| `SUPABASE_URL` | Variable | Supabase project URL |
| `SUPABASE_ANON_KEY` | Variable/secret | Supabase publishable/anon key used for Auth and owner-scoped API calls |
| `SUPABASE_SECRET_KEY` | Secret | Server-only service access for controlled worker/RPC operations |
| `OWNER_EMAIL` | Variable | Exact owner email allowed to create the single owner account |
| `ALLOWED_ORIGINS` | Variable | Exact deployed GiGo frontend origin(s) |
| `AI_PROVIDER_POOL` | Secret, optional | JSON array of approved free-only model providers |
| `GITHUB_COLLECTION_DISPATCH_TOKEN` | Secret, optional | Fine-grained GitHub token scoped only to `StanLeeSTT/GiGo` with Actions: write; dispatches the fixed collection workflow on the reviewed main branch from the Worker. Never expose it to the browser or runner logs. |

Optional AI secrets: `NVIDIA_NIM_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_AI_TOKEN`. Optional collection secrets: `DECODO_API_KEY` and `APIFY_API_TOKEN` must be configured as GitHub Actions repository secrets; the batch workflow passes them only to the trusted runner, and the manual provider health workflow uses them only for official credential checks. Register providers in the Research Collection panel; credentials are never stored in Supabase or browser code. Apify health uses read-only `GET /v2/users/me`; Decodo health uses one `/scrape` probe request to `https://ip.decodo.com/json` and consumes one request. `GITHUB_COLLECTION_DISPATCH_TOKEN` is a separate optional Cloudflare Worker secret used only to dispatch that workflow; it must never be added to the GitHub runner environment. They are not Cloudflare Worker or browser secrets. Do not add these tokens to Cloudflare frontend variables, Supabase rows or browser storage. Both provider adapters fail closed unless migrations 0048 and 0050 are applied, the owner has enabled a monthly quota policy, and the provider-specific health check has succeeded; Apify also requires a per-run USD cap. Optional Maxun settings remain scaffolding and must not be enabled without a deployed, reviewed service.

Use Cloudflare Dashboard or `wrangler secret put NAME`. Keep secrets out of `wrangler.toml`, `.env.example`, frontend files and GitHub source. Check `docs/PROVIDER_CONFIGURATION_CHECKLIST.md` before adding models. Only free-tier entries explicitly enabled by the owner may be used; never use key rotation to bypass quotas.

## 4. Verify authentication and owner isolation

- Configure the exact `OWNER_EMAIL` allowlist before public exposure.
- Create the single owner account and complete any email confirmation.
- Verify login, session refresh, `GET /api/v1/me` and logout.
- Verify a second unrelated account cannot sign up or read/write owner records.
- Verify unauthenticated and malformed requests fail closed.
- Verify browser origins match the deployed frontend exactly.
- Verify service credentials are never returned by provider status or API responses.

## 5. Initialize safety controls and signature

Only after the corresponding migrations are verified applied:

1. Sign in as the owner.
2. Initialize autonomy defaults. The database must create a globally paused state; external execution remains disabled.
3. Confirm the global pause, observe/analyse/draft/internal policy states and audit record.
4. Test pause/resume and policy changes. A missing autonomy row must remain paused/fail closed.
5. In Settings, save the exact outbound signature `STANLEE`.
6. Read the signature back from the authenticated settings API and verify it is the single final line appended by database rendering.
7. Never create an arbitrary owner ID or bypass owner-authenticated RPCs.

## 6. Verify core owner workflows

Run an authenticated smoke test for each page/API:

- Projects and tasks
- Assistant conversations and AI provider status
- Research runs, source URLs and evidence review
- Product and Partner Studio
- Leads and CRM
- Offers
- Marketing assets
- Creative briefs
- Outreach campaign draft, recipient staging, eligibility and template preparation
- Customer support cases and unsent response drafts
- Learning plans and milestones
- Analytics snapshot
- Operations and durable jobs
- Settings and autonomy audit

Confirm each record is owner-scoped, persists after refresh, and cannot be accessed by a different user. Confirm error states do not claim success.

## 7. Universal Collection Engine

The GitHub Actions batch workflow registers the reviewed `gigo_safe_http_batch` adapter. The Research workspace now provides owner-facing provider registration, run planning/creation, status refresh, cancellation and collected-item inspection. When `GITHUB_COLLECTION_DISPATCH_TOKEN` is configured, run creation attempts to dispatch the fixed workflow immediately. A five-minute scheduled recovery run is also defined for `main` after the workflow is integrated there. It remains dormant unless the owner sets the GitHub Actions repository variable `GIGO_COLLECTION_WORKER_ENABLED=true`. Until then, a queued run can be started manually from Actions. It uses DNS A-record resolution and pins the selected public IPv4 address, rejects non-public IPv4 ranges, validates each redirect, checks robots policy, caps response bytes, request time, redirects, pages and batch size, and persists progress through lease-protected RPCs.

Before using it:

1. Confirm migrations 0010–0021 are applied.
2. Add GitHub Actions secrets `SUPABASE_URL` and `SUPABASE_SECRET_KEY` to the repository. Never add these as repository variables or source.
3. Create exactly one owner-scoped `gigo_safe_http_batch` provider registration using the onboarding route and inspect its configuration.
4. Run the manual `GiGo safe collection provider health check` workflow. It probes public HTTPS egress and the database worker RPC, then promotes provider health only if checks pass.
5. Create a small test run with public pages that permit automated access.
6. Manually dispatch `GiGo safe collection batch` and inspect the dataset, provenance, counters, checkpoint and audit results.
7. Verify cancellation, lease loss, retry and duplicate item behaviour.

This adapter collects only metadata from explicitly supplied public HTTPS URLs. It is not a general social scraper. YouTube, Meta and other social connectors require their official API permissions, owner tokens, quotas and platform-policy checks. Candidate providers remain disabled until independently verified.

## 8. Outreach and external communications

Outreach currently supports campaign drafting, partner 50/50 net-revenue terms, contact eligibility review, approved templates and DB-side queue preparation. Queue preparation is not delivery. A guarded Resend adapter now exists as code only: it validates message limits/signature/idempotency, keeps promotional outreach on the marketing channel for registered contacts, and can verify Svix webhook signatures. It remains deliberately unregistered; no sender worker or inbound webhook route invokes it, and no sender credentials are configured.

Do not enable live sending until all of the following exist and pass end-to-end tests:

- Register and integrate the code-only provider adapter into a durable send worker, with authenticated sender identity and exact pre-send campaign/recipient checks. The adapter itself is not an activation gate.
- Current provider terms and lawful marketing basis confirmed for the target audience and region.
- Provider marketing contact registration verified.
- Approved campaign/template and final recipient eligibility recheck immediately before the network call.
- Suppression, unsubscribe, bounce and complaint enforcement.
- Signed inbound webhook validation, provider-account verification and message correlation.
- Idempotent send/retry semantics, audit events, rate limits, quiet hours and emergency pause.
- Explicit owner approval to activate the sender.

GiGo cannot negotiate binding counteroffers, sign agreements, promise earnings or make financial commitments.

## 9. Deployment and rollback

1. Confirm the latest CI run on the exact commit intended for deployment is green.
2. Review the diff and ensure no secrets or generated artifacts are committed.
3. Confirm migrations and secrets are correct.
4. Deploy only the reviewed branch/commit with Wrangler.
5. Verify `/healthz`, `/api/v1/status`, login, static asset loading and all smoke tests.
6. Keep the previous Worker version available for rollback.
7. Monitor Worker errors, Supabase logs, quota and scheduled job outcomes.
8. Do not activate external sends, publishing or financial integrations as part of the deployment.

## 10. Owner action boundary

GiGo can prepare budgets, estimates, invoices, payment instructions and reports. The owner alone performs all payments, purchases, subscriptions, transfers, investments, trading, payouts, charges, deposits and withdrawals. No future approval or policy setting may override this permanent financial deny.


## Research evidence traceability (migration 0043)

Migration `0043_research_evidence_traceability.sql` adds owner-scoped exact passages, source locators, optional content hashes, atomic claims and claim-to-passage support/contradiction/context links. Claims default to `unverified`. Database triggers require every linked claim, passage and source to belong to the same owner and research run, and RLS protects all new tables.

This schema does not itself upload or extract PDF/HTML/CSV files, perform OCR, create embeddings, or verify claims automatically. Those remain future application/worker work. A saved passage is traceable evidence, not an automatic truth determination. Apply migration 0043 only after reconciling and applying all earlier migrations in order.


## 11. Private research documents (migrations 0044 and 0052 — Supabase Storage)

Research document binaries use a private bucket in the existing GiGo Supabase project. Cloudflare R2 is not required.

- Owner confirmed migration `0052_supabase_private_research_storage.sql` ran successfully on 2026-11-30. Treat it as applied; do not rerun it. It creates/updates private bucket `gigo-research-private`, with a 5 MiB limit and TXT, HTML, CSV and PDF MIME types.
- Storage policies allow authenticated users to read, upload and delete only objects whose first path segment is their own Supabase user ID.
- The Worker uses the signed-in owner's JWT and Supabase publishable/anon key for Storage operations. No service-role key is sent to Storage.
- Metadata remains owner/run scoped under migration 0044. Object keys use `user_id/research_run_id/document_id`; SHA-256 and byte size are checked before extraction.
- Owner-authenticated API: `POST /api/v1/research/documents` uploads; `GET /api/v1/research/documents?research_run_id=<uuid>` lists; `GET /api/v1/research/documents?id=<uuid>` downloads; `DELETE /api/v1/research/documents?id=<uuid>` deletes the private object first and then its metadata. The Research UI asks for confirmation before deletion. If object deletion succeeds but metadata deletion fails, API returns `DOCUMENT_METADATA_DELETE_FAILED`; retry deletion to finish cleanup.
- Do not make the bucket public or widen its object policies.
- Supabase Storage quotas and project-plan limits still apply. The 5 MiB cap is per file, not unlimited storage. Check current project quota before bulk uploads.
- GitHub Actions passed on the storage-delete source commit `6a2fb99d64ccca03fe8f2bf78eece73dd3eb2192` (typecheck, build, bundle parity and tests). This does not replace the required authenticated live upload/download/delete smoke test through the deployed Worker. Never rerun the historical one-file bootstrap bundle.
- PDF binary text extraction/OCR is not implemented; TXT, HTML and CSV extraction remains supported.


## 12. Whop sales monitoring and collection provider quotas (migrations 0047-0048)

Whop integration now has a signed webhook receiver at `POST /api/v1/webhooks/whop`, an owner-only read endpoint at `GET /api/v1/whop/sales`, and a server-only event ledger in migration `0047_whop_readonly_sales_ledger.sql`. The receiver stores allow-listed payment/refund/dispute facts and deduplicates by webhook message ID. It does not store customer contact details or raw payloads. Configure `WHOP_WEBHOOK_SECRET` and `WHOP_OWNER_USER_ID` as Worker secrets, and `WHOP_ACCOUNT_ID` as a Worker variable. The receiver checks the signed message ID and rejects events whose account/company ID does not match `WHOP_ACCOUNT_ID`. The database server secret must already be configured.

Whop checkout and partner payouts remain outside GiGo. Do not request payout, withdrawal, transfer, balance-management or broad account-administration permissions. No 50/50 commission amount is reported until Whop's actual affiliate configuration, fee treatment, refund handling and gross-versus-net basis have been confirmed. The current sales report reflects webhook events only (latest 500), not a historical API reconciliation.

Apify and Decodo adapters are registered by the trusted batch worker only when their respective server-side tokens are configured. Migration `0048_collection_provider_quota_ledger.sql` adds owner-controlled monthly request policies and an atomic reservation RPC bound to the active job lease. Both policies are disabled by default. Decodo reserves one request before each scrape call. Apify reserves one Actor run and passes the configured per-run `maxTotalChargeUsd` and `maxItems` limits to Apify. The owner can review and set both policies in Settings → Collection provider quotas after migration 0048 is applied. Both are disabled by default. The UI only configures request ceilings; it does not add API credentials, mark a provider healthy or activate a runner. Check each provider account's actual free allowance and cost settings before enabling.

The owner-authenticated API `GET/POST /api/v1/collection/quotas` reads and saves these policies under Supabase owner RLS. Migrations 0047-0048 are included in `supabase/GIGO_ONE_FILE_SETUP.sql`; canonical migration files remain the source of truth. Run `npm run db:bundle` after every migration and `npm run db:bundle:check` to verify exact parity. Applying the SQL and configuring Whop/Apify/Decodo are owner-side actions and have not been performed by this code change.


## Collection workflow dispatch — feature branch implementation

The Research workspace now includes a bounded public-page collection panel. It can register the built-in safe provider, display healthy supported providers, validate 1–10 HTTPS URLs, ask the server to plan the provider, create a durable run/dataset/job, inspect run counters and view stored metadata, and request cooperative cancellation.

The run API attempts to dispatch only the fixed workflow StanLeeSTT/GiGo/.github/workflows/collection-batch.yml on main. The optional Cloudflare Worker secret is GITHUB_COLLECTION_DISPATCH_TOKEN. Use a fine-grained personal access token scoped to this repository with Actions: write; do not grant Contents: write or other repository permissions. The token is never sent to the browser, passed to the runner, logged or returned by the API. The workflow remains constrained to the feature branch for manual dispatch and main for scheduled recovery.

**Important integration dependency:** GitHub's workflow-dispatch API requires the workflow file to exist on the repository's default branch. The default branch is currently main, and this feature workflow is not yet integrated there. Therefore automatic dispatch may return failed until the reviewed PR is merged. The API leaves the durable run queued and reports the dispatch result honestly; it never claims execution merely because a queue row was created. The workflow also defines a five-minute scheduled recovery on main after integration. No live token has been configured and no collection run has been started by this source change.

The current worker executes one bounded job per batch. The database lease/claim RPCs prevent duplicate claims; the scheduled recovery is a backstop for missed dispatches and retryable jobs. Paid Apify/Decodo requests remain disabled unless the owner separately configures their GitHub runner secrets and enables the database monthly quota policy and (for Apify) per-run USD cap.


## Collection provider safeguards — source checkpoint 2026-11-30

Apify and Decodo adapters now run a robots.txt preflight with GiGo's pinned public-HTTPS client before submitting page URLs to the third-party provider. Disallowed URLs are skipped and recorded. Since the third-party crawler's exact user-agent may differ from GiGo's, external-provider preflight requires an explicit `User-agent: *` group; absent wildcard groups, unsupported wildcard/end-anchor syntax, or robots retrieval failures fail closed. Provider JSON responses are limited to 2 MiB, Apify result provenance is constrained to submitted origins, Decodo provider/canonical URLs are validated, and external requests receive the worker cancellation signal. These safeguards are covered by the collection test suite. They do not replace the provider/site terms review or prove that any provider is live/healthy.

YouTube Data API remains catalogue-only. Before enabling it, implement and test its data refresh/deletion retention policy (non-authorized API data generally must be refreshed or deleted within 30 days), clear API-data disclosures/privacy policy, and a user deletion workflow. Do not use unofficial scraping as a workaround. See Google's current quota and developer policy docs: https://developers.google.com/youtube/data/determine_quota_cost and https://developers.google.com/youtube/terms/developer-policies.




# GiGo production and capability audit — 2026-12-16

## Verified release state
- PR #69 (`fix(actions): repair SearXNG workflow YAML parsing`) was merged by owner authorization. Merge commit: `24961514859d462d3954a4661772519ee03f681f`.
- Main-branch SearXNG runtime run #30 (`49862162929`) completed successfully. GitHub created job `searxng-runtime`; settings creation, Docker image pull, temporary container startup, loopback HTTP readiness, live `/search?q=GiGo+health+check&format=json` JSON/results-array validation, and `if: always()` container/settings cleanup all completed successfully.
- The Cloudflare Workers build check for the merge commit completed successfully (version `51ded94d-9aaa-4931-803e-0a4f077e7e9c`). This was the GitHub/Cloudflare integration's main-branch build/deployment action; no manual production deploy was run in this task.
- The separate main `GiGo checks` run `49862159382` ended as failure with zero jobs. The GitHub Jobs API returned an empty array and no job logs exist. The connected API did not expose a more specific rejection reason. Do not guess the cause. The PR-head `TypeScript typecheck` run `49860246105` passed typecheck, browser JavaScript syntax checks and `npm test`; the SearXNG runtime run passed separately on the same PR head.
- To make YAML validation run in a known-working PR workflow, this audit branch adds a Ruby Psych parse of every workflow file to `typecheck.yml`, and adds `workflow_dispatch` to `ci.yml` for owner-led diagnosis. These additions do not run collection or provider workflows.

## Repository scope reviewed
- Main tree: 283 paths; 43 TypeScript source files; 80 test files; 60 SQL migration files; five GitHub Actions workflow files.
- Reviewed architecture/product/production readiness docs, assistant tool registry/runtime/provider routing/autonomy gates/context retrieval, integration readiness, scheduler health, collection/SearXNG adapters and runner, research extraction, Telegram and Whop integration code, workflow definitions, and current Supabase state.
- Assistant capability registry: 54 entries total, 51 marked available and three planned (`outreach.send`, `launch.publish`, `commerce.manage_payments`). Registry availability means implemented in code, not necessarily enabled by owner policy or live-tested.

## Live Supabase state (read-only audit)
- Project is `ACTIVE_HEALTHY`, PostgreSQL 17. Twelve product/business record groups show existing owner data: 1 profile, 1 project, 1 task, 28 assistant conversations, 156 messages, 3 memory items, 2 research briefs, 2 products, 4 partner candidates, 2 leads, 1 offer, 5 completed jobs and 1 enabled schedule. Marketing assets, outreach campaigns, creative briefs, customer support cases and Whop payment events are currently zero.
- All 58 public tables returned by catalog inspection have RLS enabled. Six service/integration tables intentionally have no client policies: `scheduler_heartbeat`, the four Telegram service tables and `whop_payment_events`. They are designed for service-role-only access; do not add broad client policies.
- The live `supabase_migrations.schema_migrations` ledger currently contains six timestamped entries, while the repository contains 60 migration SQL files. The historical `GIGO_ONE_FILE_SETUP.sql` explicitly says SQL Editor execution does not register those migration versions and warns not to replay the bundle. The tables and RLS are present, but migration-history reconciliation is still required before any future migration or `db push`; do not apply or repair migration history blindly.
- The scheduler heartbeat table exists and its latest inspected row reported a successful tick at `2026-12-16 17:42:34 UTC`, with no job failures. The enabled `Daily Command Briefing` schedule is set for 07:00 `Africa/Lagos`; five existing jobs are completed and none are processing. This is evidence of a successful recent tick, not proof that Telegram delivery or every scheduled job category is end-to-end healthy.
- One Telegram connection exists with notifications enabled. The actual bot webhook/pairing/message round-trip still needs a dedicated live verification.
- Collection provider records exist for Apify, Decodo and GiGo Safe HTTP Batch. Apify/Decodo are marked `owner_quota_required`; the safe HTTP batch quota state is unknown; all three have no recorded health-check timestamp. No provider health probe or collection batch was run in this audit.
- No Whop payment event or Whop action execution was recorded. The earlier Whop account-mismatch issue remains unverified; do not treat Whop as production-ready.
- Security advisor findings include nine authenticated-callable SECURITY DEFINER functions, leaked-password protection disabled, 40 unindexed foreign keys and 35 unused indexes. The nine functions are an owner-authenticated RPC surface, not anon access; review function-by-function and do not blanket-revoke. All public tables have RLS. The six policy-free tables are service-only by design. Unused-index warnings alone are not grounds for dropping indexes.

## Assistant access: exact blocker and safe configuration
- Global autonomy pause is currently off. `observe` and `analyse` policies are enabled. `draft` and `internal_execute` are disabled. `external_execute` remains disabled and requires approval; financial actions are hard-denied by code.
- The live autonomy audit log records `projects_create` and `tasks_create` as denied under action class `draft`, with reason "The durable owner policy has disabled this action scope." This is the exact cause of the user's failed project/task creation operations.
- The owner Settings UI exposes the `Create drafts` and `Execute internal workspace actions` checkboxes and calls the authenticated owner RPC. The owner should enable those two scopes to grant normal internal workspace creation/update access. Keep external execution disabled. Never enable financial execution. This branch does not impersonate the owner or directly mutate autonomy policy rows.
- Screenshot-confirmed AI connection: OpenRouter `openrouter/free`, key ID `openrouter-1`. Secret values were not inspected. A configured provider is not proof of successful tool-calling compatibility; harmless end-to-end tool tests are still needed after enabling the two internal scopes.

## Remaining work and release gates
1. Owner: in GiGo Settings → Autonomy & safety controls, enable `Create drafts` and `Execute internal workspace actions`. Then test one harmless project creation and one task creation; verify both audit events are completed. Keep external execution disabled.
2. Diagnose the main `GiGo checks` zero-job failure. This branch moves YAML parsing into the known-working PR typecheck workflow; its result should establish whether workflow YAML syntax is valid. The main run's exact failure reason remains unavailable through the GitHub run/jobs API.
3. Reconcile the six-row live migration ledger against the 60 canonical migration files and actual schema before any further migration. No migrations were applied during this audit.
4. Verify scheduler/briefing end-to-end: inspect the 07:00 Lagos daily briefing job result and Telegram delivery receipt; separately verify Telegram webhook status, pairing and a real owner-only round-trip.
5. Complete a harmless assistant tool-call matrix across each configured free provider, checking read, draft, internal update, memory retrieval and tool-result round-trip. Do not rotate keys to evade limits or use paid providers.
6. Finish evidence-led research runtime integration: SearXNG adapter code is present and the runner script registers it, but no persisted SearXNG collection provider row/health result or actual collection run was observed. Do not run a batch until owner quotas, provider registration and workflow gate are reviewed.
7. Add PDF/binary research document text extraction; current passage extraction methods are manual, HTML text and CSV text.
8. Revisit Whop webhook/account binding; require a verified signed delivery and correct account association before enabling mutations.
9. Keep Resend sender unregistered, external outreach/publishing disabled, and payments/financial execution hard-denied until complete authorization, approval, provider, idempotency, webhook and audit gates exist.

## Safety boundaries observed
- No collection batch, provider health probe, paid quota, secret read/change, migration, outbound message, publishing, payment, Whop mutation or manual production deployment was performed.
- The SearXNG runtime test used a private runner-local container only and removed it in the cleanup step.


## CI YAML follow-up — 2026-12-16
- Root cause of main `GiGo checks` run `49862159382`: the Ruby one-line command in `.github/workflows/ci.yml` used a plain YAML scalar containing the substring `: ` in the embedded string `SearXNG workflow YAML syntax: valid`. YAML interpreted it as a mapping delimiter. Local PyYAML reproduction: `ScannerError: mapping values are not allowed here`. The shell's embedded quotes do not quote the YAML scalar.
- The same YAML authoring mistake was introduced in PR #70's first `typecheck.yml` validation step (`Valid workflow YAML: #{path}`). Both commands have now been converted to `run: |` block scalars.
- PR #70 branch: `audit/gigo-capability-production-readiness-2026-12-16`. Latest branch head will be verified after GitHub Actions completes. Do not merge this PR until the typecheck workflow runs a real job and the YAML parser step validates every workflow file.
- The original SearXNG runtime YAML failure remains a separate fixed issue; its live runtime run #30 passed all eight job steps, including JSON search and cleanup.


## Exact-head CI verification — 2026-12-16
- PR #70 workflow/code verification head: `19c7291ba9df58666beaf63832f8096afc36edeb`; later documentation-only head: `8d4c68e4f5b54569516b3bcd040b39f67d395cd5`.
- `GiGo checks` run #1998 (`49863505980`): success. Real job created. Workflow YAML parse passed for every `.github/workflows/*.yml`; npm ci; dependency advisory report; SearXNG workflow YAML validation; TypeScript; Wrangler Worker build; canonical database bundle parity; full `npm test`; high-severity dependency audit gate; artifact upload all passed.
- `TypeScript typecheck` run #1601 (`49863505701`): success. Real job created. Workflow YAML parse, dependency install, TypeScript, browser JavaScript syntax and full `npm test` all passed.
- The first PR #70 attempt reproduced the same YAML plain-scalar error and created zero jobs. After changing both embedded Ruby commands to YAML block scalars, both workflows created real jobs and passed. This validates the root cause and repair.
- PR #70 was merged to main as `023c0b233a9828bf8a148a1f5f3f97bbab4d861d`. No production deployment, database mutation, migration or collection action was performed by this documentation/CI follow-up.


## PR #70 verification checkpoint
- Workflow/source verification commit: `19c7291ba9df58666beaf63832f8096afc36edeb`; GitHub Actions run #1998 and #1601 both passed on this code/workflow content.
- Later commits changed only audit, memory, handoff and production-readiness documentation. No workflow or application source changed after the passing CI runs.
- PR #70 was merged to main as `023c0b233a9828bf8a148a1f5f3f97bbab4d861d`. The current branch head is shown on the PR; no production deployment is associated with it.


## Owner enablement and Settings/audit follow-up — 2026-12-16
- Owner confirmed that GiGo autonomy was unpaused and that `draft` plus `internal_execute` were enabled. Read-only Supabase verification confirms `is_paused=false`; `observe`, `analyse`, `draft`, and `internal_execute` are enabled; `external_execute` remains disabled and approval-gated. Financial execution remains hard-denied.
- Read-only Supabase verification confirms the owner quota policies are saved and enabled: Decodo 8,000 requests/month; Apify 50 requests/month with a $0.0100 maximum cost per Actor run. Both currently show zero reserved requests. Provider records remain `configured`, with no health check timestamp; no provider health probe or collection batch was run.
- The Settings UI has a response-envelope bug: `GIGO_API.request()` already returns `p.data`, but the readiness renderer reads `result.data` and the quota renderer reads `data.data`. This makes configured tools, modules and quotas appear as zero/empty. Fix is in branch `fix/settings-response-envelope-and-autonomy-audit`.
- The autonomy audit UI error has a separate confirmed cause. Migration 0037 intentionally revokes authenticated SELECT on `autonomy_audit_events` and grants it to `service_role`; live privilege inspection confirms authenticated SELECT=false and service_role SELECT=true. The route incorrectly queried the audit table with the owner's authenticated JWT. The fix verifies the owner JWT first, then uses the server-only `ownerRows` helper with an explicit `user_id` filter for audit and approval records. No secret is returned to the browser.
- Regression coverage added for Settings response shape and service-role owner-filtered audit access. Full CI and live authenticated route verification are pending.
- The Supabase migration ledger currently reports six versions and does not include migration 0037 or the broader historical migration sequence, although the 0037 tables and RPC functions exist. Do not replay the historical setup bundle or manually insert ledger rows. Reconcile the complete migration history as a separate controlled database-maintenance task.
- Runtime checks: daily briefing schedule is enabled (next run 2026-12-17 06:00 UTC / 07:00 Africa/Lagos); scheduler heartbeat at 2026-12-16 18:11:34 UTC succeeded. Telegram delivery receipt for the 2026-12-16 briefing is `sent`, one attempt, at 06:00:42 UTC. This proves that delivery, not merely pairing, worked for that briefing.
- PR #69's dedicated SearXNG runtime run #30 passed live container startup, loopback readiness, JSON search results-array validation and cleanup. PR #70 was merged to main as `023c0b233a9828bf8a148a1f5f3f97bbab4d861d`.
- No project/task creation test was executed via the owner's authenticated GiGo session from this connector session. Do not claim those UI tool calls have passed until they are tested from the signed-in GiGo Assistant. No collection, provider probe, paid request, outbound message, payment, migration or production deployment was performed.


## PR #72 verification — 2026-12-16
- PR #72 fixes Settings response-envelope handling for readiness and collection quotas, and routes autonomy audit/approval reads through owner-filtered server-side access after owner JWT verification.
- Exact tested commit: `086c98099ee90825a7caa2bfedef08378d4a6410`.
- `GiGo checks` run #2004 (`49868800606`): passed workflow YAML parsing, npm install, dependency advisory report, SearXNG YAML validation, TypeScript, Worker build, migration bundle parity, full `npm test`, and high-severity dependency audit gate.
- `TypeScript typecheck` run #1606 (`49868800598`): passed workflow YAML parsing, npm install, TypeScript, browser JavaScript syntax and full `npm test`.
- All jobs and steps completed successfully. PR #72 is awaiting merge at this checkpoint. No production deployment or provider collection activity was performed.


## PR #72 merged and main verification — 2026-12-16
- PR #72 (`fix: restore Settings readiness, quotas and autonomy audit`) merged to `main` as `10a5f37ac4130bc4ed6f4bf0642fcbf8cd463f84`.
- Main `GiGo checks` run #2006 (`49869091114`) passed on the exact merge commit: workflow YAML parse, dependency install, advisory report, SearXNG YAML validation, TypeScript, Worker build, database bundle parity, full `npm test`, high-severity dependency audit gate and artifact upload.
- PR #72 pre-merge runs #2004 and #1606 also passed. Run #2004 executed 410 tests with 410 pass, 0 fail.
- No production deployment was initiated. The Worker/UI must be deployed through the existing Cloudflare production process before the Settings display and audit-history fixes become live. After deployment, verify readiness counts, quota values, and audit history in the signed-in Settings page.
- Remaining live validation: create a harmless test project and task from the owner's authenticated GiGo Assistant session; perform provider health checks only after the owner explicitly approves quota-consuming requests. Keep collection batches disabled until provider checks and the verified runner are separately reviewed.


## Production workflow rollout and runtime verification — 2026-12-30

- The GiGo Supabase project is `evluebrvgleewebddhjl` (eu-west-1, PostgreSQL 17.12, ACTIVE_HEALTHY).
- Production migration ledger confirms migrations 0063–0068 are applied in order. Migration 0067 (`20261230003951`) reconciles resume to running/queued/completed; migration 0068 (`20261230003955`) serializes claim locking with pause/resume/cancel workflow-row locks.
- Post-migration SQL inspection confirms the installed function definitions and privilege boundaries: authenticated owner-only control RPC; service-role-only claim RPC; no anon execution; claim RPC remains SECURITY INVOKER.
- Supabase health and performance checks returned no findings. Security checks still report pre-existing leaked-password protection and SECURITY DEFINER warnings; review those separately rather than suppressing them.
- Scheduler heartbeat at `2026-12-30 00:40:35 UTC` reported `success`, 1,246 ms duration, zero dispatched/claimed/completed/retried/failed jobs, and no error code. This verifies a recent scheduler tick, not workflow execution.
- Production inventory showed four existing workflows and four steps, all completed. No workflow was created or executed during this rollout.
- Repository `wrangler.toml` keeps `WORKFLOW_EXECUTOR_ENABLED = "false"`. The workflow executor remains disabled. Do not change it without a separate, bounded read-only execution approval.
- Recent GitHub main commit `77f38138e6acc3f93542a4b8b8d442f939193542` passed the full GiGo checks and PostgreSQL workflow concurrency integration. This is source/CI verification, not proof of active Cloudflare deployment.
- Remaining production gates: confirm active Cloudflare Worker version/traffic; run authenticated UI smoke tests; verify AI provider health and collection-provider credentials; inspect Whop signed webhook/account binding; finish research document extraction and evidence citations; keep email delivery and all financial/external actions disabled until separately reviewed and approved.
