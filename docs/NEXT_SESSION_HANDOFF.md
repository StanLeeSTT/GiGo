## External integration and repository backlog audit — 2027-01-01

- Production Telegram DB records show one linked, enabled private connection with notifications enabled; 17 historical Telegram delivery receipts are marked sent. The linked account's last_seen_at is 2026-12-17, and update receipts include 23 completed, one failed and one processing. Treat Telegram as historically connected, not currently health-verified; verify webhook info and perform a harmless owner-only status/briefing delivery before relying on it.
- Whop payment event table has zero recorded events and no action execution records. Combined with the prior account mismatch blocker, Whop is not production-verified for management or webhook use. Keep it paused until account binding and a signed harmless test event are verified.
- Notification events currently contain 21 queued in-app notifications and no delivered status in that table. Investigate whether the in-app inbox is expected to retain queued state or whether a delivery/acknowledgement transition is missing. Do not mark them delivered without a user-visible read/acknowledgement path.
- Open GitHub PR backlog at this audit: #125 creator-video library UI (draft; checks partial; migration 0069 absent in production), #79 Cloudflare Pages custom-domain preparation (draft; DNS and live Pages rollout deliberately not performed), and #67 SearXNG workflow YAML repair (old branch, not yet reconciled against current main). Review whether #67 is superseded by current workflow files before closing or reviving; do not perform DNS cutover for #79 without the owner-controlled domain and explicit final approval.
- The latest documentation-only main commit is `027f00edc8d7c0f01d054b3b4f97fa2acc9c10d8`. GiGo checks passed; PostgreSQL workflow concurrency was still in progress when last inspected. No source code changed in this audit.

## Creator-video library follow-up discovered during Jan 1 audit

- Open draft PR #125: https://github.com/StanLeeSTT/GiGo/pull/125, head `2848faeff8b10c45e5946c59586fed86ae54810a`, adds Product Studio creator-video metadata UI and owner-authenticated API route.
- PR #125 exact-head checks currently show Cloudflare Worker build success, TypeScript typecheck success and PostgreSQL workflow concurrency success. It is still draft, GitHub reports it is not mergeable against the latest main, and no full GiGo checks were present in the observed check-run set. Do not merge based on these checks alone.
- Migration `0069_creator_video_course_factory` exists in the merged course-foundation source but is absent from the live production migration ledger. It creates owner-private video metadata, caption cues, course/module/lesson/step/asset tables and owner RLS policies. It is not applied to production.
- PR #125 stores video metadata only. It does not yet download/import captions, run AI course generation, expose a guided curriculum editor, export finished course assets or deliver learner progress. Do not describe the creator course factory as complete.
- Before release: reconcile PR #125 with latest main, run complete exact-head CI, review all migration 0069 SQL and policies, apply only after approved release checks, deploy, and verify an authenticated create/list/readback flow. Then implement caption import, AI curriculum generation, course editing, export and learner delivery as separate tested slices.

## Production and continuous-agentic readiness checkpoint — 2027-01-01 19:30 UTC

- Owner supplied Cloudflare Workers & Pages evidence: production Worker `gigo-api` active version `3aa1975a`, status Ready, 100% traffic, 0 requests/sec and 0% error rate at the screenshot time. It was built from `main` after the task-idempotency merge and documentation commits. This confirms rollout, not every runtime capability.
- Live Supabase migration ledger for project `evluebrvgleewebddhjl` includes `0063_durable_workflows`, `0064_owner_workflow_creation`, `0065_pause_aware_workflow_claims`, `0066_workflow_owner_controls`, `0067_resume_completed_workflows`, `0068_serialize_workflow_claims_with_lifecycle`, `0070_task_create_idempotency` and `0071_restrict_task_idempotency_function_grants`. The two idempotency migrations are recorded as versions `20270101191902` and `20270101192026`. Earlier applied migrations also include scheduler heartbeat and provider health.
- Read-only production SQL confirmed the owner autonomy pause is off; observe, analyse, draft and internal_execute policies are enabled without per-action approval; external_execute is enabled but requires approval. Financial execution remains permanently prohibited by product policy.
- Scheduler heartbeat was `success` at `2027-01-01T19:28:34.108Z`, duration 271 ms, with no error code and zero failed/retried jobs. Daily Command Briefing schedule is enabled for 07:00 Africa/Lagos; its 2027-01-01 job completed at 06:00:38 UTC with one attempt and no recorded error. This verifies the scheduled Worker/job loop is alive.
- Live workflow records contain four completed one-step workflows (Dec 29), all `projects_list` / `observe`, each with persisted result hash and verification evidence. This is evidence that the scheduled read-only workflow executor ran. It is not evidence of general-purpose agent execution. Current Cloudflare environment variable value was not directly readable in this session.
- Source audit: `src/operations/workflow-worker.ts` currently executes only eight allowlisted read-only actions (`projects_list`, `tasks_list`, `research_list`, `products_list`, `partners_list`, `leads_list`, `offers_list`, `workspace_snapshot`). Workflow creation explicitly saves plans for future execution; it does not execute synchronously. The scheduler calls one read-only workflow step per minute tick when `WORKFLOW_EXECUTOR_ENABLED === "true"`. Therefore durable scheduled observation is live, but the intended autonomous multi-step internal write/coordinate/verify loop is not complete.
- The current assistant registry has 62 entries: 59 marked available and 3 planned (`outreach.send`, `launch.publish`, `commerce.manage_payments`). “Available” means a registry/runtime capability, not proof that a provider credential is connected, healthy or end-to-end verified.
- Live collection provider rows: Apify and Decodo are configured but have no health-check timestamp and have `owner_quota_required`; GiGo Safe HTTP Batch is configured but health/quota state remains unknown. Do not call these healthy or start paid/owner-quota collection.
- Source readiness reports outbound delivery and publishing disabled; Whop/Telegram/Maxun/collection dispatch configuration presence still requires provider-specific runtime verification. Brevo remains transactional-only/inactive; Gmail OAuth is not configured. No emails, publishing, payments, external collection or provider activation were performed.
- **Critical remaining engineering work:** upgrade durable workflows from read-only steps to safe, policy-checked internal execution with explicit action schemas, owner scope, idempotency, audit-before-side-effect, readback verification, lease fencing, bounded retry and pause checks; allow the AI Brain to plan and resume those workflows without relying on a live chat tab. Add workflow notifications and meaningful Operations Centre progress. Keep external side effects separately gated.
- **External tools:** do not “enable all” by changing a single policy flag. Implement and verify each provider adapter, credentials/scopes, identity, webhook delivery, suppression/opt-out, quota, audit and rollback. Never send partnership emails or publish content as a readiness test. Do not activate financial execution.
- Preserve the core product identity in `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md`: one private owner-only AI operating partner coordinating all business modules; outreach/email is only one tool, not the product. Cloudflare Workers are event-driven, not permanent daemons: continuous operation means scheduled/event-driven durable work with checkpoints, not a process held open forever.

## Research PDF extraction implementation — 2026-12-30

- PR #120 is merged to `main`; merge commit: `67ec475856cb471d4388d4be58cdf98184e7715b`.
- Adds `pdfjs-serverless@1.3.1` for edge-compatible text-layer PDF extraction from owner-authorized private Supabase Storage bytes, after ownership, size and SHA-256 checks.
- Extraction is bounded to 5 MiB, the first 30 pages, 300,000 characters, 50 passages and 12,000 characters per passage. Evidence retains page locators and `pdf_text` provenance.
- Extracted passages remain `unreviewed`; claim verification is explicitly not performed. Scanned PDFs without a text layer return an OCR-required error; no third-party OCR or document transfer is used.
- No migration was needed; existing evidence schema supports page locators and PDF provenance.
- Main CI run `52651063995` passed installation, YAML validation, TypeScript, Worker dry-run build, DB bundle check, full tests and the high-severity dependency audit gate. Separate PostgreSQL concurrency run `52651064022` also passed its real PostgreSQL workflow lease concurrency test.
- Cloudflare deployment of this merge has not been confirmed. A successful build is not proof of production rollout; verify the active `gigo-api` version before testing a real upload.
- Follow-up UI defect found during continuation: the uploaded-document card still disabled the Extract evidence button for `application/pdf`, despite the API supporting PDF extraction. PR in progress adds PDF to the UI allowlist and a regression test.
- No production migrations, Worker variable changes, workflow execution, emails, external collection or financial actions were performed in this PDF milestone.
## Production briefing verification and report retrieval fix — 2026-12-28

- Owner supplied Cloudflare dashboard evidence showing Worker gigo-api production version 49708e79 Ready at 100% traffic, built from main after PR #90/#92. This confirms deployment rollout, not correctness by itself.
- Read-only inspection of Supabase production records confirmed the owner’s actual GiGo conversation at 2026-12-28 06:36–06:54 UTC. The first today’s briefing response said it could not retrieve the generated report. The subsequent unfinished-work request did call live list tools and produced a detailed response, while explicitly marking partners, leads, offers, marketing, creative, customer cases, learning and integrations as uninspected due to a tool batch limit.
- The actual 2026-12-28 daily_briefing job b4524dbf-0c84-46f9-8bdc-b2ed4a9d061c was persisted as completed, started 06:00:34 UTC and finished 06:00:39 UTC. Its report incorrectly described itself as still processing and predicted it would finish shortly. Source cause: the worker included the current job in its own recent_jobs context before marking it completed.
- New source fix branch excludes the current daily-briefing job from its own recent-job context and explicitly prohibits self-status claims or future completion predictions. Adds a regression test.
- The follow-up now also changes jobs_list to return concise status metadata rather than up to 100 full progress/report payloads. The briefing playbook directs GiGo to find the newest daily_briefing job with jobs_list and retrieve its persisted report using jobs_get only when that job is completed; added an operating-instructions regression test.
- Adds a focused read-only jobs.get assistant tool so GiGo can retrieve one owner-scoped persisted job report without listing up to 100 large job progress payloads. Includes registry/model-schema/handler parity and source-level tests. It returns only the selected job’s saved report (bounded to 14,000 chars) and persisted status; it does not mutate jobs.
- These changes are in a new PR and are not yet merged/deployed. Re-check exact-head CI before merge; after merge, verify Cloudflare deployment and repeat a live read-only today’s briefing test.
- The production DB/log inspection was read-only. No job was queued, no workspace record was modified, and no migration, provider, secret, email or external action was performed.

## GiGo assistant reliability follow-up — 2026-12-28

- Reviewed the owner-provided GiGo conversation transcript. “What is today's briefing?” returned a generic greeting; a later unfinished-work request failed once; the eventual snapshot mixed test/demo records into real priorities and predicted that a processing job would finish shortly without evidence shown in the transcript.
- Source inspection found that the workspace-context trigger missed “briefing”, “brief me” and “work remains” phrasing. The START / RESUME playbook also matched “daily briefing” but missed common variants and did not require current-turn evidence for every module it reported.
- PR #87 assistant tool registry parity tests passed exact-head TypeScript typecheck and GiGo checks after PR #88 corrected both source-parsing assertions. PR #88 was squash-merged into PR #87's branch; PR #87 then passed both required workflows on updated head and was squash-merged to `main` as `6d6158f180e4ad351e9087ce1a684bcf0c23ef3c`.
- PR #90's briefing-intent/context/playbook source fix and regression tests passed both exact-head workflows on `dd0d84c13ad7ce148b3fa4699c18375b949fd3d7` (TypeScript typecheck and full GiGo checks, including build, DB bundle check, all tests and dependency gate) and was squash-merged to `main` as `93d39231f0b9b25a9aea35341c29aa90c5fd7230`. The change recognizes “today's briefing”, “brief me” and “work remains”; it requires current-turn list-tool evidence for each module reported, separates test/demo records, and prohibits unsupported job-completion predictions.
- The transcript is user-supplied evidence, not a live production trace. We have not independently retrieved the corresponding live GiGo conversation/job records or confirmed production behavior.
- No production deployment, database migration, live workspace mutation, provider activation, secret change or external email action was performed. The briefing correction is merged to `main` but awaits a separately approved deployment and live verification.
- Keep `memory.md` and `docs/NEXT_SESSION_HANDOFF.md` current for every meaningful GiGo change.

## Latest progress — 2026-12-28

- PR #86 merged to `main` as `23decd3c89813406f5fc4618c7be6a8f3cee6241`. It aligns the personal autonomy and operating manual with the intended partnership outreach model: GiGo may eventually send gentle, relevant, in-scope messages without per-recipient approval once an exact campaign/provider/recipient/sending/quota policy is owner-authorised and the sender is implemented. It must stop on reply, decline, opt-out, complaint, identity uncertainty or provider warning. Binding negotiation and financial execution remain prohibited.
- PR #86 exact-head TypeScript typecheck and GiGo checks passed before merge.
- Began the next engineering foundation: `feat/assistant-tool-registry-parity`. Added tests to ensure each registry entry marked available has a matching model tool definition and executable runtime handler; planned tools must not be advertised or have accidental handlers; model tool names must map to registry entries and have permission classifications.
- These tests are not yet CI-verified and the branch is not merged. No production code has been deployed and no database migration has been applied.
- Continue next by running exact-head CI, fixing any parity failures, and then implement the smallest safe durable internal agent workflow executor. Keep `memory.md` and this handoff updated in every meaningful GiGo development change.

## Source-level agentic readiness audit — 2026-12-27

- Added `docs/GIGO_AGENTIC_READINESS_AUDIT_2026-12-27.md`, based on source inspection at main head `535bd0f836b2958dbacb26e69c7e13d5639ae4c7`. It distinguishes existing foundations from the missing durable multi-stage agent runner.
- Confirmed source-level limits: Assistant tool loop is at most four rounds and five tool calls per round; generic durable jobs have five allowlisted types; `custom` produces an AI report but does not execute Assistant tools; scheduler claims at most one generic due job per tick; Telegram uses a separate restricted read-only tool path; context retrieval is bounded lexical search, not semantic/full-history recall.
- Confirmed that `outreach.send` remains planned and the external execution gate blocks sender actions. Merged outbound migrations 0060–0062 remain unapplied; Brevo adapter is transactional-only/inactive; Gmail OAuth domain blocker remains unresolved.
- Recommended next engineering priority is a persistent, resumable, internal-only agent workflow executor with explicit plan/step state, tool registry parity tests, idempotency, verification, checkpoints and Operations Centre visibility. Do not treat the generic `custom` report job as this capability.
- This audit is source-level only. Reconcile current live deployment, Supabase migration ledger/schema, owner policies, scheduler and Telegram state separately before claiming production readiness. Do not deploy or apply migrations without explicit approval.

# Current authoritative handoff — GiGo agentic operating partner (2026-12-27)

**Product identity:** GiGo is a private, single-owner autonomous personal AI assistant and business operating system. It is an AI operating partner. It is not an email-sending product. Email, partner outreach and every other module are tools the central AI Brain selects and coordinates to accomplish the owner's goals. The detailed controlling contract is in `memory.md` and the opening section of `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md`.

## Owner's current outcome and deadline

- The owner wants a useful GiGo operating before **2027-01-01**.
- The desired behaviour is end-to-end agentic: understand a goal, use context, plan, research, decide, coordinate modules/tools, execute permitted internal work, persist progress, verify outcomes, recover safely, and proactively report results.
- The owner explicitly clarified that outreach/email is a capability GiGo can use to contact a suitable/verified partner when appropriate, not the purpose of GiGo.
- Partnership communications should be relevant, truthful, gentle and individually considered. GiGo should assess mutual benefit and partnership fit rather than send generic volume.
- The shared outbound quota target is a hard maximum of 30 recipient attempts per Africa/Lagos day across all providers, with the current staged policy beginning at 10. Do not immediately send 30.

## Current code checkpoint

- Main head at the time of this handoff: `fb07c4c1fcc1ad702c0c2a1f6673e27d806aae75`.
- PRs #80–#83 are merged. They provide the owner-only Gmail OAuth foundation, inactive transactional Brevo adapter, shared outbound quota and recipient-aware quota reservations. This is infrastructure only, not an active sender or autonomous partnership workflow.
- Migrations `0060_shared_outbound_quota.sql`, `0061_gmail_owner_oauth.sql` and `0062_recipient_aware_outbound_quota.sql` are merged but **not applied**.
- Brevo API key is configured as a Worker secret and scoped to Transactional email only. The adapter is inactive and transactional-only; do not use it for promotional partnership pitches. The proposed Reply-To `thegreatmind601@gmail.com` remains unconfigured pending review and explicit approval.
- Gmail OAuth is not configured or authorised. `gigo.jo3.org` is a DNSExit subdomain under `jo3.org`; the owner cannot currently verify the top-private domain, so it is not an acceptable Google OAuth verification domain. Do not create credentials or configure Gmail OAuth against this host until an owner-controlled eligible domain and callback are selected and reviewed.
- The owner wants a separate provider evaluated for lawful, relevant B2B partnership outreach. No alternative provider has been approved or activated. Verify current AUP, applicable recipient/sender laws, API, cost/free tier, rate limits, sender authentication, bounce/complaint handling, unsubscribe/suppression and webhook support before recommending or connecting one.
- Brevo must not be used for contacts harvested from public websites/social networks where Brevo policy prohibits them. Do not bypass provider rules by renaming the outreach purpose or moving prohibited lists to another provider.
- Shared quota: global pause by default, initial cap 10/day, staged 10 → 15 → 20 → 30, maximum 30 recipient attempts/day across providers. Failed/rejected/uncertain attempts count. No automatic retry of uncertain sends.

## Work to prioritise before 2027-01-01

1. **Audit actual main, not just docs.** Compare central assistant, tool registry, permissions, context/memory, scheduler, durable jobs, research, Operations Centre, modules and deployment against the product charter. Separate working code from UI-only or unverified claims.
2. **Make the AI Brain the real orchestrator.** Ensure it can inspect tool capabilities/policies, choose tools, decompose tasks, invoke tools, maintain workflow state, verify persisted results and report blockers. Avoid hard-coded email-centric orchestration.
3. **Close the dependable internal workflow loop.** Multi-step goal → plan/tasks → research/evidence → internal module actions → durable checkpoints → verification → briefing/notification. Add idempotency and safe recovery where missing.
4. **Audit context and memory retrieval.** Confirm the assistant retrieves relevant owner decisions and current workspace state, preserves uncertainty and does not confuse old handoff checkpoints with live state.
5. **Validate scheduler/Telegram and operations.** Confirm heartbeat, schedule execution, delivery receipts, retry behaviour, quiet-hours and owner-only access from current live evidence.
6. **Reconcile database migrations carefully.** The repository history and live Supabase migration ledger have previously diverged. Inspect the live ledger/schema and reconcile; do not replay the setup bundle or blindly apply migrations 0060–0062. Confirm dependencies and backups first.
7. **Run full source CI and targeted authenticated end-to-end tests.** Test safe read, draft, internal create/update, tool routing, context retrieval, audit, pause/fail-closed, scheduled continuation and recovery.
8. **Prepare production release.** Confirm exact main commit, current Worker deployment, environment/secrets, health/auth, rollback and user-visible release notes. A merged commit or successful CI is not a deployment.
9. **Keep external outreach gated.** Provider choice, compliance, domain, sender identity, inbound replies, suppression, per-recipient quota and audit must all be verified separately. Do not send live email as part of the core readiness audit.

## Autonomy contract

Observe/analyse/plan/draft and permitted internal workspace actions should be agentic. External actions require an implemented, registered, policy-compliant tool and final safeguards; approval is required where policy/risk demands it. Financial execution remains permanently denied. The AI may prepare financial or contractual analysis but may not move money, make purchases, accept binding counteroffers or sign agreements. Every result must be verified before being reported as complete.

## Release honesty

A passing CI run proves only the code covered by that run. A merged PR is not a deployed Worker. A migration file in GitHub is not an applied migration. A configured secret is not a healthy provider. A saved draft or queued message is not a delivered email. Report exact status and evidence for each layer.

---

# GiGo ephemeral SearXNG merge and migration checkpoint — 2026-12-16

- PR #65 merged to `main` by squash: `4ee0c9bf0126909a368d922a196101515af483aa`.
- Exact PR-head CI at `326b3c460b54d438216dda1162a52b95a53388f1` passed: `GiGo checks` and `TypeScript typecheck` both completed successfully.
- Supabase migration `0058_ephemeral_searxng_provider_health.sql` applied successfully to project `evluebrvgleewebddhjl`; recorded migration version `20261216155658`.
- Verified `public.gigo_set_collection_provider_health(uuid,text)`: SECURITY DEFINER, empty search_path, EXECUTE denied to anon/authenticated and granted to service_role.
- SearXNG workflow implementation is on main: GitHub Actions starts a temporary Docker SearXNG container, binds only `127.0.0.1:8888`, creates per-run secret/settings, enables JSON output and removes the container in `always()`. Adapter only accepts runner loopback and no longer requires external SearXNG URL/token secrets.
- No live SearXNG container startup/search health workflow has yet been executed; the CI checks are code/tests/typecheck, not proof that the image boots in Actions. The image currently uses `searxng/searxng:latest`; pin a verified image release/digest after runtime verification.
- Main-branch `GiGo checks` run `49839374158` was still in progress at this checkpoint. SearXNG runtime workflow failure was subsequently traced to invalid YAML from unindented settings heredocs; see the 2026-12-16 diagnosis addendum below. The zero-job runs did not execute a runner or container.
- No Cloudflare production deployment was requested or performed. No collection batch, paid Apify/Decodo requests, YouTube quota usage, creator outreach or external actions were started.
- Next: review PR fix/searxng-workflow-yaml-validation and verify exact-head CI. Do not dispatch provider-health or collection workflows as part of the YAML repair; they can perform provider probes or collection work. Confirm SearXNG runtime only after the dedicated runtime test completes successfully. Do not deploy Worker or activate scheduled collection without explicit authorization.

---

# GiGo ephemeral SearXNG implementation checkpoint — 2026-12-16

- Implemented the first Option 2 code pass on branch `feat/ephemeral-searxng-runner`, PR #65: https://github.com/StanLeeSTT/GiGo/pull/65.
- GitHub Actions workflows now define temporary SearXNG Docker startup, loopback-only publish at `127.0.0.1:8888`, a per-run generated secret/settings file with JSON output enabled, and an `always()` container cleanup step. This is on-demand runner compute, not a persistent server.
- Adapter now rejects non-loopback hosts and uses no SearXNG bearer token or externally supplied URL. Workflow env no longer requires `SEARXNG_BASE_URL` or `SEARXNG_API_TOKEN`.
- Provider registration now describes `self_hosted` + `runner_loopback_http`; migration 0058 preserves all provider health RPC branches, changes only the SearXNG contract, and migrates existing SearXNG provider rows to the new configuration.
- Added/updated adapter, provider onboarding, provider health, and workflow-secret regression tests. Collection engine docs updated.
- First PR CI failed on tests that still expected the retired external URL/token contract; those tests were corrected. Latest PR head at checkpoint: `338c69be8e4e55c1254ff18135346fcc6d4137ca`; latest exact-head CI result has not yet been observed. Do not merge until all required checks pass.
- No SearXNG container has been started in a live workflow yet. No migration 0058 has been applied to Supabase. No production deployment or collection run has occurred.
- The current workflow uses `searxng/searxng:latest`; pin a verified image digest/release after a real startup/JSON health test before treating the runtime as production-stable.
- Next: verify exact-head CI and inspect/fix any remaining failures; then confirm the container starts and JSON endpoint responds in a trusted manual workflow run after migration readiness. Only merge once checks are green. Do not deploy or run paid providers/outreach without separate authorization.

---

# GiGo creator-discovery production activation checkpoint — 2026-12-16

- Owner confirmed Cloudflare Production deployment after PR #64 merge. Cloudflare dashboard screenshot shows active deployment version `30803456`, 100% traffic, 0% error rate; deployment history includes merged creator-discovery code commit `d9fe166a` (ready) and subsequent docs commits. Therefore merged Worker/UI code is deployed to Production.
- Supabase migration `0057_creator_discovery_provider_health.sql` was applied successfully as migration `20261216145746_creator_discovery_provider_health`.
- Verified function `public.gigo_set_collection_provider_health(uuid,text)`: SECURITY DEFINER with empty search_path; EXECUTE denied to anon/authenticated and granted only to service_role. Supabase security advisor returned existing project-wide warnings for other security-definer RPCs and RLS tables; none of the findings named the new health function.
- Owner-approved provider quotas remain saved and verified: Decodo enabled, 100 monthly reserved requests, no per-run dollar cap supported by current schema; Apify enabled, 5 monthly reserved requests, $0.25 per-run maximum. Current monthly usage was not queried in this checkpoint; no provider health workflow or provider request has been run.
- Latest main commit at verification: `e353396d9c0d132e420f33e30ad418cbb5369ee4`; latest GiGo checks run `49823338551` completed successfully.
- The health-check workflow `.github/workflows/collection-provider-health.yml` is manual `workflow_dispatch` only. GitHub connector currently exposes no workflow-dispatch action. It reads these repository secrets: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `APIFY_API_TOKEN`, `DECODO_API_KEY`, `SEARXNG_BASE_URL`, `SEARXNG_API_TOKEN`, `YOUTUBE_DATA_API_KEY`. Existing values cannot be inspected through the current connector and must not be pasted into chat.
- Next owner action: GitHub repo → Actions → “GiGo safe collection provider health check” → Run workflow → branch `main`. This will run credential/endpoint health checks and promote only providers that pass. It does not start collection runs, but it does call configured provider health endpoints; YouTube health uses one official API quota unit. Confirm secret names are present first. Do not run collection until health results are reviewed.
- After the workflow passes, perform one controlled Decodo public HTTPS scrape and one fixed Apify Web Scraper actor run, each with the owner-approved quota guards; verify monthly reservation counters and provider billing dashboards. Keep SearXNG unconfigured until a private HTTPS base URL is supplied. No outreach or creator messaging.
- Remaining known code-quality follow-up: worker log JSON strings in `scripts/collection-batch-worker.mjs` have an escaped-newline formatting defect; fix separately before relying on line-oriented log parsing.

---

# GiGo creator discovery merge and provider budget checkpoint — 2026-12-16

- PR #64 (`feat(collection): add evidence-backed creator discovery providers`) was merged after exact-head CI passed. Final tested head: `0c8ae63b3e587df5fcbce1769cc3e715d60928d1`; squash merge: `f6315b2c4e1401033ed045bb03c0042abafecf11`. Main now points to that merge commit.
- Added bounded official YouTube Data API creator discovery: one `search.list` call (100 units), channel detail lookup, up to five recent uploads per channel, and video statistics. Public search results from SearXNG remain leads, not verified candidates. Candidate assessment keeps unknown fields unknown, requires at least three recent public view samples to score reach consistency, and carries provenance.
- Added owner-authenticated Partner Studio import from a verified YouTube collection item. It checks the signed-in owner's RLS visibility, rejects unverified search leads, checks existing profile URL, saves as a new candidate requiring manual review, and does not contact creators.
- YouTube API key restriction was owner-confirmed saved: YouTube Data API v3 only; application restrictions None. No YouTube API request or quota consumption has been performed.
- Owner approved conservative initial provider budgets. Saved directly in the existing `collection_provider_quota_policies` table for the owner:
  - Decodo: enabled, 100 reserved requests per month, no configured per-run dollar cap (current schema supports request cap only).
  - Apify: enabled, 5 reserved requests/runs per month, maximum $0.25 per actor run.
  - Save was verified by SQL readback. Current monthly usage rows were empty before the change; no requests have been reserved or spent by this checkpoint.
- Existing provider adapters reserve quota before each external request. Apify passes `maxTotalChargeUsd=0.2500` to its fixed Web Scraper actor and is limited to at most five pages per run. Decodo reserves one unit per public HTTPS scrape request.
- Supabase migration ledger currently lists only timestamped migrations through `20261215043101_scheduler_runtime_heartbeat`; migration `0057_creator_discovery_provider_health.sql` is merged in GitHub but not applied in Supabase. The quota tables already exist in the live schema; the current API/Settings quota route depends on them.
- The merged main-head `GiGo checks` workflow was still in progress at the last observation. The exact PR head CI completed successfully. No production deployment has been performed, so the merged UI/API and workflow code are not yet confirmed live on the Worker.
- No Apify or Decodo credential health test has been run; no API calls or paid usage were consumed. The repository's provider-health workflow is `workflow_dispatch` only, and no workflow-dispatch action is available through the current GitHub connector. To run the credential check after deployment, dispatch `GiGo safe collection provider health check` from GitHub Actions on `main`; it verifies credentials and promotes registered providers but claims no collection jobs.
- Next: confirm post-merge main CI; deploy Worker only with explicit approval; apply migration 0057 through the approved Supabase migration process; confirm existing GitHub Actions secrets for Decodo/Apify without revealing them; run provider health check; then run one small Decodo scrape and one Apify fixed-actor scrape under the approved caps, verifying usage counters and actual provider billing. Keep external outreach disabled.
- A code-review follow-up remains: worker JSON log statements in `scripts/collection-batch-worker.mjs` contain escaped backslash-n strings rather than newline escapes. This affects log formatting, not provider safety; correct in a small follow-up PR before relying on logs for diagnostics.

---

# Creator UI and provider quota checkpoint — 2026-12-16

- Latest PR #64 head at checkpoint: `de4f9716409104e8c9c7f7032e1c98659c73ad65`; PR remains draft/open/unmerged. Latest CI for the earlier corrected scorer head `2c347d752f9edac70909e8c735bad3fc2b5cf93c` passed both PR checks. Subsequent Partner Studio UI commits through `f5cada747e34d0e60a540f4f99bbaa5a307d558a` had GiGo checks pass; TypeScript typecheck was still running when last checked. Exact-head CI for `de4f971` is pending.
- Corrected subscriber-count parsing in `src/collection/creator-scoring.ts`: the previous escaped digit regex rejected valid numeric strings. The scorer test then passed in CI at `2c347d7`.
- Added Partner Studio UI panel in `public/partners.html` and `public/partners.js` to list collection items, filter only official YouTube channel records, show bounded recent upload sample, and allow owner-triggered import to the existing API route. Search leads are filtered out; UI explicitly states import does not contact creators.
- Added regression coverage in `tests/collection-ui.test.mjs` for creator discovery import and quota settings controls.
- Existing Settings UI already has Decodo and Apify quota controls backed by `POST/GET /api/v1/collection/quotas`. Migration `0048_collection_provider_quota_ledger.sql` provides:
  - Decodo: owner-enabled monthly hard request limit; each public URL scrape reserves one request before the external call.
  - Apify: owner-enabled monthly Actor-run request limit plus required per-run USD hard ceiling passed as Apify `maxTotalChargeUsd`.
  - Both policies default disabled and reservations are service-role-only under a live collection job lease. Quota exhaustion blocks the request.
- Important billing nuance: Decodo's current guard is a monthly API-request ceiling, not a USD spend ceiling. It must not be described as a monthly dollar cap. Apify has a per-Actor-run USD cap but no aggregate monthly USD ledger in the current migration. If owner wants monetary ceilings beyond these guards, add a conservative budget reservation ledger after confirming provider billing units/usage reporting.
- No quota values have been saved or enabled by this work. No live Decodo/Apify calls, health checks, paid-provider requests, production migration, merge or deployment occurred. Existing provider credentials are not verified merely because secrets were previously added.
- Next: confirm exact-head CI; inspect/close any remaining tests; owner must choose Decodo monthly request cap and Apify monthly Actor-run cap plus max USD charge per run before saving. Then verify secrets exist without exposing them, provider health checks, and one minimal owner-approved live request each. Do not activate or spend without explicit approval. SearXNG private HTTPS base URL still needed for its configuration.

---

# Creator import CI correction — 2026-12-16

- Partner Studio import route was added at `POST /api/v1/collection/items/:id/partner-candidate`. It requires a signed-in owner, reads the selected item through that owner's RLS, accepts only official YouTube channel records, checks for an existing profile URL, and creates a review-required candidate. It does not send outreach.
- First CI for route commit `9c887bf2267c5b84799afb45b87c2f53318069cf` failed TypeScript at the route matcher because a slash-escaped regular expression was written with doubled backslashes. This was identified directly from the Actions job log and corrected in `922e1a1f73ba7a68b8885fc0d2cb4c1a906e241a` using a RegExp string. CI for the corrected code head is pending.
- Assessment module and mapper are in `src/collection/creator-scoring.ts`; tests are in `tests/creator-scoring.test.mjs`. The API import remains an owner-triggered save and preserves evidence provenance; unknown diligence dimensions stay unscored.
- Current PR #64 remains draft/open/unmerged. No live YouTube requests, provider health checks, SearXNG configuration, production SQL, deployment, external contact or paid API calls occurred. Migration 0057 remains branch-only.
- Next: check exact-head CI; if green, add Partner Studio UI affordance to select a collection item and call the new import route, and expose read-only candidate evidence in Telegram. Close duplicate race with a unique index only after auditing current duplicate URLs. Do not merge/deploy/activate without explicit approval.

---

# Partner Studio creator-import continuation — 2026-12-16

- Added a pure evidence-aware assessment module and tests. Unknown dimensions are not fabricated; incomplete assessments remain `investigate` with a null total. Recent reach uses up to five public upload view counts and is only scored with at least three samples. Verified competing offers, fraud/impersonation or rights/safety blockers force `hard_stop`.
- Added `assessYouTubeCollectionItem`, which maps only verified official-API YouTube channel collection items into the existing Partner Studio candidate fields and carries collection-item ID, source URL, observation time, access method, permission context and sampled video evidence. SearXNG search results and other unverified leads are rejected by this mapper.
- Added owner-authenticated `POST /api/v1/collection/items/:id/partner-candidate`: it fetches the selected item under the signed-in user's RLS, rejects non-YouTube/non-channel/unverified items, checks for an existing candidate by profile URL, and creates a new Partner Studio candidate only after the owner explicitly requests the import. It never contacts the creator. New candidates are status `new`, flagged for review, and default to `investigate` until due diligence fills the remaining score dimensions.
- No new SQL migration is needed for the import because existing `partner_candidates` fields already store metrics, score components, evidence and due diligence. No new uniqueness constraint was added; the route performs an owner-scoped duplicate check but concurrent duplicate requests remain a small race to close with a database constraint after duplicate-data audit.
- CI for code head `9c887bf2267c5b84799afb45b87c2f53318069cf` was in progress at checkpoint (GiGo checks run `49792549024`, typecheck run `49792557290`); do not claim passing until completed. Docs updated in this commit will need their own exact-head CI confirmation.
- PR #64 remains draft/open/unmerged. Migration 0057 remains unapplied. YouTube key is restricted and saved as owner-confirmed, but no API health check or quota-consuming live discovery has been run. No provider registration/promotion, production SQL, deployment, paid-provider use or outreach occurred.
- Next: verify exact-head CI and fix failures; add UI action in Partner Studio to import a selected YouTube collection item; add Telegram read/review tool for candidate evidence; audit existing duplicate profile URLs before introducing a safe unique index; finish SearXNG configuration and cross-platform public evidence only when a private HTTPS endpoint is supplied. Ask for the SearXNG base URL (not token) when ready. No outreach without separate approval.

---

# Creator assessment continuation — 2026-12-16

- Latest previously verified PR #64 head `7f12ec4f61121c9c4edcb48f4e5d73bc45d1940e`: push workflow and both PR workflows completed successfully. PR remains draft/open/unmerged; no production deployment.
- Added `src/collection/creator-scoring.ts` and `tests/creator-scoring.test.mjs`. The pure assessment function maps verified facts into the existing `partner_candidates` schema; unknown dimensions stay absent, incomplete assessments remain `investigate` with null total score, and verified direct competition/fraud/rights blockers override score. Recent reach is scored only with at least three public view samples; samples are capped at five. Follower target band is recorded as due-diligence metadata, not automatically treated as a complete audience-fit score.
- This is a tested-in-CI-pending assessment building block, not yet wired to dataset-to-Partner-Studio ingestion or the API. No candidates are auto-created; owner review remains required. New scorer/test commits currently culminate in `fa49f6f22a2298bd2b1a6043dd85a189578354ca`; exact-head CI has not yet appeared.
- YouTube key restriction was owner-confirmed saved: YouTube Data API v3 only, Application restrictions None. Secret remains in GitHub Actions. No live API test or quota consumption has been run.
- The existing `partner_candidates` table already contains follower_count, average_views, score_components, total_score, recommendation, evidence and due_diligence fields; no new database migration is required just to map the assessment result. Existing API POST logic independently calculates score from complete weighted dimensions and hard_stop; integration must preserve that contract.
- Remaining: await exact-head CI, inspect/fix any failure; wire a deliberate owner-approved import route from collection dataset item to Partner Studio with canonical URL deduplication and provenance; add UI/Telegram read/review flow; add robust profile verification for platforms without official public metrics. Do not auto-contact creators.
- Migration 0057 remains branch-only/unapplied; no provider health check, registration, promotion, production SQL, merge, deployment or external outreach performed. No paid API calls.
 
---

# Creator discovery continuation — 2026-12-16

- Current PR #64 head before this documentation checkpoint: `4657d7b28fa323fae43c2f1fb259ab5bcad08862`; PR remains draft/open and unmerged. Base is current `main` at `c89b307b936410272ea8461bd2d10e2183e0aa80`.
- Owner confirmed the Google API key is saved and API-restricted to YouTube Data API v3 only; Application restrictions remain None for GitHub-hosted runners. The existing GitHub Actions secret `YOUTUBE_DATA_API_KEY` remains in use. No key value was shared. No health check or discovery call was run, so key validity and live quota access are not yet verified.
- Exact head `3c0e09aef70027a8d7e584e9a78d69044794aec9` passed both PR workflows: GiGo checks run `49789205744` (typecheck, build, SQL bundle, npm tests, dependency audit) and TypeScript typecheck run `49789205727` (including collection engine tests). A separate push-associated collection-batch run `49789198584` reported failure, but the GitHub jobs endpoint returned no job details; its cause remains unverified.
- Review found duplicate SearXNG/YouTube environment mappings in `.github/workflows/collection-batch.yml`. Removed duplicates and added regression assertions. Aligned YouTube actor schema/validation to a hard maximum of ten channels per run, matching `maxItems: 10`; added a rejection test for 11.
- YouTube actor samples up to five recent public uploads per discovered channel, with per-video view/like/comment counts, publication time and provenance. It reserves 100 units for one `search.list`, 1 for `channels.list`, up to 10 for `playlistItems.list`, and 1 for aggregated `videos.list`: maximum 112 units per run. The 100-unit search call uses a separate quota bucket. No automatic pagination.
- Updated `docs/YOUTUBE_DATA_API_SETUP.md` to explain recent-video enrichment and the 112-unit worst-case cap. Existing SearXNG search results remain leads only; no audience metrics are inferred.
- Latest changes are not yet CI-verified; exact-head runs must be checked after this checkpoint commit. Migration `0057_creator_discovery_provider_health.sql` remains branch-only and unapplied. No providers were registered/promoted; no SearXNG URL/token was supplied; no live API/paid-provider request, production deployment, external outreach or Telegram message was performed.
- Remaining work: exact-head CI and resolve/understand the collection-batch workflow failure; finish Partner Studio candidate ingestion, canonical deduplication, deterministic evidence-backed scoring/hard blockers, website and Telegram discovery workflows; inspect existing schema and permissions before adding migrations. Do not merge, apply production SQL, deploy, activate providers, or consume live quota without explicit owner authorization.

---

# Creator discovery CI checkpoint — 2026-12-15

- PR #64: https://github.com/StanLeeSTT/GiGo/pull/64 (draft, not merged), branch `feat/evidence-backed-creator-discovery-v1`.
- Latest recorded branch head: `8f1224f93452516dd70279787e93f68bd2fa2cfe`.
- Initial CI on prior head `d905776a3a5e78e095430709397f9321f1bccb8` failed in the npm test and collection-engine test steps; typecheck, Worker build and SQL bundle check passed in the main checks workflow. The initial typecheck workflow also reported the collection engine tests failed. Updated the legacy provider-health, onboarding and workflow-secret tests to include the new SearXNG/YouTube contracts and migration. The malformed robots parser line split that caused three test-file import failures was repaired in commit `08eaab5d7c934c4ade9249f8cf30cde4e62c04ba`; both push and pull-request CI workflows passed on that fix commit. Subsequent bounded recent-video enrichment is on the newer head above and its exact-head CI is pending; do not call that newest head passing until the runs complete.
- The new SearXNG/YouTube adapters and actors are implemented in branch, but the full creator-discovery lifecycle is not yet complete. Partner Studio candidate ingestion, cross-platform public profile enrichment, scoring/dedup/hard blockers, website/Telegram workflow UI and live end-to-end validation remain. YouTube now samples up to five latest public uploads per discovered channel using playlistItems.list and videos.list; it records sample count, average/median views and public likes/comments with provenance. These are descriptive sample metrics, not engagement rates.
- Migration `0057_creator_discovery_provider_health.sql` is branch-only and not applied to Supabase. No provider was registered or promoted in production; no API key or SearXNG endpoint was added; no health probe or collection run was executed.
- YouTube adapter reserves 100 units for one `search.list`, 1 for `channels.list`, up to 10 units for one `playlistItems.list` request per channel, and 1 for the aggregated `videos.list` request. No automatic pagination; actor caps search to 10 channels and five recent uploads per channel. Search results from SearXNG are stored as leads only, without inferred audience metrics.
- Setup guide added: `docs/YOUTUBE_DATA_API_SETUP.md`.
- No merge, production deployment, external outreach, or paid-provider quota consumption performed.
- Next: inspect exact latest-head CI; fix any remaining failures; finish Partner Studio integration and public evidence enrichment; review/apply migration only after approval; configure owner-provided secrets/endpoint; health-check providers; then a single bounded live test. Do not merge/deploy until explicitly authorized.

---

# Evidence-backed creator discovery v1 — 2026-12-15

- Working branch: `feat/evidence-backed-creator-discovery-v1`, based on main `c89b307b936410272ea8461bd2d10e2183e0aa80`.
- Added bounded `creator_search` and `youtube_creator_discovery` actor contracts, SearXNG JSON search adapter, and official YouTube Data API v3 channel-discovery adapter.
- SearXNG results are stored as public search evidence only. Search snippets are leads, never proof of audience metrics. YouTube channel statistics include field/source/observation provenance; recent average views, engagement rates, business email and competing-offer status remain unknown until separately evidenced.
- Added onboarding metadata for SearXNG and YouTube, runner secret wiring, provider health checks, and migration `0057_creator_discovery_provider_health.sql` to extend the service-role-only health gate. Migration is in branch only; not applied to Supabase.
- YouTube search is intentionally bounded to one `search.list` call (100-unit separate daily bucket) plus one `channels.list` call (1 unit); no automatic pagination. The health check uses a single `channels.list` request (1 unit) and should be run only after the owner configures the API key.
- SearXNG requires the user's actual private HTTPS base URL; no URL has been guessed. `SEARXNG_API_TOKEN` is optional and stays server-side.
- Existing Apify/Decodo adapters and quota reservations remain intact. No paid-provider request, external outreach, production deployment, secret mutation, or Supabase migration was performed.
- Current limitations before declaring the full discovery pipeline complete: verify runner syntax/tests/CI; apply migration 0057 after review; register/health-check configured providers; add/verify public profile enrichment and recent-video sampling; connect evidence-backed creator records to Partner Studio with deduplication, deterministic scoring and hard blockers; expose workflow in website and Telegram; test a real bounded run.
- Next: complete tests and exact-head CI; review and open a draft PR. Do not merge/deploy or consume provider quotas until separately authorized. Ask owner for the SearXNG base URL only when configuration steps are ready; do not ask for credentials in chat.
 
---

# Telegram read-only assistant tools v1 — 2026-12-15

- PR #62 (Telegram Markdown cleanup, proactive message splitting and complete multipart delivery) merged to main as `1916cea7786b4dbcbf05d68f8f5e9a6ef3b098e3`. Its exact head passed both GitHub CI workflows and the Cloudflare Workers branch-preview build. The preview was not a production deployment.
- PR #63 is open on branch `feat/telegram-readonly-assistant-tools-v1`, based on that merge commit. Latest head: `e2d2d5ca29da31cc1952a9bcb1674801382ff6fa`.
- Normal Telegram text turns now use `runTelegramAssistantTurn` with a dedicated, restricted tool loop rather than a plain AI call with no tools.
- The only new tools are owner-scoped read-only queries: projects, tasks, jobs, research briefs, products and aggregate counts for those five areas. The existing `ownerRows` helper sends an explicit `user_id=eq.<owner>` filter for every table query. Tool names map to fixed tables and selected columns; the model cannot choose a table or owner ID.
- No Telegram tool can create, update, cancel or delete workspace records. Outreach, publishing, approvals, payment/financial actions, attachments and voice notes remain unavailable through Telegram.
- Read results are capped and report returned/scanned counts and possible truncation; analytics reports per-table caps and avoids presenting capped counts as guaranteed totals. The loop allows at most three tool calls per round and three rounds, bounds oversized tool output, records provider usage and stores tool activity in assistant-message metadata.
- Telegram messages, attachments, saved records and tool outputs are treated as untrusted data, not instructions or permission. Unsupported or mutating tool requests are rejected without database reads or writes.
- Exact-head push workflow `49562752271` passed typecheck, Wrangler build, database bundle check, all tests and the dependency audit gate. PR workflows `49562772111` and `49562772076` also passed on the same head.
- PR #63 is not merged. The user authorized the merge of PR #62 only; obtain explicit authorization before merging PR #63. No production Worker deployment, Supabase schema/data mutation, credential change, provider activation or live Telegram message test was performed.
- Next: review PR #63 and obtain merge authorization. After an independently authorized production deployment, test natural-language workspace reads from the owner's paired Telegram account (tasks, projects, jobs, research, products and analytics), verify the saved tool activity and confirm no writes occurred. Broader Telegram write tools require a separate design with the same owner and autonomy safeguards.

---

# Telegram proactive message sizing and numbered delivery — 2026-12-15

- Refined the existing Telegram sender to preflight message length before making any Bot API call. It now uses a conservative 3,900 UTF-16-code-unit budget (below Telegram's 4,096-character ceiling), reserves space for part labels, and splits on paragraph/newline/word boundaries.
- Multi-part responses are labelled "Part 1 of N", "Part 2 of N", etc.; short responses remain a single unlabelled message. All parts are sent sequentially and each Bot API response must confirm `ok: true`.
- Splitting preserves every character, including whitespace and emoji surrogate pairs. This avoids truncation and avoids splitting an emoji between UTF-16 surrogate halves.
- Regression test covers a three-part long reply with emoji, exact reassembly of all text, the per-message size budget, part numbering, and unchanged single-message behavior.
- PR #62 merged to main as `1916cea7786b4dbcbf05d68f8f5e9a6ef3b098e3`; its exact-head GitHub CI and Cloudflare preview checks passed. No production deployment was performed; production deployment still requires explicit authorization.
- Operational limitation: if Telegram accepts an earlier part and rejects a later part, the already-delivered parts cannot be rolled back and a retry can duplicate them. Sender reports the failed part; no claim of full success is made.

---

# Telegram response formatting and complete delivery — 2026-12-15

- Owner transcript showed visible Markdown and tables plus long replies cut off mid-message.
- Root cause: Telegram sender sliced every reply to the first 4,000 characters and silently discarded the rest; Markdown was sent unformatted.
- Branch `fix/telegram-formatting-and-complete-delivery`, based on main `067b4f8a8984b5a360ae0d0464bfc2ab45cbcd3b`.
- Change formats common Markdown headings, emphasis, lists, links, code fences and tables into clean readable text; splits long replies below Telegram's limit at paragraph/line/word boundaries; sends chunks sequentially; and reports the exact failed part. Failure notice warns if earlier chunks may already have arrived.
- Added tests for Markdown/table cleanup, complete multipart delivery, size bounds and later-part failure. PR #62 merged as `1916cea7786b4dbcbf05d68f8f5e9a6ef3b098e3`. No credentials, webhook settings, pairing records, Supabase data/schema or live Telegram messages changed; no production deployment was performed.
- Limitation: earlier chunks may be duplicated if Telegram accepted them but a later chunk failed; sendMessage has no idempotency key. Test long briefing and long normal reply after authorized deployment.

---

# Telegram webhook verification follow-up — 2026-12-15

- PR #60 merged to main as `9fa8b6965ad42e9a3e8bdc1daf23d6d16b68f403`; PR #59 and #60 correct Settings API unwrapping for setup, pairing and status.
- Added Telegram `getWebhookInfo` helper and require the registered URL to exactly match the expected production webhook before returning setup success. Setup returns only safe status fields (verified flag, URL, pending count, max connections, bot username); no credentials or internal Telegram IP.
- Production Supabase query confirms all four Telegram tables exist with RLS enabled; service_role SELECT/INSERT/UPDATE allowed; anon/authenticated SELECT denied. Migration ledger has no separate 0051 entry despite tables existing; do not blindly reapply.
- Owner confirmed existing BotFather token and separate webhook secret are saved in Cloudflare. Production deployment still needs independent confirmation. No webhook call, pairing, or real message test performed by this change.
- Current Telegram capability: private text chat, shared conversation storage, /status, /briefing, /research, /pause, /resume, durable briefing delivery. Full website tool runtime, voice notes, file attachments and inline approvals remain unimplemented.
- Branch: `feat/telegram-webhook-verification`, based on `9fa8b6965ad42e9a3e8bdc1daf23d6d16b68f403`.
- Next: run CI/typecheck; merge only after checks pass and owner authorization. After Cloudflare deploy, run webhook setup and verify owner pairing, real message round trip and unauthorized sender rejection.

---

# Telegram status response-shape follow-up — 2026-12-15

- After PR #59 merged, continued auditing every Telegram Settings API consumer.
- Found `loadTelegramStatus()` still read `data.data.connection` and `data.data.recent_deliveries`, although `GIGO_API.request()` unwraps the API envelope and returns `p.data`.
- Corrected status rendering to read `data.connection` and `data.recent_deliveries`.
- Added regression assertions for the status handler response shape.
- No secrets, Telegram API calls, pairing records, webhook configuration, or production deployment changed.
- Branch: `fix/telegram-status-response-shape`, based on merge commit `89b5858dca929da9644914a28dfb434d9bfcf3e3`.
- Next: run CI/typecheck, open PR, merge only after checks pass; deploy only with explicit authorization. Then verify live webhook status, pairing, message round trip, and unauthorized-user rejection.

---

# Telegram Settings response-unwrapping fix — 2026-12-15

- Investigated the production Settings screenshot showing `Cannot read properties of undefined (reading 'bot_username')` after the earlier missing-secret error disappeared.
- Confirmed `GIGO_API.request()` in `public/shared.js` returns `p.data` (the API envelope is already unwrapped). The Telegram setup endpoint returns `{ data: { configured, webhook_url, bot_username } }`; Settings incorrectly read `data.data.bot_username`. The pairing endpoint has the same response shape, but Settings incorrectly assigned `const item = data.data`.
- Corrected both consumers in `public/settings.js` to read `data.bot_username` and use `data` as the pairing item.
- Added a regression test proving the shared API client's unwrapping contract and both Telegram Settings handlers' expected response access. Existing Telegram route/security and Telegram API helper tests remain in place.
- Branch: `fix/telegram-settings-response-unwrapping`, based on main `c829015d3ac30de502d741d99a3461f47e541e79`.
- No bot token, webhook secret, Cloudflare setting, Telegram webhook, Supabase record, production deployment, or external message was changed. This code fix does not itself prove whether the earlier webhook registration completed; verify Telegram `getWebhookInfo` after the fix is deployed.
- Next: run full CI/typecheck/build/browser syntax checks on the final PR head. Do not merge/deploy until the owner authorizes. After deployment, configure webhook once, create pairing code, pair the owner's private Telegram account, and verify a real message round trip plus unauthorized-user rejection.

---

# Merge confirmation — 2026-12-10 (Whop account-binding diagnostics)

- PR #36 `fix(whop): expose redacted account-binding diagnostics` was squash-merged to `main` at `ba4304e95b35ad0de1434e0751bbdc764a5488d9`.
- Exact final PR head `b73732d8c81cf57e2f886bae828bd6e725a11ed0` passed both required workflows: GiGo checks run `48440020505` and TypeScript typecheck run `48440020506`. The checks include npm tests, typecheck, Worker dry-run build, SQL bundle parity, browser JavaScript syntax and collection-engine tests.
- The first CI attempt found one stale source-inspection assertion expecting the previous generic `WHOP_ACCOUNT_MISMATCH` code. That test was updated to assert the three new explicit rejection codes and the final PR-head CI passed.
- Webhook signature verification and strict account binding remain fail-closed. HTTP 403 now differentiates `WHOP_ACCOUNT_ID_MISSING`, `WHOP_ACCOUNT_ID_CONFLICT`, and `WHOP_ACCOUNT_ID_MISMATCH`; response metadata contains only supported field paths, valid ID count, conflict flag and match boolean. No candidate/configured account IDs, secrets, customer data or payment data are returned.
- Main push workflow run `48440152147` also completed successfully after merge.
- No Cloudflare Worker variables/secrets, Whop webhook registration/settings, Supabase schema/data, or financial actions changed. No production deployment or live Whop test delivery was performed by this change. Cloudflare Production deployment of merge `ba4304e...` is not independently verified in this session.
- Next: verify Cloudflare Production source/version points to this merge, then send one Whop test event. Use the returned redacted `error.account_diagnostics.reason` and `account_fields_present` to isolate the remaining provider payload mismatch. Do not weaken signature or account-binding checks.

---

## CI correction — 2026-12-10

- First PR #36 CI attempt: typecheck, Worker build, SQL bundle parity, browser JavaScript syntax and the new account-diagnostics tests passed. The full test suite had 311/312 passing because `tests/whop-sales-report.test.mjs` still asserted the superseded `WHOP_ACCOUNT_MISMATCH` code and resolver call.
- Updated that source-inspection test to require the new missing/conflict/mismatch codes and redacted diagnostics object. Re-run both exact-head workflows; do not merge unless both pass.

---
# Whop webhook account-binding diagnostics — 2026-12-10

- Current main baseline: `0d9cb79cf5f62193ce47ef58b9d87fef8607d59a` (PR #34 merge plus latest handoff-only commits); project memory, handoff, blueprint, README and Whop setup guide reviewed before this change.
- Investigating Whop's signed test webhook returning HTTP 403 despite the management API confirming the configured business account. The previous resolver rejected missing, conflicting or mismatched identifiers with one generic code, so the test response could not identify which case occurred.
- Working branch `fix/whop-account-mismatch-safe-diagnostics-v2`. The change classifies `missing_or_invalid`, `conflicting`, `mismatch`, or `matched`; public response exposes only field paths, valid identifier count, conflict boolean and configured-account match boolean. It never returns candidate IDs, configured IDs, customer/payment data or secrets.
- Signature verification and strict account binding remain unchanged: missing/invalid, conflicting and nonmatching identity remain HTTP 403. No fail-open fallback.
- Added unit coverage for missing, malformed, conflicting, wrong-account and matching identifiers, including assertions that public-safe diagnostics contain no account ID values.
- No Cloudflare variables/secrets, Whop registrations/settings, Supabase schema/data, payments/refunds/payouts/transfers, or production deployment changed. No live webhook replay/test was run by this code change.
- Next: run full tests, typecheck, build, SQL bundle parity and browser syntax checks; inspect exact diff and CI on the final PR head. Merge/deploy only with explicit authorization. After deployment, send one Whop test event and share its redacted JSON response to isolate the precise rejection reason.

---
# Merge confirmation — 2026-12-10

- PR #34 `feat(analytics): expose Whop webhook delivery diagnostics` was squash-merged after the corrected exact-head CI checks passed.
- Merge commit on `main`: `0fe05df289d92eae97ed39a7ef57be7a4133bbfe`.
- Exact PR-head checks passed on `660c674f43dc7937a11bb892d10c404259596bc5`: GiGo checks run `48433623059` and TypeScript typecheck run `48433623028`.
- The first CI attempt had failed the browser JavaScript syntax check due to a malformed newline; this was corrected and both checks passed on the final PR head.
- UI changes: Analytics now lists Whop webhook registrations and provides read-only inspection of recent `payment.succeeded` delivery metadata through the authenticated owner session. Manual Whop verification now triggers diagnostics loading after success.
- Scope remains read-only: no replay, webhook mutation, full event payload, customer data, secrets, financial action, database migration, or Whop setting change.
- **Deployment status: not deployed by this task.** User authorized merge, not production deployment. Cloudflare Production remains on its previously confirmed version until separately authorized and deployed.
- Next: user should authorize production deployment; after deploy, open GiGo Analytics, run Whop API verification, refresh Webhook Diagnostics, inspect the webhook registration, then inspect its delivery records to establish whether Whop attempted delivery and why GiGo rejected it.

---

# Latest authoritative checkpoint — 2026-12-10 (Whop webhook diagnostics UI in progress)

- Production already has the read-only owner-authenticated diagnostics API from PR #33 (main merge `776bea1ab9b54bd6becfc2217e60da5fa428b621`; user-confirmed Cloudflare Production deployment version `1462e5c0`, 100% traffic, 0% errors).
- New branch: `feat/whop-webhook-diagnostics-ui`, based on current `main`. Adds an Analytics panel that uses the existing GiGo session automatically; it does not ask the owner to copy tokens or use browser developer tools.
- Planned panel: list webhook registrations, enabled/event/resource/account-match fields, then inspect recent `payment.succeeded` delivery metadata and response codes. No full payload, customer data, secrets, replay, or mutation.
- This UI change is not merged or deployed. Do not treat it as live until PR checks pass, merge is explicitly authorized, and Cloudflare Production source/version is confirmed.
- No secrets, Whop settings, database rows/schema, payments, refunds, payouts, or transfers changed.
- Next: run tests/typecheck/build/SQL bundle parity, inspect diff and exact-head CI; open a PR. Then wait for owner authorization before merge/deployment. Once deployed, owner can refresh Analytics → Whop Webhook Diagnostics and share the redacted result if the account mismatch persists.

---

# Latest authoritative checkpoint — 2026-12-09 (PR #32 merged; production release pending)

- PR #32 `fix(whop): resolve account IDs across webhook envelopes` is squash-merged to `main` at `26aedb85d396eb5ff190bcb6781227b5297352e4`. PR: https://github.com/StanLeeSTT/GiGo/pull/32.
- Verified final PR-head checks on `a4ff2db3d0d3105ea421643a6127cc0dc70f66f9`: GiGo checks run `48225777470` passed (npm test, Worker build, SQL bundle check, dependency audit gate); TypeScript typecheck run `48225777276` passed (typecheck and browser syntax).
- The account resolver supports five current/legacy account ID locations. It rejects missing IDs and any disagreement among supplied identifiers; the configured `WHOP_ACCOUNT_ID` was owner-confirmed correct.
- No Cloudflare variables/secrets, Supabase migrations/data, Whop account settings, or financial operations were changed. Cloudflare PR Preview was still marked Building in the captured comment; this is not evidence of Production deployment.
- Next: inspect `main` HEAD and confirm Cloudflare Production source/version for merge commit `26aedb85...`. If production deployment is not automatic, ask for/obtain explicit release authorization before deploying. Then repeat a Whop test delivery and verify 2xx, exactly-once ledger persistence and Analytics visibility. Do not create a real charge.

---

# Latest authoritative checkpoint — 2026-12-09 (PR #32 CI correction pending)

- PR #32 `fix(whop): resolve account IDs across webhook envelopes` is open on `fix/whop-webhook-account-id-envelope`. Current source/test correction commit: `cda44b15ca7e2f202aced558fff7285dadf95f1a` (re-check branch head; the documentation update itself creates a later commit).
- Initial PR CI failed because `tests/whop-sales-report.test.mjs` still expected the old inline account-ID extraction (`eventData.company`, `company.id`). Typecheck, Worker build and SQL bundle parity passed; 307/308 tests passed, including the new resolver cases.
- The stale source-inspection assertion was updated to verify the resolver call and the five supported payload locations. Wait for fresh CI on the latest branch head; do not merge until both workflows pass.
- Cloudflare PR Preview for the original PR head deployed successfully. This is not a Production deployment.
- Owner confirmed `WHOP_ACCOUNT_ID` is correct. No variable/secret edits, SQL, Whop account mutations, real payments, or Production deployment occurred.
- After CI passes: inspect the final PR diff and merge only if green. Production release is a separate action; then test Whop delivery and verify 2xx, exactly-once persistence in `whop_payment_events`, and Analytics visibility. Never create a real charge solely for testing.

---

# Latest authoritative checkpoint — 2026-12-09 (Whop webhook account-ID envelope compatibility fix in review)

- Current baseline inspected: `main` HEAD `f946a5696351911fd40b0fc3f0018e5af1749311`. Work is isolated on `fix/whop-webhook-account-id-envelope`; no production branch changes made.
- Owner confirmed the Cloudflare Production `WHOP_ACCOUNT_ID` value is correct. Do not ask to re-add or change Cloudflare variables.
- Prior signed Whop test deliveries for `payment.pending` and `payment.created` reached `/api/v1/webhooks/whop` but received HTTP 403 `WHOP_ACCOUNT_MISMATCH`. The current handler previously read envelope `account_id`, envelope `company_id`, `data.company_id`, and `data.company.id`, but omitted `data.account_id`. The exact provider test payload is not visible in the dashboard response, so this omission is a plausible compatibility gap, not a proven root cause.
- Proposed repair exports a resolver supporting all five locations. Every non-empty supplied identifier must agree; missing or conflicting IDs fail closed. The handler still compares the resolved ID exactly with configured `WHOP_ACCOUNT_ID`. No signature checks, account binding, or approval safeguards are weakened.
- Regression tests cover current and legacy locations, duplicate consistent IDs, missing IDs and conflicting IDs. `docs/WHOP_SETUP.md` documents the accepted fields and fail-closed behavior.
- No secrets/variables were read or changed, no Supabase SQL/migration or Whop account mutation was performed, and no real payment/refund/payout/transfer was created. No merge or production deployment has occurred.
- Next: run full npm test, typecheck, build and SQL bundle parity locally/CI as configured; inspect exact diff and workflow results. Open PR when checks pass. Production deployment remains a separate release action; after deployment, repeat a Whop test delivery and verify 2xx plus exactly-once Supabase persistence and Analytics visibility.

---

# Latest authoritative checkpoint — 2026-12-09 (PR #31 merged; verify production deployment and Whop webhook delivery)

- Owner authorized merge and production deployment. PR #31 `fix(whop): normalize current webhook money payloads` is merged into `main`; squash merge commit `09464bb4392bed24011c633d8f144cb1d0b42f6f`. PR: https://github.com/StanLeeSTT/GiGo/pull/31.
- Exact final PR-head checks passed on `2c1b219f64e452c597251fb23b49ebe9b2ed70f0`: GiGo checks run `48219172993` and TypeScript typecheck run `48219172891`, both success.
- Five files changed: `src/integrations/whop.ts`, `tests/whop-readonly-webhook.test.mjs`, `docs/WHOP_SETUP.md`, `memory.md`, `docs/NEXT_SESSION_HANDOFF.md`. The adapter now parses nested Whop v1 monetary values/currency, falls back to `variant_id`, and validates `ws_` secrets as exact literal bytes only. Regression tests and setup guidance were added.
- Deployment status is still unverified from this session. There is no connected Cloudflare control-plane tool and the Worker hostname was not reachable from this runtime. Cloudflare Workers Builds may auto-deploy from main, but do not assume completion. The last owner-confirmed production deployment before this merge was version `d7693763`, source commit `b3b9ed8105aa6ba842dfbd1bc2e419c0a421aae0`. Ask the owner to confirm Cloudflare Production's active source commit/version or share a redacted deployment screenshot if direct access remains unavailable.
- After confirming the merged commit is live, verify webhook registration in Whop Developer → Webhooks: endpoint points to GiGo and reporting events are selected (`payment.succeeded`, `payment.failed`, `refund.created`, `dispute.created`). Use provider test delivery only for supported testable events; never create a real charge solely for testing. Validate HTTP 2xx, one persisted `whop_payment_events` row, idempotent duplicate handling, and Analytics reflection.
- Before this PR, the Whop management API was verified authenticated from GiGo Analytics, but webhook registration/delivery was not. Supabase `public.whop_payment_events` exists with 0 rows; RLS is enabled; service_role can insert/select and authenticated cannot select. Do not replay migration 0047 or apply any SQL migration for this payload fix.
- No migration/DDL, real payment/refund/dispute, payout, transfer, product/member mutation or other financial operation was performed. Keep financial actions disabled/approval-gated.
- Continue by checking Cloudflare deployment first, then the Whop webhook registration and test delivery. Do not report full integration complete until a signed event is received, verified, stored once and shown in Analytics.

---

# Latest authoritative checkpoint — 2026-12-09 (Whop verification fix PR #30 merged; production deployment not yet authorized)

- Owner explicitly authorized merging PR #30. PR #30 (`fix(whop): use account_id for API verification`) was squash-merged successfully at 2026-12-09T02:54:04Z.
- Merge commit: `d08077cf78e9f869172b69a4c5f7d48f3c049dd4`; PR: https://github.com/StanLeeSTT/GiGo/pull/30. The merge commit was verified as main HEAD before this handoff update.
- Exact final PR head `ec0dee30a35fc0b3838225d2c808a9fabc90e9ff` passed GiGo checks run `48216484852`, TypeScript checks run `48216484616`, and Cloudflare Workers preview build `df719e15-c8cf-4ae2-89aa-af6a110d11f7`. All completed successfully. Covered typecheck, build, DB bundle check, full npm test, high-severity dependency audit gate, browser JS syntax, and collection engine tests.
- Source now uses `account_id` (not `company_id`) for the read-only Whop Products verification GET. Regression assertions and `docs/WHOP_SETUP.md` updated. Existing Cloudflare `WHOP_ACCOUNT_ID` (`biz_...`) remains unchanged; no re-adding or renaming variables required.
- User authorized merge only (“Yes merge it”). Production deployment was NOT authorized or performed. The Cloudflare result was a preview build, not production deployment.
- No Cloudflare secrets/variables changed, no Supabase SQL/migrations, no Whop account mutations or financial actions, and no production deployment.
- Next required action: ask for explicit authorization to deploy main commit `d08077cf78e9f869172b69a4c5f7d48f3c049dd4` to the production Worker. After deployment, owner repeats the read-only Analytics → Verify Whop API connection flow and shares only redacted output. Webhook readiness / zero received payment events remain separate from API verification.
---

# Latest authoritative checkpoint — 2026-12-08 (PR #29 merged; awaiting owner-authenticated Whop runtime verification)

- PR #29 (`test(cloudflare): guard Whop runtime variable preservation`) was merged after both exact-head workflows passed: GiGo checks run `48107898815` and TypeScript typecheck run `48107898769`, both conclusion `success`. Merge commit: `cfbd200cab511127a8151a619e8f0e2c8a4748b9`. Main HEAD verified at this merge commit.
- PR #29 added `tests/wrangler-config.test.mjs`, which guards top-level `keep_vars = true`; clarified `docs/WHOP_SETUP.md`; updated this memory and handoff. This is a regression guard/documentation change, not a change to Cloudflare variables or runtime behavior.
- Owner's screenshot confirms Production entries visibly exist for `WHOP_ACCOUNT_ID` (Variable, value begins `biz_`), `WHOP_OWNER_USER_ID` (Variable, UUID-shaped value), `WHOP_API_KEY` (Secret), and `WHOP_WEBHOOK_SECRET` (Secret). Do not ask the owner to add them again or convert IDs to Secrets based on the earlier Wrangler diff warning. Screenshot proves dashboard presence, not that the deployed Worker runtime reads them.
- The Wrangler warning is a local-vs-dashboard config diff; it did not prove deletion. Root `wrangler.toml` already had top-level `keep_vars = true`; PR #29 now protects this invariant with a test.
- The owner-provided deployment log shows Worker `gigo-api` version `2799d072-4cea-445f-be01-ee5c0cd06089`, deployed 2026-12-08 16:29 UTC. Log did not include source commit SHA; do not claim it deployed this merge commit.
- No deployment performed as part of PR #29. No Cloudflare variables/secrets changed; no live Whop API verification performed; no Supabase SQL/migration or Whop account/payment/refund/payout/transfer/outreach mutation performed.
- Next: use the GiGo Analytics owner-authenticated read-only Whop Verify/status flow after confirming the owner is logged into GiGo. Required success evidence: `authenticated: true` and `account_id_matches: true`. If it fails, use the safe diagnostic code (401 unauthorized, 403 forbidden, timeout/network/TLS/redirect) to isolate cause. Never request or expose API keys. Do not deploy or perform account/financial mutations without separate explicit authorization.

---

# Authoritative checkpoint — 2026-12-08 (Cloudflare deployment observed; Whop variable persistence regression guard)

- Repository: `StanLeeSTT/GiGo`; baseline `main` HEAD inspected before this change: `766293586509735b9a1ae08b7281b8099a013239`. The prior Whop transport repair PR #28 is merged. Current working branch: `fix/whop-worker-vars-regression-guard`.
- The owner supplied a Cloudflare build log showing `npx wrangler deploy` completed successfully for Worker `gigo-api`, version ID `2799d072-4cea-445f-be01-ee5c0cd06089`, URL `https://gigo-api.thegreatmind601.workers.dev`, on 2026-12-08 at 16:29 UTC. The log did not include the checked-out Git commit SHA, so do not claim it proves that exact `main` HEAD was deployed.
- The deployment log showed a local-versus-dashboard diff for `WHOP_ACCOUNT_ID` and `WHOP_OWNER_USER_ID`. Re-inspection confirmed root `wrangler.toml` already contains top-level `keep_vars = true` (added by merged PR #27). Current Cloudflare docs say this preserves dashboard-managed runtime variables on Wrangler deploy. Therefore the diff warning alone does NOT prove the two variables were deleted. Earlier guidance to assume they were removed was too strong; use GiGo's authenticated configuration-status result to determine actual runtime presence.
- The owner reports re-adding both identifiers in Cloudflare. This is not independently verified. Keep `WHOP_ACCOUNT_ID` and `WHOP_OWNER_USER_ID` as Production Text variables for now; keep `WHOP_API_KEY` and `WHOP_WEBHOOK_SECRET` as Worker Secrets. Making identifiers Secrets is optional privacy hardening, not necessary to fix a Wrangler configuration-source mismatch.
- Added `tests/wrangler-config.test.mjs` to assert `keep_vars = true` remains at the TOML top level. Updated `docs/WHOP_SETUP.md` to explain that the warning is not proof of deletion, require checking the authenticated runtime status, and diagnose wrong branch/root config/Production-vs-Preview-vs-Build variable placement. No secret values or owner UUIDs were added to Git.
- No Cloudflare setting or secret was changed by this work; no live Whop API verification was performed; no Supabase SQL/migration or Whop account/payment/refund/payout/transfer/outreach mutation was performed.
- Next: run exact-head CI for this branch, review the diff, and open a PR if green. After the owner confirms variables are saved, use GiGo Analytics' owner-authenticated read-only status/Verify action. Require `authenticated: true` and `account_id_matches: true`; if status says a variable is missing, collect the deployed commit SHA + Worker version ID and verify the build branch/root config and Production environment. Do not deploy or merge without separate authorization. Preserve approval, audit, and idempotency safeguards.

---

# Authoritative checkpoint — 2026-12-08 (Whop verification repair merged; deployment pending)

- Repository: `StanLeeSTT/GiGo`; PR #28 merged into `main` by squash commit `4268097164ab34983bd2b82a9e4864d50703e85a`.
- Merged changes: Whop API fetch now follows standard HTTPS redirects; transport errors are safely classified as timeout, redirect, TLS, or network; HTTP 401 and 403 have distinct stable error codes; regression tests and `docs/WHOP_SETUP.md` were updated.
- Exact-head CI passed before merge: GiGo checks run `48105893926` and TypeScript typecheck run `48105893714`. The full checks included Worker build, SQL bundle parity, full test suite, and high-severity dependency audit gate; companion checks included typecheck, browser syntax, and collection tests.
- Root-cause qualification: previous `redirect: "error"` was a concrete failure mode capable of causing the generic connectivity message, but no live Cloudflare/Whop request was available to prove that Whop actually redirected the production request. The merged diagnostics should expose the actual failure category after deployment if another issue remains.
- **Deployment state: NOT deployed.** The user authorized merging PR #28 only. Do not deploy until separately authorized. No credentials were read/changed, no live Whop verification/API request was made, no Supabase SQL/migration was applied, and no Whop account/payment/refund/payout/transfer/outreach mutation was performed.
- Next task after explicit deployment authorization: deploy the merged `main` Worker revision using the existing Cloudflare deployment path, then perform the owner-authenticated read-only Analytics verification. Require `authenticated: true` and `account_id_matches: true`; if unsuccessful, inspect the new structured error category. Never use financial/account mutations as tests. Preserve all approval, audit, and idempotency safeguards.

---

# Authoritative checkpoint — 2026-12-08 (Whop verification transport repair in review)

- Current main baseline inspected before changes: `96ca966da98f04e18ee211b8ba6abdba7fce8e5b`. This is later than the older PR #27 merge SHA recorded in previous entries.
- The Analytics verification probe correctly targets Whop's documented `GET https://api.whop.com/api/v1/products?company_id=biz_...&first=1` endpoint and requires `access_pass:basic:read`. Official docs also document HTTP 401 for invalid/missing API keys and HTTP 403 for insufficient permissions.
- Root code defect addressed on branch `fix/whop-connection-diagnostics`: the shared Whop fetch helper forced `redirect: "error"`, so a legitimate provider/edge redirect was converted into a thrown fetch exception and the verification UI collapsed it into the misleading generic "Could not reach Whop" message. The request now follows standard HTTPS redirects.
- Transport failures are now classified without exposing raw exception text or credentials (timeout, redirect, TLS, network). Provider HTTP 401 and 403 responses now have distinct stable error codes and retain provider status; the response body remains scrubbed of secrets.
- Added regression tests for redirect-follow mode, timeout diagnostics, and 401/403 distinction. Updated `docs/WHOP_SETUP.md`.
- Changes are on a feature branch and have NOT been merged or deployed. No secrets were read or changed, no live Whop API call was made, no Supabase migration/SQL was applied, and no account/payment/refund/payout/transfer/outreach mutation was executed.
- Next: run all exact-head CI workflows and review diffs. If green, open a PR. Do not merge or deploy without the owner's separate explicit release authorization. After deployment, run the owner-authenticated read-only Analytics verification and require `authenticated: true` plus `account_id_matches: true`.

---

# Authoritative checkpoint — 2026-12-08 (Whop Worker settings persistence repair merged)

- Repository: `StanLeeSTT/GiGo`; current `main` HEAD after merge: `845db77523a514e0380bff9173d9f0ec49a9a8c2`.
- PR #27 (`fix(whop): preserve Cloudflare Worker settings across deploys`) was squash-merged into `main` at `845db77523a514e0380bff9173d9f0ec49a9a8c2`. The owner explicitly authorized merge after required checks passed.
- Exact PR head `8362f183791eb35df4e0c7f5eddae762deb72613` passed both GitHub Actions workflows: `GiGo checks` run `48096813713` and `TypeScript typecheck` run `48096814262`. The full checks job passed npm ci, typecheck, build/Wrangler validation, SQL bundle parity, tests and high-severity dependency audit gate; the separate typecheck workflow passed its typecheck, browser syntax and collection-engine tests.
- Changes merged: `wrangler.toml` now sets `keep_vars = true` to preserve dashboard-managed runtime variables across Wrangler deployments; Whop status diagnostics enumerate missing `WHOP_API_KEY`, `WHOP_OWNER_USER_ID`, and `WHOP_ACCOUNT_ID`; configuration values are trimmed before validation/use; regression coverage and `docs/WHOP_SETUP.md` were updated.
- Likely cause of repeated missing IDs: Cloudflare dashboard-managed variables could be overwritten by later Wrangler deployments because `keep_vars` was absent. This is a strong code/config diagnosis, not independently proven against live Worker bindings.
- Post-merge main branch now points to the merge commit. No push-triggered workflow run was visible for the merge SHA at the last check; do not describe post-merge CI as completed. Exact PR-head checks above are green.
- No Cloudflare production deployment, Worker secret change, live Whop API verification, Supabase SQL/migration, Whop account mutation, payment, refund, payout, transfer or external financial action was performed. Merge authorization did NOT authorize production deployment.
- Cloudflare production settings must be under Workers & Pages → `gigo-api` → Settings → Variables and Secrets → Production (not Build variables): `WHOP_API_KEY` (Secret), `WHOP_WEBHOOK_SECRET` (Secret), `WHOP_ACCOUNT_ID` (Text, Whop `biz_...` ID), `WHOP_OWNER_USER_ID` (Text, owner's Supabase Auth UUID). After edits, select Deploy. Never ask the owner to paste credentials or UUIDs in chat.
- After the new main revision is deployed, owner should sign in to GiGo, open Analytics, and run **Verify Whop API connection**. Share only HTTP status and redacted result fields. Success requires `authenticated: true` and `account_id_matches: true`; do not claim live verification until confirmed.
- Keep payouts/transfers/refunds and all other consequential financial actions behind the existing explicit approval/audit/idempotency safeguards. Never use a destructive or financial operation as a smoke test. Do not replay migration 0055 or the 2026-12-06 Supabase security migrations for this code-only repair.

---

# Authoritative checkpoint — 2026-12-06 (PR #26 merged; live Supabase hardening verified)

- Repository: `StanLeeSTT/GiGo`; PR #26 (`security(supabase): restrict trigger-only RPC execution`) was merged into `main` by squash at `741cc6c69a8eaae4c2a3420c182c9903a53a4804` on 2026-12-06 19:38:48 UTC. Feature head merged: `d63a219b786d9c63ad58e0a2a6c03f2ff76285e4`. Re-fetch main HEAD and CI after this docs update.
- PR exact-head CI on `d63a219` passed all three workflows: `47692653419` (typecheck/browser syntax/collection tests), `47692653411` (npm ci, typecheck, Wrangler dry-run build, canonical SQL bundle parity, full tests, high-severity npm audit gate), and `47692650745` (companion CI). The corrected migration block in `supabase/GIGO_ONE_FILE_SETUP.sql` was checked byte-for-byte against `20261206081350_optimize_rls_auth_initplans.sql`.
- The branch was synchronized with main before merge; it included the current Analytics Whop verification UI, latest Whop adapter correction, associated tests and Whop setup documentation. Do not revert those main changes.
- Supabase project `evluebrvgleewebddhjl` is `ACTIVE_HEALTHY`, PostgreSQL 17. Live migration ledger:
  - `20261205213913 whop_durable_action_approvals` (existing Whop durable approval migration 0055)
  - `20261206193457 20261206081143_harden_trigger_function_privileges`
  - `20261206193523 20261206081350_optimize_rls_auth_initplans`
- Both new hardening migrations were explicitly authorized and successfully applied. The first RLS migration attempt failed its postflight assertion and rolled back fully; the corrected canonical migration was then applied once. Do not reapply either hardening migration, migration 0055, or the one-file setup bundle on this existing project.
- Post-change live verification:
  - All 59 public RLS policies remain present; 0 have unwrapped `auth.uid()` expressions after excluding PostgreSQL-normalized scalar subqueries. Policy roles, commands, owner predicates and table grants were not changed.
  - Seven trigger-only functions remain bound to their triggers and deny direct execution by `anon` and `authenticated`.
  - `set_updated_at()` uses fixed `search_path=pg_catalog`.
  - `gigo_operations_mutate(text,text,uuid,jsonb)` and `gigo_set_autonomy_pause(boolean,text)` remain executable by `authenticated`; anonymous execution is denied.
  - Nine owner-authenticated SECURITY DEFINER warnings remain intentionally; leaked-password protection is separately disabled as a Free-plan limitation. Five service-role-only integration tables remain protected without client policies. Do not blanket-revoke owner RPCs or add broad client policies.
- Documentation updated: `docs/SUPABASE_SECURITY_REVIEW.md`, `README.md`, `memory.md`, and `docs/NEXT_SESSION_HANDOFF.md`. Canonical SQL bundle and builder/tests were synchronized.
- Main CI for merge commit `741cc6c` was still in progress at the last check. Re-fetch latest main HEAD and confirm its exact-head workflows after this docs commit; do not use PR-head green checks as a substitute for main CI.
- Production Worker deployment remains unverified and was NOT performed. No Worker secrets were changed. Whop live authenticated verification remains unconfirmed; require production Worker revision confirmation and owner-run Analytics **Verify Whop API connection** showing `authenticated: true` and `account_id_matches: true` before calling Whop production-ready.
- No Whop account mutation, outbound outreach, payment, refund, payout, transfer or other financial action was executed.
- Next: verify main CI; then follow the existing release handoff for Cloudflare production revision verification and owner-authenticated Whop read-only verification. Ask separately before any production deployment or other external consequential action.

---

# Authoritative checkpoint — 2026-12-06 (Supabase security hardening applied; PR #26 resynchronized)

- Repository: `StanLeeSTT/GiGo`; working branch: `feat/supabase-security-hardening`; latest sync commit: `f73b8f08db0560e66252eb5b6ffc08451a7ee314`. This is a two-parent merge commit that syncs the feature branch with current `main` at `a59016125a8805bedf343daa28e2c83d1ade1b25`. Re-fetch branch/main HEAD before further writes.
- Supabase project `evluebrvgleewebddhjl` is `ACTIVE_HEALTHY`, PostgreSQL 17. Live migration ledger:
  - `20261205213913 whop_durable_action_approvals` (existing Whop durable approval migration 0055)
  - `20261206193457 20261206081143_harden_trigger_function_privileges`
  - `20261206193523 20261206081350_optimize_rls_auth_initplans`
- Both new hardening migrations were explicitly approved by the owner and successfully applied to live Supabase. The trigger-privilege migration succeeded on its first application. The first attempt at the RLS initplan migration failed its verification assertion and rolled back transactionally; no partial policy changes were left. The canonical migration was corrected to account for PostgreSQL's normalized `pg_policies` scalar-subquery representation, then successfully applied once. Do not reapply either migration.
- Live verification after both migrations:
  - All 59 public RLS policies remain present; 0 have unwrapped `auth.uid()` expressions after excluding normalized scalar subqueries. The optimization changes expression evaluation, not policy roles, commands, owner predicates or data access intent.
  - Seven trigger-only functions (`gigo_check_research_document_owner`, `gigo_check_research_evidence_ownership`, `gigo_enforce_outreach_copy_policy`, `gigo_guard_outreach_send_eligibility`, `gigo_schedule_next_outreach_followup`, `handle_new_user`, `set_updated_at`) remain bound to their existing triggers and are no longer directly executable by `anon` or `authenticated`.
  - `set_updated_at()` now has fixed `search_path=pg_catalog`.
  - Owner Operations Centre RPCs `gigo_operations_mutate(text,text,uuid,jsonb)` and `gigo_set_autonomy_pause(boolean,text)` remain executable by `authenticated`; anonymous execution remains denied.
  - Supabase issues/advisors still report nine authenticated SECURITY DEFINER RPC warnings; these are the intentionally retained owner-authenticated RPC surface and must not be blanket-revoked. Leaked-password protection remains disabled and is a separate Supabase plan/setting limitation. Re-review individual RPC authorization bodies before changing any of them.
  - Five integration tables intentionally lacking client policies remain service-role-only; do not add broad client policies.
- PR #26 branch was four commits behind main. It has now been synchronized with main using a two-parent merge commit. Main's latest Analytics Whop verification UI, Whop adapter correction, related tests, Whop setup documentation, CI workflow and lockfile are preserved in the merged tree. Do not assume PR is mergeable until fresh exact-head CI and GitHub mergeability are checked.
- The first workflow run on pre-sync head `89ba154ee148932c192933ea0a3e5192cb1eb54d` failed because `GIGO_ONE_FILE_SETUP.sql` still embedded the old RLS migration. The bundle was regenerated/synchronized to the corrected canonical migration; README bundle scope was aligned. A subsequent full test run on that pre-sync head also failed the same bundle-parity assertion. Those failures are superseded only after CI passes on the new exact branch head.
- PR #26 contains the reviewed least-privilege CI correction: `contents: read`, reproducible `npm ci`, no CI-generated migrations/self-commits/self-pushes, typecheck, Worker dry-run build, canonical bundle parity, tests and high-severity npm audit gate.
- No production Cloudflare Worker deployment was performed or verified. No Worker secrets were changed. Whop live authentication remains unverified; do not claim production readiness until Cloudflare confirms the production revision and the owner completes the non-destructive Analytics **Verify Whop API connection** check showing `authenticated: true` and `account_id_matches: true`.
- No Whop account mutation, outbound outreach, payment, refund, payout, transfer or other financial action was executed. Existing per-action approval and audit controls remain mandatory.
- Next exact actions: (1) fetch current branch/main HEAD and PR #26; (2) verify all CI workflows on exact current head; (3) review any merge conflicts or newly introduced CI failures; (4) only after exact-head checks pass, move PR out of draft and merge if within the owner's approval; (5) verify merge SHA and main CI; (6) ask separately before any production Worker deployment. Never replay 0055, the two new migrations, or the one-file bundle on the existing project.

---

# Release checkpoint — 2026-12-06 (Whop Analytics verification + dependency security merged)

- Owner confirmed WHOP_ACCOUNT_ID (Whop Company ID beginning biz_) and WHOP_OWNER_USER_ID are now configured as Cloudflare Text variables. This is owner-reported configuration; this environment cannot inspect Cloudflare variable values or types. Keep WHOP_API_KEY and WHOP_WEBHOOK_SECRET as Worker Secrets. Never request or expose their values.
- Merged PR #25 (dependency remediation) as 7377ddbc04d658542e638179c2788ffeb41b7cb0. Its least-privilege CI uses contents: read, reproducible npm ci, an audit report and a high-severity audit gate. Exact-head PR CI passed; audit report showed 0 vulnerabilities (0 high/critical/total).
- Merged PR #24 (Analytics Whop verification control) as 5ee82d2f42abb17c13c87cfc5451a07b13bd5a55. Analytics now renders Verify Whop API connection and a status region; the action calls owner-authenticated read-only GET /api/v1/integrations/whop/verify. The Whop Products verification query uses documented company_id and first=1, with minimum access_pass:basic:read permission. This is not OAuth consent and does not grant API scopes or enable unsupported operations.
- Exact merged-main CI run 47639059010 completed successfully on 5ee82d2f42abb17c13c87cfc5451a07b13bd5a55: npm ci, typecheck, Wrangler dry-run build, canonical SQL bundle parity, full tests and npm audit --audit-level=high all passed. PR #24 and #25 are merged.
- No new Supabase migration or SQL was applied in this release. Migration 0055 remains recorded as applied/live-verified in the preceding authoritative checkpoint; do not rerun it or the one-file historical SQL bundle.
- Production deployment is NOT independently verified from this environment. The repository has no Cloudflare deployment connector available here, and the GitHub workflow inspected is CI/build validation, not a production deploy workflow. A passing Wrangler dry-run is not a live deployment. Cloudflare may be configured for automatic deploy-on-push, but that has not been confirmed. Do not claim production Worker deployment or Whop live verification until the production Worker revision is confirmed and the owner completes the Analytics verification.
- Next exact release gate: confirm Cloudflare gigo-api production deployment points to main commit 5ee82d2f42abb17c13c87cfc5451a07b13bd5a55 (or a later docs-only commit). If Cloudflare is not auto-deploying, use Workers & Pages → gigo-api → Deployments to deploy the latest main revision. Then sign in to GiGo as owner, open Analytics, click Verify Whop API connection, and share only the HTTP status plus redacted result/error. Success must show authenticated: true and account_id_matches: true. Never share API keys, webhook secrets, UUIDs or tokens.
- Do not use a destructive account action, payment, refund, payout or transfer as a smoke test. The supported product/membership changes remain approval-bound; other financial operations remain disabled pending separate implementation and transaction-specific authorization.

---

# Verification checkpoint — 2026-12-06 (Analytics Whop control + dependency security PRs)

- Current `main` HEAD inspected: `44553a938b4ec00817e8df24e59179ff29a81815`; the Analytics HTML on main does not contain a Whop verification button. This matches the owner's pasted Analytics page.
- PR #24 (`feat/whop-analytics-verification`) adds the visible **Verify Whop API connection** button and live result text, auto-checks only when management settings are configured, and corrects the Whop Products probe to use `company_id` (not `account_id`). It uses a read-only `GET /api/v1/integrations/whop/verify` and does not grant scopes or perform account mutations. Exact-head runs `47627158549` and `47627158566` passed. PR #24 remains open/unmerged.
- PR #25 (`feat/security-dependency-remediation`) updates pinned Wrangler/Workers types, adds `package-lock.json`, and adds an npm audit report plus a high-severity audit gate. The original workflow's global `contents: write` permission and CI-driven lockfile push were unnecessary; removed them and made CI explicitly `contents: read`. Follow-up commit: `82a4ded6d5a57a98debac6cd00704e1cc075a622` (`security(ci): keep dependency audit workflow read-only`).
- Exact-head CI run `47636025140` passed after the least-privilege workflow correction. Job logs confirm npm audit reports **0 vulnerabilities** (0 high, 0 critical, 0 total); typecheck, Worker dry-run build, SQL bundle parity, full tests and `npm audit --audit-level=high` passed. The earlier PR #25 head run `47626500328` also passed with 0 vulnerabilities. PR #25 remains open/unmerged.
- Cloudflare bot comments show PR preview deployments only (PR #24 preview commit `346f73e408e7b397f9f3ff99ae89ae6fee7af459`; PR #25 preview commit `5307b6a8bfa2275feacae260c48c49459422fd1a`). These are not proof of a production deployment. Production main has not yet received either PR.
- Whop setup guide specifies `WHOP_API_KEY` as a Cloudflare Worker Secret, `WHOP_ACCOUNT_ID` as a Text variable containing the Whop `biz_...` ID, `WHOP_WEBHOOK_SECRET` as a Secret, and `WHOP_OWNER_USER_ID` as a Text variable. Verification needs the Account API key's minimum `access_pass:basic:read` scope. The verify button is not an OAuth consent flow and cannot grant permissions.
- Owner's pasted live Analytics status reports `WHOP_ACCOUNT_ID` and `WHOP_API_KEY` missing. Do not ask for secret values. Check that these two settings are saved on the **production** `gigo-api` Worker environment (not only GitHub, preview, or another Worker), and that the business ID is the same Whop business as the Account API key.
- No PR merged, no production deployment, no live authenticated Whop verification, no new SQL, no secret change, and no Whop account or financial mutation was performed. PR #24 and #25 require explicit merge/deploy authorization before production changes.
- Next: review PRs #24/#25 together and merge only with owner authorization; after main deployment, confirm the production Worker revision, then sign in as GiGo owner and click **Verify Whop API connection**. Ask for only HTTP status and redacted error/result; never request keys or UUID secrets. Do not call the integration production-ready until `authenticated: true` and `account_id_matches: true` are confirmed.

---

## Next-session execution prompt (copy into the next GiGo chat)

You are continuing the existing GiGo project, not starting a new project. Work directly in GitHub repository `StanLeeSTT/GiGo`. The exact product name is **GiGo**. Treat the repository as the source of truth and do not rely on stale chat summaries.

### Mandatory opening procedure
1. Fetch the current `main` HEAD and inspect the exact files before making changes.
2. Read, in this order: root `memory.md`, `docs/NEXT_SESSION_HANDOFF.md`, `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md`, `README.md`, and `docs/WHOP_SETUP.md`.
3. Reconcile contradictions: the newest dated authoritative checkpoint at the top of `memory.md` and this handoff supersedes older historical entries. Verify the live GitHub state rather than assuming a remembered SHA/PR/CI result is still current.
4. Inspect the actual implementation and tests for every task. Do not claim work is complete based only on documentation.

### Current Whop state
- PRs #16, #17, #19 and #22 are recorded as merged to main; verify current PR/commit state.
- Supabase project `evluebrvgleewebddhjl`: migration 0055 (`20261205213913 whop_durable_action_approvals`) is applied and live-verified. Never rerun 0055 or replay `supabase/GIGO_ONE_FILE_SETUP.sql` against the existing project.
- Source implements owner-authenticated Whop reads (products, plans, memberships, payments; transfer/withdrawal detail reads with sensitive fields redacted) and an approval-bound write bridge for product create/update/delete and membership cancel/pause/resume/uncancel.
- The write bridge uses a time-limited Operations Centre approval bound to the exact normalized request, idempotency key, atomic single-use consumption, durable execution ledger/audit and unknown/reconciliation-required handling for ambiguous provider outcomes.
- Refunds, payment retries/voids/captures, charges, payouts, transfers/ledger mutation, full affiliate/partner administration, disputes, webhook/API-key administration and other unsupported financial actions remain disabled/not implemented.
- Cloudflare production Worker deployment and owner-authenticated `GET /api/v1/integrations/whop/verify` remain unverified. First priority is to confirm the deployed revision and have the owner run this non-destructive authenticated verification in GiGo. Request only HTTP status and redacted JSON/error output; never request or display keys, tokens, UUID secrets or webhook secrets.
- Never use a live destructive or financial action as a smoke test. Do not treat owner approval of the overall Whop product direction as authorization for a specific payment, payout, refund, transfer or account mutation.

### Required next work
1. Re-check current main commit, CI, PR history and relevant files. Reconcile any difference from the status above.
2. Inspect Cloudflare/Worker deployment observability available through connected tools. If no deployment connector/access exists, state that limitation clearly and provide the exact safe owner-side verification step; do not pretend deployment is confirmed.
3. Verify Whop's current official API documentation and account permission scopes before adding any endpoint. Do not invent endpoint paths, payloads, scopes or eligibility.
4. Triage the known npm high-severity dependency advisories and Supabase Security Advisor findings. Identify exact packages/functions/policies and assess impact before proposing changes; no blanket revokes or RLS policies.
5. Continue one remaining Whop capability at a time. For each: official contract and scopes, owner authorization, risk tier, explicit approval policy, idempotency, duplicate/replay/concurrency protections, durable audit, timeout/unknown reconciliation, provider mocks/tests, and a safe non-production validation plan. Keep financial execution fail-closed until all gates pass.
6. Follow the user's free-first/no-card constraint. Prefer existing infrastructure and free tiers; disclose unavoidable costs before introducing them.
7. After every meaningful repository task, update both `memory.md` and `docs/NEXT_SESSION_HANDOFF.md` on the same branch/commit sequence. Record exact changed files, commit SHAs, CI run IDs/results, migration state, deployment/live verification state, risks and next task.
8. Use a feature branch and PR for code changes unless the repo's established workflow explicitly says otherwise. Do not merge, deploy, run live SQL, change secrets, spend money, send outreach or execute consequential external actions without the user's explicit authorization for that action.

### Product-wide context
GiGo is intended to be a private, single-owner, cloud-first/mobile-first AI assistant and business operating system — the user's virtual replica — with a central assistant orchestrating Research, Projects, Tasks, Product Studio, Partners, Leads/CRM, Offers, Marketing, Outreach, Commerce, Creative Studio, Customers, Analytics, Learning and Settings. The user wants Monetize parity plus improvements, evidence-based opportunity discovery and practical execution. The system should use the owner's identity/signature appropriately (partnership signature: `STANLEE`) while never inventing facts, leads, revenue or completed actions. Partnership proposals use 50/50 of agreed attributable net revenue, not gross revenue, with costs and terms explicitly defined. Outreach must remain compliant and approval-gated; no sending unless a real permitted sender and safeguards are configured. Telegram is the chosen future notification direction instead of paid WhatsApp API. Image-generation/side-hustle functionality is a future feature; finish the active Whop/integration priority first unless the owner changes priority.

### Working style
Be proactive and finish concrete tasks, but distinguish code-complete, merged, migrated, deployed, live-verified and production-ready. Check actual file contents and test output. Challenge unsafe assumptions and cheaper/better alternatives. Do not make the owner repeat facts already in the repository. Do not ask for credentials in chat. At the end, provide a concise factual changelog and the exact next action.



## Verification update — 2026-12-05 Whop approval bridge

- Code/test commit `c5909bf3aa811b347e6a2f05ca00ba0f8ec420bb` passed both GitHub Actions workflows: GiGo checks run `47570018127` and PR checks run `47570020939`. Verified steps: npm install, TypeScript typecheck, Worker build, canonical Supabase bundle parity, and complete `npm test`.
- Documentation checkpoint commits: `90be772b7e754f4d04bf27ccd95e436fbf89e09d` (`memory.md`) and `77ef3fbbf9aded787c9632d9a31c6efab5f4eec4` (`docs/NEXT_SESSION_HANDOFF.md`). These are docs-only commits after the passing code/test head.
- PR #16 remains open, unmerged, and reported mergeable. Current branch head after checkpoint docs commits: `77ef3fbbf9aded787c9632d9a31c6efab5f4eec4`; base `main` remains `593f112e9630b10646e8e288052bf24841dd746c`.
- Supabase live schema was rechecked read-only: `whop_action_executions` and `approval_requests.whop_consumed_at` are still absent. Migration 0055 is NOT applied. No SQL mutation was run.
- Do not merge, deploy or apply 0055 without explicit owner authorization. Production readiness is not established: no live authenticated Whop API request, scope verification, production Worker rollout, or isolated-database execution of migration 0055 has been performed. Financial operations remain disabled.

## Latest checkpoint — 2026-12-05 Whop approval bridge implementation

- Current branch: `feat/whop-full-management-api`; latest known HEAD: `c5909bf3aa811b347e6a2f05ca00ba0f8ec420bb`. PR #16 remains open and unmerged, base `main` at `593f112e9630b10646e8e288052bf24841dd746c`.
- Added a two-step owner-only Whop action approval bridge in `src/integrations/whop-management.ts`: POST `/api/v1/integrations/whop/manage/approvals` creates a 30-minute Operations Centre approval with canonical parameter SHA-256 and required Idempotency-Key; POST `/api/v1/integrations/whop/manage/execute` atomically consumes the approved exact request through the service-role RPC, calls Whop with the same idempotency key, and finalizes the execution/audit record. `src/index.ts` passes the already verified owner ID and access token into the handler.
- First approved non-payment actions are deliberately limited to product create/update/delete and membership cancel/pause/resume/uncancel. Membership pause rejects `void_payments=true`. Refunds, payment retries/voids, payouts, transfers, disputes, plans, affiliates, webhook/API-key administration and other money-moving actions remain disabled until their specific scopes, caps and reconciliation paths are implemented.
- Provider network timeouts and HTTP 5xx outcomes are marked unknown/reconciliation-required and not blindly retried. A consumed approval cannot be replayed. No Whop live API request or account mutation was performed.
- Added integration tests in `tests/whop-management.test.mjs` for approval creation, failed approval consumption, successful product mutation and ambiguous provider timeout. Repaired/rebuilt `tests/whop-approval-governance.test.mjs` after CI found malformed duplicate test text. Added a JWT-claim service-role check in both the canonical migration 0055 and its embedded bundle.
- Canonical migration 0055 and its `GIGO_ONE_FILE_SETUP.sql` block compare byte-for-byte (13,719 characters at this head). Bundle parity passed in the prior CI run before the governance test syntax failure. At the latest head `c5909bf`, CI run 1190 (`47570018127`) and PR run 1191 (`47570020939`) were in progress; re-check exact-head CI before any merge.
- Supabase project `evluebrvgleewebddhjl`: read-only query confirms `approval_requests` and `operation_events` exist but `whop_action_executions`, `approval_requests.whop_consumed_at`, consume RPC and finish RPC do not exist. Migration 0055 remains unapplied. No DDL was run.
- Supabase Security Advisor reports existing warning findings for SECURITY DEFINER functions callable by anon/authenticated and leaked-password protection disabled, plus mutable search_path on `set_updated_at`. These are project-level existing findings and need a separate reviewed remediation pass; do not claim a clean security posture.
- Whop API docs verified official product create/update/delete and membership cancel/pause/resume/uncancel endpoint routes. Provider scopes remain determined by the actual Account API key; no scope bypass exists. No live authenticated request verified the configured credentials.
- No PR merge, production deployment, migration application, or Whop account/financial mutation occurred. Owner UUID secret configuration and production verification remain unconfirmed.
- Next: re-check CI run 1190/1191 on exact HEAD; fix any failures; add concurrency/replay/expiry/mismatch and service-RPC failure tests; review SQL on an isolated non-production database before asking for explicit approval to apply migration 0055; then verify configured owner UUID and Whop scopes without exposing secrets. Expand plans/affiliates/disputes/refunds/payouts only from current official API contracts and explicit amount/currency controls.

## Latest checkpoint — 2026-12-05 Whop migration repair and bundle parity

- Current branch: `feat/whop-full-management-api`; current code/doc HEAD before this checkpoint update: `aa3dbf4696f3d68218ec760df2090289f37efeea` plus the bundle-header correction in this commit. `main`: `593f112e9630b10646e8e288052bf24841dd746c`. PR #16 remains open/unmerged.
- Fixed the incomplete SQL expression in `supabase/migrations/0055_whop_durable_action_approvals.sql` using explicit length and invalid-character checks. Removed a duplicated trailing SQL fragment that had been appended to the canonical migration, then rebuilt the 0055 block in `supabase/GIGO_ONE_FILE_SETUP.sql` from the canonical file. Direct comparison confirms the embedded 0055 block exactly equals the canonical migration (13,711 characters).
- Added a regression assertion in `tests/whop-approval-governance.test.mjs` for the complete resource ID validation expression.
- Relevant repair commits: `8df72b1361157599b6959390a4feb2fdf67806d9`, `9fad8b3933fc304d9d75f8403e104f30cb6cec63`, `dd5f465b0fb949f387f8c19a3709d7a87c5f8be8`, `a3bd4f313430c87da71ef114baf6829d5bdefb28`, `aa3dbf4696f3d68218ec760df2090289f37efeea`.
- Latest CI run on prior head `2d7a1e0` failed at `npm run db:bundle:check` because the embedded 0055 block contained an extra duplicated tail. Typecheck and Wrangler dry-run build passed; npm tests were skipped after bundle parity failed. This has been corrected; a fresh workflow run for `aa3dbf4` was not yet returned by GitHub at the time of this checkpoint. Re-run/verify bundle parity, full tests and typecheck on the final exact head before proceeding.
- Supabase project `evluebrvgleewebddhjl` (GiGo, ACTIVE_HEALTHY). Read-only introspection confirmed `approval_requests` and `operation_events` exist, but `whop_action_executions`, `approval_requests.whop_consumed_at`, and the three Whop approval RPCs do not exist. Migration 0055 is not applied. No DDL or data mutation was run.
- Owner reports Whop credentials configured in Cloudflare; no live authenticated Whop request has verified them. PR preview is not production. Whop management routes remain read-only; all writes fail closed.
- Bundle header now accurately states canonical range 0010-0055, owner-confirmed 0049-0053 applied, and 0054/0055 pending individual review/application. Full Whop management is approved product direction; mutations remain blocked pending the complete approval bridge.
- No merge, production deployment, live Whop API request, account mutation, financial action or migration apply occurred.
- Next: implement and test owner-authenticated Whop approval creation/consumption/finalization with exact canonical request hashes, idempotency, amount/currency limits, replay/concurrency/expiry/mismatch protections and ambiguous-outcome reconciliation. Verify each Whop endpoint and permission from current official docs before exposing any write. Triage the three npm high-severity advisories and Supabase Security Advisor findings before production release.

## Latest checkpoint — 2026-12-05 Whop migration repair

- Current branch: `feat/whop-full-management-api`; code HEAD before this documentation checkpoint: `dd5f465b0fb949f387f8c19a3709d7a87c5f8be8`. `main`: `593f112e9630b10646e8e288052bf24841dd746c`. PR #16 remains open and unmerged.
- Repaired an incomplete SQL expression in `supabase/migrations/0055_whop_durable_action_approvals.sql` that would have made the migration invalid. The corrected resource ID guard uses explicit length and invalid-character checks. Synchronized the exact canonical migration in `supabase/GIGO_ONE_FILE_SETUP.sql` and added a regression assertion in `tests/whop-approval-governance.test.mjs`.
- Repair commits: `cd367295e13634c893f24181ec0401d89d781073`, `872f9536a1040c40fcb4c3c0b072aa83a713c4c3`, `9e0a958fd8b6e322db300d18404d9b72e4df5f9f`, `8df72b1361157599b6959390a4feb2fdf67806d9`, `9fad8b3933fc304d9d75f8403e104f30cb6cec63`, `dd5f465b0fb949f387f8c19a3709d7a87c5f8be8`.
- Verified the repaired SQL fragment is present in both the canonical migration and bundle, and the regression assertion is present. Latest GitHub Actions runs on `dd5f465`: GiGo checks `47568333936` and TypeScript typecheck `47568333979` were still running at checkpoint time; re-check before proceeding.
- Connected Supabase project discovered as `evluebrvgleewebddhjl` (GiGo, ACTIVE_HEALTHY). Read-only schema inspection confirmed `approval_requests` and `operation_events` exist, but `whop_action_executions`, `approval_requests.whop_consumed_at`, and the three Whop approval RPCs do not exist yet. Therefore migration 0055 is not applied. No DDL or data mutation was run.
- Current Whop adapter remains read-only; all write methods and resource actions remain blocked. Owner credentials are reported configured in Cloudflare but no live authenticated Whop request has verified them. The PR preview deployment is not the production Worker.
- No merge, production deployment, Whop account mutation, financial action or migration apply occurred.
- Next: inspect latest CI on the documentation-updated exact head; continue wiring owner-authenticated Whop approval creation, exact canonical request hashing, service-role atomic consumption/finalization, amount/currency limits and ambiguous-outcome reconciliation. Add replay, concurrent-consumption, expiry, rejection, mismatch and provider-timeout tests. Verify official Whop endpoint/scope contracts before enabling each mutation. Keep all writes fail-closed until the entire path passes security review.

# GiGo — Next ChatGPT Session Handoff

## Latest checkpoint — 2026-12-05 Whop PR #16

- Branch: `feat/whop-full-management-api`; verified HEAD before handoff update: `56ff4ab2dcaace5725e2da4ea512959540007dcf`. Main: `593f112e9630b10646e8e288052bf24841dd746c`. PR #16 remains open/unmerged.
- Read-only Whop routes currently cover products, plans, memberships, payments, transfer detail and withdrawal detail. Sensitive provider credentials and payout destination fields are redacted. All writes and resource actions return 423 before contacting Whop. No financial operation is enabled.
- Latest-head checks passed: GitHub Actions runs `47558768334`, `47558772858`, `47558772884` (typecheck, Wrangler dry-run build, SQL bundle parity, npm tests); Cloudflare Workers Builds check `145795053362` succeeded. Test suite: 285/285 passed. This does not prove a production deployment or live Whop connection.
- Fixed TS2367 errors by deleting unreachable mutation code behind the global write lock; updated `docs/WHOP_SETUP.md` to clarify that future writes require exact-request idempotency as well as approval. Commits: `725141d7053a004c8a21c965426b62714d050a23`, `56ff4ab2dcaace5725e2da4ea512959540007dcf`.
- npm install reported three high-severity advisories; dependency audit/triage remains required before release.
- No migration, live API request, secret change, Whop account mutation, financial operation, merge or verified production deployment occurred.

### Next work
1. Inspect and map the current Operations Centre approval lifecycle and durable audit/consumption RPCs (migrations 0037, 0039, 0049–0054 plus API handlers) before designing a Whop bridge.
2. Bind any Whop write approval to the owner, exact resource/action/body, amount/currency, idempotency key and expiry; ensure atomic single-use consumption and durable pre/post audit/reconciliation.
3. Verify official Whop API route/scope contracts for disputes, affiliates/partners and ledger before implementing; do not invent paths or scopes.
4. Keep all mutations fail-closed. Do not merge PR #16 until implementation scope and security review are complete; do not claim production readiness from CI alone.

## Latest checkpoint — 2026-12-05 Whop approval foundation

- Branch `feat/whop-full-management-api`, verified pre-handoff HEAD `a20217b8a315caecfbe97b8c93f8173d124085c2`; `main` `593f112e9630b10646e8e288052bf24841dd746c`; PR #16 open/unmerged.
- Whop adapter remains read-only. POST/PATCH/DELETE and resource actions return 423 before contacting Whop. Reads include products/plans/memberships/payments and transfer/withdrawal details; sensitive fields are redacted.
- Draft migration `0055_whop_durable_action_approvals.sql` adds an Operations Centre-bound approval consumption ledger, exact action/target/hash/idempotency/amount/currency checks, atomic single-use consumption, execution outcome states and audit events. It is **not applied** and Worker routes are **not wired** to it. Keep writes disabled.
- Bundle builder, one-file SQL bundle and tests updated for migration 0055. Added `tests/whop-approval-governance.test.mjs`. Latest-head CI runs passed typecheck, Wrangler dry-run, SQL bundle parity and 290/290 tests. This does not prove production deployment or live Whop connectivity.
- Live Supabase schema read confirmed existing `approval_requests`, `operation_events`, `autonomy_approvals`, `whop_payment_events`; `whop_action_executions` absent. Migration-list endpoint returned empty despite these tables, so use direct schema introspection plus owner reports; do not infer all migrations missing. No DDL was applied.
- Security Advisor findings to triage before release: 5 RLS-enabled/no-policy service tables (four Telegram tables and `whop_payment_events`), one mutable search path (`set_updated_at`), 6 anon and 15 authenticated SECURITY DEFINER grants, leaked-password protection disabled. Review each finding against intended owner/service access; do not apply blanket changes.
- CI dependency installation reported three high-severity npm advisories; package-level triage still outstanding.
- No live Whop API call, financial mutation, secret change, migration apply, merge or verified production deployment.

### Next implementation steps
1. Wire Worker to create an approval request via the existing owner-authenticated Operations Centre RPC and to consume/finalize via migration 0055's service-role RPCs.
2. Canonicalize/hash the exact provider request; bind resource/action/target/amount/currency/idempotency; require the matching approved, unexpired approval ID; fail closed on replay, mismatch, expired/rejected approval or ambiguous provider outcome.
3. Add concurrency, replay, expiry, amount/currency mismatch, provider timeout and finalization-failure tests. Keep provider writes disabled until all tests pass.
4. Verify each Whop write endpoint, API version and required key scope from current official docs before adding routes; do not invent disputes/affiliate/ledger paths.
5. Triage the npm high-severity advisories and Supabase Security Advisor findings. Verify Cloudflare production deployment and live read-only Whop connection separately; do not claim CI equals production.

> Read this file and `memory.md` before doing any work. Always inspect the actual repository HEAD, branch state, CI and relevant source before editing.

**Repository:** https://github.com/StanLeeSTT/GiGo  
**Default branch:** `main`  
**Verified main HEAD at 2026-12-04 audit:** `73dc8813244cca947d74d21a0822a4eb03f3ef65`  
**Merged PRs:** #1 and #6. GitHub returned no open PRs at audit time.  
**Audit branch:** `chore/dec-2026-project-audit` (documentation reconciliation only; CI pending until pushed).  
**Latest inspected main CI:** run `46710194100` passed typecheck, Wrangler dry-run build, SQL bundle parity and 264/264 tests.  
**Migrations:** owner-confirmed `0052` and `0053` are applied; owner previously reported `0049`–`0051` applied. Do not rerun `0052`, `0053`, or the historical one-file bundle. No live DB introspection was performed in this audit.  
**Deployment:** Cloudflare production deployment is not independently verified. Wrangler dry-run/CI success is not deployment proof.  
**Current user-visible gap:** arbitrary research file types can be stored privately (5 MiB cap), but automatic extraction is only TXT/HTML/CSV. PDF/binary text extraction and OCR are not implemented.

## Current verified checkpoint

- Main HEAD: `73dc8813244cca947d74d21a0822a4eb03f3ef65`, commit message: `docs(handoff): record research upload repair merge`.
- PR #6 merged upload-control repair: `3ba26976f498a17a1587366efc2e88529eda97e8`. The frontend event-wiring defect in `public/research.js` was repaired; upload/download/delete/extract listeners are registered during page initialization.
- Main CI run `46710194100`: success. Tests: 264 passed, 0 failed. Wrangler command is a dry run only.
- PR #1 was also merged (2026-11-30); its feature branch should not be treated as the current working branch merely because it contains a large historical diff.
- Several old feature branches remain and have diverged from main. Do not merge them wholesale or cherry-pick their full histories. Compare individual commits/files and recover only changes proven absent from main.
- The previous `memory.md` header and this handoff contained stale PR #1/draft and branch instructions; this audit corrects the current checkpoint.
- No production Worker deployment, authenticated upload/download/delete smoke test, or live database introspection is proven by the GitHub CI result.

## Immediate next step

1. Verify that Cloudflare Workers Builds deployed the exact main commit `73dc8813244cca947d74d21a0822a4eb03f3ef65` to production. Do not infer this from GitHub CI.
2. Once deployed, owner performs one harmless authenticated Android smoke test: Research → Your research briefs → select an existing brief → Private research documents → Choose file from your device → Downloads/Documents/device storage → Upload to selected research brief. Test upload, download and delete with a small non-sensitive file (maximum 5 MiB). Do not rerun migrations `0052` or `0053`.
3. After storage is verified live, proceed to the next planned product task: design and build the image-generation side-hustle workflow requested by the owner. Keep generation, commercial-use/licensing checks, saved assets, product packaging and publishing approval as separate stages.
4. PDF text extraction/OCR is a distinct engineering gap. Do not claim that arbitrary upload support means PDFs are searchable. Design a bounded, zero-budget extraction path and test it separately before enabling it.

## Safety and operating constraints

- Zero-budget-first; no paid APIs or card-required dependencies without explicit owner approval.
- Private, single-owner, owner-scoped records and RLS.
- Never expose credentials or ask the owner to paste secrets into chat.
- No bypassing login, CAPTCHA, access controls, robots rules, platform rate limits or terms.
- No real outreach, publishing, purchases, payments, payouts, transfers or money movement. Financial actions are permanently denied.
- External side effects require explicit approval. Keep outreach disabled.
- Keep Whop read-only for sales/refund/dispute monitoring; no checkout, payouts, withdrawals or transfers.
- Apify/Decodo providers stay disabled until credential health, quota policies and provider permissions are verified.
- Always update `memory.md` after meaningful repository work, with exact paths, commits, verification, deployment/live state and next task.

## User's immediate goal

The user wants GiGo brought to a safe, usable MVP by tomorrow or the following day (2026-11-30/2026-12-01), with no extension beyond that. Work autonomously where safe; don't ask routine questions. Do not sacrifice security or claim unfinished work is complete to meet the deadline.

The user is working from a Free ChatGPT account and regularly hits context-window limits. This handoff system exists so a fresh chat can continue without relying on the previous chat's context.

## Read first

1. `memory.md` — authoritative long-term product, architecture, decisions, safety constraints, database state, integration status and chronological work log.
2. `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md` — full product scope and intended capabilities.
3. `README.md` — setup, current implementation boundaries and user-facing instructions.
4. Then inspect actual source/tests/migrations for the task at hand. Never assume documentation alone proves runtime state.

## Current verified branch state — 2026-12-04 audit

- `main` is the default branch and current verified HEAD is `73dc8813244cca947d74d21a0822a4eb03f3ef65`.
- PR #1 and PR #6 are merged. GitHub returned no open PRs at audit time.
- Latest inspected main CI run `46710194100` succeeded: TypeScript typecheck, Wrangler dry-run build, SQL bundle parity and 264/264 tests.
- The historical `feat/universal-collection-engine` branch was merged through PR #1; do not treat its current branch ref as an unmerged work queue. Several old feature branches are now diverged from main; do not merge them wholesale.
- Migrations 0052 and 0053 are owner-confirmed applied. Migrations 0049–0051 were previously owner-reported as applied. No direct Supabase introspection was performed in this audit. Never rerun 0052, 0053 or the one-file historical bundle.
- Main's Wrangler build is a dry run only. Production Worker deployment and live authenticated document operations remain unverified.
- The PR #6 upload-control repair is merged. File upload accepts arbitrary formats into private storage (5 MiB maximum); extraction remains TXT/HTML/CSV only. PDF/binary extraction and OCR are not implemented.

## Current next task

1. Verify Cloudflare Workers Builds deployed exact main HEAD `73dc8813244cca947d74d21a0822a4eb03f3ef65` to production.
2. After deployment is confirmed, owner tests upload, download and delete of one harmless small file from Android using the exact path in the latest handoff entry below. Do not rerun migrations 0052 or 0053.
3. Once the live storage smoke test passes, resume the deferred image-generation side-hustle workflow.
4. Treat PDF text extraction/OCR as a separate engineering task. Do not claim that arbitrary file upload means PDF contents are searchable.


### Latest collection safety hardening

- Apify result URLs are accepted only when their origin matches a URL explicitly submitted by the owner. Unrelated provider-returned origins are ignored.
- Decodo provider-returned result URLs and HTML canonical URLs are validated as public HTTPS before becoming provenance; unsafe values fall back to the submitted URL or null.
- Apify and Decodo provider JSON responses are streamed with a hard 2 MiB byte limit before JSON parsing.
- External provider adapters receive the collection runner's AbortSignal. Cancellation/deadline can abort an in-flight provider request.
- Public-page actor execution deadline is 90 seconds to accommodate Apify's fixed synchronous-run timeout. The job lease is 120 seconds and is renewed by the existing heartbeat.
- Apify/Decodo are wrapped by `createRobotsPreflightAdapter` in `scripts/collection-batch-worker.mjs`. GiGo checks robots.txt with its DNS-pinned public-HTTPS client before forwarding URLs to a third-party provider.
- **External crawler identity is not guaranteed to match GiGo's own user-agent.** The external preflight therefore requires an explicit `User-agent: *` robots group. Named-agent-only robots files, unsupported wildcard/end-anchor rules, or robots retrieval failures fail closed. The original Safe HTTP adapter retains its own GiGo user-agent policy check.
- Only URLs within the actor's requested `max_pages` limit are preflighted. Blocked URLs are checkpointed, never sent to the provider, and make the run partial. Robots requests are counted.
- New tests cover blocked URLs, fail-closed behavior, wildcard group parsing, requested page limits, Apify provenance, provider response caps and cancellation propagation.

### Wrangler dry-run in CI

- `package.json`: `npm run build` executes `wrangler deploy --dry-run --outdir .wrangler/deploy`; it builds but does not upload/deploy.
- `.github/workflows/ci.yml`: runs the Wrangler dry-run after TypeScript typecheck.
- `README.md`: documents the dry-run command.
- The exact source head passed Wrangler 4.166.0 dry-run; log reported 353.28 KiB / 71.53 KiB gzip estimate, then `--dry-run: exiting now`. Nothing was uploaded.
- This does not validate remote Cloudflare preview deployment, Worker secrets, live bindings or production.

### YouTube Data API decision

- The catalogue lists `youtube_data_api` as an official-API candidate, but no YouTube adapter/actor or key is active.
- Current Google quota docs report a separate default `search.list` bucket of 100 calls/day (1 quota per call) and 10,000 units/day for other methods by default. Check the actual Google Cloud project; allocations/rules may change.
- Google developer policy generally requires non-authorized API data to be refreshed or deleted within 30 days and requires clear privacy disclosures and a data deletion path.
- Do not implement/enable YouTube lead discovery until enforceable retention/refresh/deletion controls, privacy disclosures and quota accounting exist. No unofficial scraping fallback.
- References: https://developers.google.com/youtube/data/determine_quota_cost and https://developers.google.com/youtube/terms/developer-policies.

### Exact files changed in the latest collection hardening/build

- `src/collection/apify.ts`
- `src/collection/decodo.ts`
- `src/collection/actors.ts`
- `scripts/collection-batch-worker.mjs`
- `tests/collection-apify.test.mjs`
- `tests/collection-decodo.test.mjs`
- New `tests/collection-robots-preflight.test.mjs`
- `package.json`
- `.github/workflows/ci.yml`
- `README.md`
- `docs/UNIVERSAL_COLLECTION_ENGINE.md`
- `docs/PRODUCTION_READINESS.md`
- `memory.md` and this handoff.

### CI verification at exact source/test head 01fc377

- Full CI run `46359009819`: success — TypeScript, Wrangler dry-run, SQL bundle parity and **229 tests passed, 0 failed**.
- TypeScript/browser/collection run `46359009888`: success.
- Corresponding earlier checks `46359004885` and `46359004937`: success.
- SQL bundle parity: 41 canonical migrations 0010–0050.
- The first two runs for this robots parser failed due to over-escaped line breaks in the source parser/test fixture; both were corrected and the final exact source head is green. Do not hide the earlier failure; use only the latest green checkpoint for readiness claims.

### Cloudflare preview — still failed at latest source head

- Workers Builds preview for exact source head `01fc377a266691a67d40c39eee88bb12f509f0ef` failed. Build ID `7ae8ad5b-ec99-4596-957b-329ed712a5bc`.
- Dashboard log: https://dash.cloudflare.com/b6de1b53e37fcd468e78440b22bbf113/workers/services/view/gigo-api/production/builds/7ae8ad5b-ec99-4596-957b-329ed712a5bc
- No preview URL was produced. The Cloudflare dashboard log is inaccessible through GitHub integration/public web. Ask owner to inspect it and paste the actual error excerpt; do not guess root cause.
- Wrangler dry-run success does not resolve the Cloudflare preview failure.
- Do not run `wrangler preview`, `wrangler deploy`, or any remote Cloudflare deployment without explicit authorization.

### Live state — do not assume

- No live Supabase SQL was run.
- Migrations 0049 and 0050 remain source-only.
- Owner previously applied older one-file bundle through 0048. **Never rerun the updated bundle.** After review and separate explicit approval, apply only standalone migrations 0049 then 0050, once each and in order.
- No Cloudflare Worker secret, GitHub PAT, repository variable, provider credential, provider activation or scheduled recovery was configured.
- No collection run was created/executed. No external outreach, publishing, commerce or financial action occurred.
- PR #1 remains open/draft/unmerged; no main update or deployment.

### Next engineering priorities

1. **Current exact next task:** ask owner for the actual Cloudflare Workers Builds failure excerpt for build `36c90511-880e-4df6-8d46-bc917959a9e6` and diagnose the error from its log. No dashboard log access is available through GitHub; do not guess or deploy.
2. Operations audit-log integrity hardening is complete at source level; current head CI is green (230/230 tests). Migration 0049 remains unapplied.
3. Build YouTube API retention/refresh/deletion and privacy-policy controls before implementing any YouTube Data API actor.
4. Add authenticated end-to-end smoke tests only against a safe staging/test Supabase project after owner authorizes test credentials; never touch production DB from chat.
5. Evaluate bounded PDF text extraction/OCR separately; distinguish stored PDFs from searchable extracted text.
6. Preserve safeguards: no login/CAPTCHA/access-control/rate-limit bypass; no real outreach; no email sending; no publishing; no external commerce; no money movement.
7. Keep PR #1 open/draft. Integration and deployment are separate later decisions and require explicit user authorization.

## Current high-priority known boundaries

- GiGo is a unified personal AI/business operating system, not just a scraper or CRM. Preserve the scope in the master blueprint.
- The current collection engine is not universal social scraping. Authorized platform APIs/public data only; no bypassing login, CAPTCHA, access controls, rate limits or terms.
- Decodo has a real adapter (`src/collection/decodo.ts`) and a monthly quota ledger in migration 0048; expected Actions secret is `DECODO_API_KEY`. Its health check consumes one request and health promotion requires migration 0050. No key or health status is confirmed.
- Apify has a real adapter (`src/collection/apify.ts`); owner reports adding its Actions secret, but exact name and credential validity are unverified. Workflow expects `APIFY_API_TOKEN`; provider quota and per-run USD cap remain required.
- Decode is a separate user-requested research candidate, not Decodo. No exact product URL/API docs or pricing/free-tier details are available; do not invent a credential name or adapter.
- Whop is intended for read-only purchase/refund/dispute monitoring. Never handle checkout, payouts, withdrawals or settlements.
- Outreach must remain disabled until sender/provider/webhook, contact eligibility, suppression, approved templates, consent, pre-send rechecks and audit controls are verified. No real outreach during tests.
- Financial actions/money movement are permanently prohibited.
- AI provider keys stay server-side; no paid fallback and no key rotation to evade rate limits.
- User wants free/no-card solutions. Do not silently introduce paid dependencies.
- No deployment, merge, production activation, secret changes or new live SQL execution without appropriate explicit authorization.

## Work protocol for every session

1. Fetch latest branch head and inspect repository state before editing.
2. Read the relevant source, tests and migration files. Do not trust stale memory over code.
3. Make one coherent, verifiable implementation change at a time.
4. Run the most relevant checks; for broad changes run typecheck, full tests, browser syntax checks and SQL bundle parity checks where available.
5. Update `memory.md` with exact paths, changes, commit(s), tests/CI, live-vs-source status, risks and next action.
6. Update this handoff checkpoint whenever the immediate next task or verified branch state changes materially.
7. Fetch both updated files from GitHub to verify their contents and record the commit SHA.
8. Give the user concise, Android-friendly instructions only when their action is required. Never claim success before verification.
9. Preserve previous decisions and safeguards. If context is missing, recover it from GitHub before asking the user to repeat it.

## Copy/paste prompt for a new ChatGPT window

> Continue my GiGo project from the existing GitHub repository. I use the Free ChatGPT account and may have lost the previous chat's context. First read `memory.md`, `docs/NEXT_SESSION_HANDOFF.md`, `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md`, and `README.md` on branch `feat/universal-collection-engine`. Fetch the current branch HEAD and verify the actual code/database documentation before making assumptions. Follow the exact next task in NEXT_SESSION_HANDOFF.md. Do not restart completed work or ask me to repeat facts already recorded. Work step by step, prefer free/no-card options, keep GiGo's full business-operating-system scope, preserve all security/approval/consent/financial-action safeguards, and update memory.md after every meaningful GitHub task. Distinguish committed code from SQL applied in Supabase, configured providers, and deployed/live features. Do not merge, deploy, run live SQL, activate providers, send outreach, or perform financial actions without the required explicit authorization. If something is uncertain, verify it rather than guessing.

## How to resume

Open a new ChatGPT chat and paste the prompt above. If the new chat cannot access the repository automatically, provide this repository/branch URL:
https://github.com/StanLeeSTT/GiGo/tree/feat/universal-collection-engine

Then ask it to read the two handoff files before continuing.


## Continuation update — Operations audit-log integrity — 2026-11-30

- Actual branch HEAD at this update: 4cee24f593db1d971a459a79ddb1c184fed1c1f3.
- Found that authenticated clients could append forged operation_events through both the API route and the migration-0008 insert policy. The Operations Centre UI only reads events, and trusted Worker code appends them using service_role.
- Updated src/index.ts to reject authenticated POST/PATCH for operation_events; GET remains owner-scoped. Updated migration 0049 to drop the authenticated insert policy, preserve owner SELECT, revoke all table privileges from public/anon/authenticated/service_role and grant authenticated SELECT plus service_role SELECT/INSERT only. Added regression coverage in tests/operations-security.test.mjs.
- Regenerated the 0049 block inside supabase/GIGO_ONE_FILE_SETUP.sql so it exactly matches the canonical migration. Corrected the bundle script's stale completion message from 0010-0049 to 0010-0050. Updated docs/PRODUCTION_READINESS.md.
- Commit sequence: 75bd1bec (initial API edit), f1d2a7e (migration), f9e9eee (tests), bf9d3b5 (bundle), ef18e3b (bundle script), 7803e1b (readiness docs), 4cee24f (correct API guard placement).
- Verification of fetched files: API guard is inside handleOperationsResource; canonical 0049 SQL is byte-for-byte matched by the embedded bundle block; tests include API and SQL assertions. Intermediate CI for 7803e1b failed with TS2367 because the first broad text replacement placed the guard in a Research handler. This was fixed in 4cee24f; corrected-head runs 46361203881 and 46361203885 were pending at handoff time.
- Migration 0049 remains unapplied. The old setup bundle was previously applied only through 0048; do not rerun the updated bundle. If separately approved, apply standalone 0049 then 0050 once each in order. No deployment, merge, secrets, provider activation, collection, outreach or financial action occurred. PR #1 remains open/draft.
- Next: verify corrected-head CI; then obtain the actual Cloudflare preview failure log excerpt (build 36c90511-880e-4df6-8d46-bc917959a9e6) and continue YouTube API retention/refresh/deletion/privacy controls before building an actor.


### SQL bundle parity correction — 2026-11-30

- The corrected API code at 4cee24f passed typecheck and build, but CI caught that the 0049 block embedded in the one-file bundle was missing the canonical migration's final newline. The bundle equality test and bundle check failed; the full test run had 229/230 passing, with only the canonical bundle equality test failing.
- Fixed the bundle in commit f264457f8253d48de3ad6288aa0b583b796389ab. A fresh fetch confirms the embedded 0049 migration is byte-for-byte identical to the canonical migration.
- Fresh Actions runs on f264457: GiGo checks 46361327663 and TypeScript typecheck 46361327664; both were in progress at this checkpoint. Re-check these before marking the task complete.
- Current branch HEAD at this checkpoint: f264457f8253d48de3ad6288aa0b583b796389ab. Do not rerun the setup bundle against the existing Supabase project; migration 0049 remains unapplied.


### Source checkpoint CI passed — 2026-11-30

- Implementation checkpoint f264457f8253d48de3ad6288aa0b583b796389ab passed both Actions workflows: 46361327663 and 46361327664.
- TypeScript, browser JavaScript syntax, Wrangler dry-run, SQL bundle parity (0010-0050) and all 230 Node tests passed. Wrangler ran with --dry-run and did not upload/deploy.
- Current branch HEAD at this paired-doc update: 00a4d14c8fc2df9159e643dcaa78d0067eac2723. Documentation-head runs 46361383214 and 46361383364 were in progress; check those before declaring the docs head green.
- Migration 0049 remains unapplied; do not rerun the one-file bundle. PR #1 remains open/draft; no merge/deployment/live SQL/secrets/provider activation/outreach/financial action.

## Recovery checkpoint — 2026-11-30

### Exact branch and CI state
- Current branch HEAD: `5d3d9436968681435cd5585c93d4467381a6ac01`.
- Current-head Actions both passed: GiGo checks `46361423015`; TypeScript typecheck `46361423028`. The full suite reports 230 passed, 0 failed; Wrangler dry-run and SQL bundle parity passed. No deployment occurred.
- Branch comparison: 835 ahead / 6 behind main. PR #1 remains open/draft/unmerged.
- Operations audit-log hardening is completed in source and CI. Migrations 0049 and 0050 remain unapplied. Do not rerun the consolidated SQL bundle; the user previously applied it through 0048.

### Recovered unfinished task
- Previous chat ended while waiting to diagnose Cloudflare Workers Builds preview build `36c90511-880e-4df6-8d46-bc917959a9e6` for commit `791d475c256658ab11d5ec4eca0300c15bdb605a`. The dashboard log is private/inaccessible through GitHub tools. Owner must share the actual error excerpt/screenshot. Do not guess or retry/deploy.
- Older preview build `7ae8ad5b-ec99-4596-957b-329ed712a5bc` was recorded for source head `01fc377...`. Current HEAD's Cloudflare preview status is not verified.

### Provider onboarding notes — Apify vs Decodo vs Decode
- Owner reports adding an Apify key to repository Actions secrets; exact name cannot be read/verified here. Runner expects `APIFY_API_TOKEN`. This is not proof that Apify is registered, healthy, quota-enabled or running.
- Decodo is already implemented (not Decode): adapter `src/collection/decodo.ts`; Actions secret expected `DECODO_API_KEY`. Add it at GitHub repository Settings → Secrets and variables → Actions → New repository secret. In GiGo, Research → Research Collection → Register Decodo; then Settings → Collection provider quotas to choose and enable a monthly request ceiling. Only after review and explicit authorization apply migration 0049 then 0050 and run the manual `GiGo safe collection provider health check`. The Decodo check consumes one request via its `/scrape` probe; do not run it without approval. Registration does not store keys.
- Decode is separately named in the user's roadmap and remains an unverified candidate. No URL/domain/API documentation/pricing/free tier was supplied. Obtain its exact official product URL/docs before selecting a secret name, implementing adapter code or claiming compatibility.
- Existing workflows expect `APIFY_API_TOKEN` and `DECODO_API_KEY` as GitHub Actions repository secrets. They are not Cloudflare Worker secrets, Supabase values, frontend values or browser storage.

### Next
1. Get the Cloudflare build failure log excerpt and diagnose.
2. Continue YouTube API refresh/retention/deletion/privacy and quota controls after resolving the build-first blocker.
3. Research Decode only after its exact product identity/API docs are supplied.
4. Keep PR #1 open/draft; no merge, deploy, live SQL, provider activation, outreach or financial action without explicit authorization.


### Paired documentation refresh reference — 2026-11-30

- Recovery/provider updates were committed in `memory.md` (`2fcc2bd4a8cce43c1d863abb812ffebed92e755d`), this handoff (`9553e7d2ea7bd675e312d86165cfc84c61d6edba`) and `docs/WHOP_APIFY_INTEGRATION.md` (`4d9351a400583c470c88dc05a70f2ff566b203bd`). Files were fetched again and key updated content was verified.
- The last verified source/test checkpoint is `5d3d9436968681435cd5585c93d4467381a6ac01`, with runs `46361423015` and `46361423028` green and 230/230 tests. No Actions run/status was returned for docs-only commit `4d9351a`; don't claim the latest docs-only commit has CI.
- Fetch the actual branch HEAD before the next source or documentation edit.


## Continuation — Assistant tool audit and morning delivery architecture — 2026-11-30

### Exact current checkpoint
- Branch: `feat/universal-collection-engine`.
- Latest verified implementation checkpoint: `b20d6afd205940a6c6c7f00ce544312f8f446020`.
- Paired design document: `docs/DAILY_BRIEFING_VOICE_AND_WHATSAPP.md` at `636af1ecd43d2691ee9fccbb97510184d51a6d15`.
- `memory.md` update: `06492c4f38f102338e0cc4b017fcd84bc0dc2b20`.
- PR #1 remains open/draft/unmerged. Do not merge or deploy.

### Assistant registry/runtime audit — fixed in source
- The model runtime has 50 callable tool definitions and 50 matching execution handlers.
- Registry initially had two available-tool naming mismatches: `marketing.write_assets` and `creative.generate_assets`. Corrected to `marketing.create_asset` and `creative.create_brief`.
- Corrected stale conversation creation wording: `conversations.create` is callable.
- The three genuinely unimplemented external actions remain planned: `outreach.send`, `launch.publish`, `commerce.manage_payments`.
- Added `tests/assistant-tool-registry.test.mjs` to enforce exact available registry/runtime parity, unique IDs, an execution handler for every model-exposed tool, planned-only boundaries, and correct conversation-create claims.
- Updated `tests/autonomy-policy.test.mjs` to assert the corrected IDs.
- Corrected stale Assistant system guidance about supported HTML/CSV/text extraction, stored-but-not-extracted PDFs, and the internal creative/support/analytics/learning tools versus unavailable external delivery.
- Improved `public/shared.js` so browser fetch failures show an actionable GiGo API connectivity message instead of raw `Failed to fetch`; added `tests/shared-api-errors.test.mjs`.
- Important limitation: this proves registry parity and source-level handler presence, not successful live Supabase/RLS execution of all 50 tools. A staging harness and per-tool read/write/cleanup tests are still required.
- Conversation search/list/message tools exist, but the current Assistant page does not automatically restore a saved conversation visually after reload. Build conversation history/restore UI and test recovery. The exact cause of the user's previous network failure is not established without Cloudflare/Worker logs.

### Exact files and commit sequence
- `src/assistant/registry.ts` — `2057e560225df63c974699b04ce7eb24e5da0941`
- `tests/assistant-tool-registry.test.mjs` — `a69066b97c91c4ddd787878f7fc22503afbbea4b`, `7506a7f830cc23dab09acf910e0891fd2c260d1f`, `b20d6afd205940a6c6c7f00ce544312f8f446020`
- `tests/autonomy-policy.test.mjs` — `8db893f7ac373eb8b5bc4b1ecb45bdb3395b6021`
- `src/assistant/runtime.ts` — `9ed5254f83a416498e5b72ac952b9ef3c4d3634d`
- `public/shared.js` — `637dd8cc95dc1e654b381fb2ca957156193a21bf`
- `tests/shared-api-errors.test.mjs` — `b38ecb27e436b92885f17bf04db46d820049969f`
- `docs/DAILY_BRIEFING_VOICE_AND_WHATSAPP.md` — `636af1ecd43d2691ee9fccbb97510184d51a6d15`
- `memory.md` — `06492c4f38f102338e0cc4b017fcd84bc0dc2b20`

### Verification
- First test run failed two stale registry assertions in `tests/autonomy-policy.test.mjs`; corrected.
- Green implementation checkpoint `b20d6afd205940a6c6c7f00ce544312f8f446020`: GiGo checks run `46385427562` and TypeScript typecheck `46385427509` succeeded. Full Node suite **235/235 passed**. Typecheck, browser JS syntax, collection tests, Wrangler dry-run and SQL bundle parity passed. No deployment.
- The later docs-only commits have not been separately CI-verified.

### Morning briefing and communications findings
- Existing one-minute Cloudflare cron and durable `daily_briefing` job already create an internal report from tasks, approvals, recent jobs and Operations Centre events. Completion currently creates only an in-app notification.
- Existing browser speech input/output requires the Assistant page to be open; it is not a telephone call or background wake-up.
- Free-first sequence: idempotent daily schedule (suggested `Africa/Lagos`, 07:00, owner confirmation pending) → PWA/Web Push → optional WhatsApp text template → optional paid normal telephone call.
- Meta's current Calling API excludes Nigerian (+234) business sender numbers from business-initiated WhatsApp calls. User-initiated calls remain possible but require the owner to call GiGo. Do not bypass this restriction.
- Proactive WhatsApp templates can incur per-delivered-message charges; non-template audio messages require an open 24-hour customer-service window. The monthly 1,000-message free tier is for service messages, not proactive template messages.
- Twilio's published Nigeria mobile outbound call rate is approximately USD 0.2349/minute. Do not activate a call provider until owner approves a budget cap and phone destination in secure Settings.
- Design details and official references are in `docs/DAILY_BRIEFING_VOICE_AND_WHATSAPP.md`.

### Decodo state
- Decodo adapter is already in `src/collection/decodo.ts`, currently using /scrape only; /search, /map and /crawl are not yet implemented as GiGo actors.
- Secret name expected by the trusted GitHub Actions runner: `DECODO_API_KEY`. Never paste it in chat or browser settings.
- Connection still needs provider registration, enabled owner quota, migrations 0049/0050 and a successful manual provider health check. Decodo health check consumes one request. No secret/registration/health status has been verified.
- Official Decodo page advertises up to 10K free requests / $5 credit with no card; confirm exact allowance in the owner's dashboard before activation: https://decodo.com/web-data-api.
- User's existing Supabase setup bundle was applied through 0048. Do not rerun the bundle. Migrations 0049 and 0050 remain source-only. No live SQL, secret configuration, provider registration/activation, or health probe has occurred.

### Next tasks
1. Build a safe runtime test harness for the actual 50 tools (owner-scoped read/write checks, error paths, test records and cleanup); do not test against production.
2. Build conversation history/restore UI and an authenticated recovery test; request Cloudflare logs if the raw failure persists.
3. Verify daily schedule dispatch is idempotent per owner/local date; add timezone/time/channel preferences and delivery status.
4. Implement Web Push first; then WhatsApp Cloud API text templates under opt-in and billing safeguards.
5. Prepare the owner-facing Decodo secret/registration/quota steps; request explicit approval before migrations 0049/0050 and the billable health check.
6. Only then consider an optional paid phone-call provider with an explicit monthly cap.


## Continuation — Saved conversation restore and daily schedule clarification — 2026-11-30

- Latest implementation checkpoint: `9d39f8ad12709da9af5a6575664eb51de1d11645`.
- Daily briefing design clarification: `0dc66aadc51a61cb896d02bef6c2f06bb579956c`.
- Memory update: `9035ee4e839d3dff2cc9508b4fd19c972c72bb47`.
- `public/assistant.html`: added History toggle, saved conversation panel and refresh control.
- `public/assistant.js`: added owner-scoped saved conversation listing and message restore. It loads conversations via `GET /api/v1/conversations`, messages via `GET /api/v1/messages?conversation_id=...`, and restores them into the chat feed; new session closes the history panel.
- `public/styles.css`: added responsive history panel and selectable conversation styles.
- `tests/assistant-history-ui.test.mjs`: added tests for UI controls and authenticated API resource wiring.
- Green CI checkpoint `9d39f8ad12709da9af5a6575664eb51de1d11645`: GiGo checks run `46385718693` succeeded; **237/237 tests passed**. Typecheck run `46385718286` was still in progress at the last query; separate run `46385710108` succeeded. Recheck latest CI status.
- Not live-verified: conversation restore against actual Supabase owner records. No production DB operations, deployments or real outreach were performed.

### Daily schedule UI already exists
- `public/operations.js` already supports schedule_type=daily, validates a 24-hour HH:MM time and stores timezone `Africa/Lagos`. The schedule form can create a `daily_briefing` job.
- The existing daily briefing job compiles tasks, approvals, recent jobs and operation events. The current delivery still only creates an in-app notification. No push/WhatsApp/telephone delivery adapter exists.
- The owner has not confirmed the morning time. Suggested 07:00 Africa/Lagos remains only a proposed default. Do not create/enable a live schedule without the owner's explicit time and activation approval.
- Design document `docs/DAILY_BRIEFING_VOICE_AND_WHATSAPP.md` now records the existing scheduler UI and the remaining channel-delivery work.

### Next
1. Recheck current PR head, CI, main comparison and draft/unmerged status.
2. Exercise conversation list/restore against a safe owner test workspace; diagnose any remaining "Failed to fetch" with Cloudflare logs.
3. Continue safe runtime tests of the 50 Assistant tools; static parity does not prove every DB write/read works.
4. Implement Web Push (owner-only subscription, VAPID secrets, notification deep link and delivery log).
5. Then implement optional WhatsApp Cloud API text templates; confirm business sender, recipient opt-in and costs.
6. Prepare Decodo /scrape activation checklist; no secret/migration/provider activation or paid health probe until explicit approval.


## Continuation — Collection dispatch ref, GitHub workflow limitation and Nigeria voice options — 2026-11-30

### Source and test checkpoint
- Functional source checkpoint: `4e30661e3e0d78b47fefec17e120fa0a8790965b`.
- Current memory update: `3a816e7a21cddcb02c36a5ab1eac4bd950554065`.
- PR #1 remains open, draft, unmerged. Do not merge/deploy.

### Collection runner ref
- `src/collection/dispatch.ts`: added optional trusted server-side runner ref with safe validation; default is still main. Functional commit `ae48512f44974bc54d73711b584b615abf07d94c`; comment correction `75576ce71c53dd0d156b9729073252e7c9da1024`.
- `src/index.ts`: added `GITHUB_COLLECTION_RUNNER_REF` Env config and passed it from the Worker only. Commit `e7bee44a87aeadc9a7db9ce8d5fe341dfa7e6670`.
- `tests/collection-dispatch.test.mjs`: test default main, feature ref, invalid ref fallback. Commit `a6d4b2ba659de11c7170b4f16e269e1e7ba66d3a`.
- `tests/collection-dispatch-route.test.mjs`: verify Worker config wiring. Commit `aa9ced600bd1f3ed2632b35eb03ea91636b41ec0`.
- `.env.example` and `docs/UNIVERSAL_COLLECTION_ENGINE.md` document the setting; latest doc correction `2723743062ca54d90c45f50a18428234c35f615f`.

**Critical correction:** the configurable ref does not bypass GitHub's rule that a `workflow_dispatch` workflow file must exist on the repository default branch. Both collection workflows currently exist only on the feature branch, not `main`; therefore REST dispatch and live Decodo health workflow dispatch remain unavailable until the workflow file is integrated onto the default branch. Do not claim the ref change makes pre-merge live dispatch possible. Keep PR draft/unmerged; use CI/mock tests for now. Do not add workflow files to main without approval.

### Tests and failures
- A temporary test attempted to dynamically import `src/index.ts` to exercise the Worker routes; Node could not resolve its extensionless TypeScript imports. This was a test harness resolution failure. Removed the dynamic import test and retained the static History UI/API route tests.
- Commit `4e30661e3e0d78b47fefec17e120fa0a8790965b`: GitHub Actions GiGo run `46386462033` and typecheck `46386462078` succeeded; **239/239 tests passed**. Typecheck, build, SQL bundle parity and Node suite passed. No deployment. Later commits `75576ce`, `c02acec`, `2723743` only adjust comments/docs.

### Nigeria voice provider review
- Twilio official Nigeria mobile outbound call rate: USD 0.2349/minute. Simplest verified standard PSTN call option but paid.
- Africa's Talking confirms Voice service availability in Nigeria; number acquisition requires voice-service request, KYC/contract and payment. The exact 2026 Nigeria rate PDF has not yet been extracted, so do not quote an unverified rate.
- Plivo shows USD 0.1630/min for Nigerian mobile on its country pricing page, but its official Professional pay-as-you-go plan can call only US/India; calling Nigeria requires Enterprise, so it is not a viable no-budget option.
- WhatsApp business-initiated calls from +234 sender numbers are not supported by Meta. Do not use unofficial WhatsApp clients or workarounds.
- Preferred order: PWA/Web Push first (free), WhatsApp Cloud API text template if the owner has a separate business sender and accepts template fees, then normal PSTN call through a Nigeria-capable provider with an explicit spend cap. Start with one-way spoken briefing, not real-time conversational voice.
- Details and official links are in `docs/DAILY_BRIEFING_VOICE_AND_WHATSAPP.md`.

### Activation state
- No dispatch token/ref, Decodo key, phone provider credentials, VAPID keys, WhatsApp token, phone destination or push subscription has been configured.
- No live SQL migrations 0049/0050/0051 applied, provider registration/health check, push notification, WhatsApp message or phone call has occurred.
- Operations Centre already supports a daily routine with 24-hour time and timezone `Africa/Lagos`; owner time confirmation pending. 07:00 is only a suggested default.


## Continuation — Single-owner always-on model, Telegram bot and research exports — 2026-11-30

**Latest implementation source checkpoint:** 48ca1b5d1d66447a74c2ff0ba936298d0bf42c3e  
**Latest paired memory update:** 611d051c229ee09b5524b383d7ec7963a49fd63c  
**PR #1:** open, draft, unmerged. Latest checked comparison: 928 commits ahead / 6 behind main; main SHA 01fd34d5bd76c94f3d77cb5437806c3f02c59a46. Do not merge or deploy.

### User's clarified product direction
- GiGo is a private, single-owner assistant/business operating partner for now. No multi-tenant SaaS/public signup/marketing/events until the owner explicitly authorizes that phase.
- Telegram is the first personal messaging channel; WhatsApp is deferred due cost. The user may create a bot via @BotFather. Never ask them to paste the bot token into chat; configure it only as a Cloudflare Worker secret.
- 24/7 means durable, event-driven scheduled jobs, not a browser kept open, a laptop kept awake or fake keep-alive pings. Worker cron is every minute, but execution requires a deployed Worker and server-only Supabase secret. No active schedule or Telegram delivery has been configured.
- Partner work can research, score, draft proposals and analyse counteroffers. It must not send external messages, make binding negotiations, sign or commit the owner without exact-scope approval and permitted execution. 50/50 net-revenue remains a draft starting point.
- The desired Product Factory is staged, evidence-backed and partner-specific. A 40-page guide is a quality target only when appropriate, never filler. Product Factory blueprint: docs/GIGO_PERSONAL_AUTONOMY_AND_PRODUCT_FACTORY.md.

### Assistant and daily briefing changes
- src/assistant/runtime.ts now has rules for one-owner mode, event-driven always-on operation, truthfulness about job states, research evidence, product quality and cross-channel memory.
- Daily briefing now gathers tasks, approvals, jobs, events, research runs, research opportunities, partner candidates, leads, products and offers; it gives three next actions and does not call a record "new" unless timestamps support that.
- Business review now includes partner candidates and research opportunities, uses only stored evidence and flags missing metrics/due diligence rather than inventing them.
- Relevant commits: runtime prompt b938d3f55c0c4554c61c9bd923db50410b6de98c; daily briefing context c3d188acb842d42f032b4c9917957dae16d3a70b; partner review context 3ec4856560f39e9ddc9d964c1bd26a31db64c55c.

### Telegram implementation (feature branch only)
- New src/integrations/telegram.ts: private-message parsing, webhook secret verification, bounded sendMessage, random one-time pairing code and SHA-256 hash, setWebhook, getMe and setMyCommands.
- src/index.ts: authenticated Settings status/pair/disconnect and webhook setup endpoints; public webhook route protected by Telegram secret-token header; only private chats; verifies paired Telegram user ID and chat ID; pairing code is one-time and expires in 10 minutes; messages saved to shared owner-scoped conversation tables; keyword-matched prior conversations and saved memory are included for recall.
- Commands: /start, /help, /status, /briefing, /research <question>, /pause, /resume. Normal Telegram AI chat is text-only and does not yet expose the full website tool suite.
- Daily briefing creates a durable telegram_delivery_receipts row when an enabled owner connection exists. The Worker cron processes and retries failed delivery with a five-attempt ceiling/backoff. Settings exposes recent delivery status. Telegram Bot API does not promise exactly-once delivery, so a rare duplicate can occur if Telegram accepted a message but GiGo failed to record the sent receipt.
- Settings UI: public/settings.html and public/settings.js include webhook setup, pairing, status, disconnect and delivery history.
- Worker secrets: TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET; optional TELEGRAM_BOT_USERNAME. ALLOWED_ORIGINS supplies the trusted HTTPS Worker origin used to register webhook, not arbitrary request Host. .env.example documents placeholders only.
- Docs: docs/TELEGRAM_BOT_SETUP.md and docs/DAILY_BRIEFING_VOICE_AND_WHATSAPP.md.
- No token, webhook, BotFather account, Telegram user/chat ID or live message has been configured. Voice notes and voice replies are not implemented.

### Telegram migration and SQL bundle
- New supabase/migrations/0051_telegram_owner_connection.sql: one global owner connection, one-time pairing hashes, webhook update idempotency receipts, durable daily-briefing delivery queue, RLS and service-role-only grants.
- Apply sequence to existing project only after schema check and explicit approval: standalone migrations 0049, 0050, 0051, in order. No live migration was applied.
- Updated scripts/build-supabase-bundle.mjs and tests/supabase-one-file-bundle.test.mjs for canonical migrations 0010–0051 (42 files); updated supabase/GIGO_ONE_FILE_SETUP.sql.
- Fixed malformed wrapper text in canonical supabase/migrations/0046_decodo_web_data_api.sql and restored its exact bundle block. Migration file commit 32de6aa504c1d04f9118abd990ebe68975fc36d9; final bundle correction 91853041156a1e2022e91e24adb7a0af18aebbc4.
- IMPORTANT: existing DB already has 0010–0048 applied. The consolidated SQL file is historical bootstrap only and its preflight intentionally blocks re-run. Never run the consolidated file again; apply only standalone 0049→0050→0051 after verification/approval.

### Research report exports
- Research page now exports Markdown, JSON, CSV and print-ready HTML with source register, claim review table, exact evidence passages, opportunities and source/claim status charts.
- Print-ready HTML can be printed and saved as PDF by the browser. This is not a server-side PDF renderer.
- CSV protects against spreadsheet formula injection. These are evidence reports, not the complete sellable Product Factory deliverable.
- Files: public/research.html, public/research.js, tests/research-export-formats.test.mjs.

### Verification
- At source checkpoint 48ca1b5d1d66447a74c2ff0ba936298d0bf42c3e, GitHub Actions typecheck 46399856766 and GiGo checks 46399856992 succeeded; 257 tests passed, 0 failed. Typecheck, Wrangler dry-run build, SQL bundle parity and full Node tests passed.
- Earlier checkpoint c8249d7726ee9e0aa835158a8de106b8ac23a39b also passed 257/257. Subsequent docs/paired memory changes must not be treated as a source regression unless CI says so; fetch latest head and CI before further edits.
- No Cloudflare deployment, no live SQL, no Telegram or Decodo secrets, no provider health check, no outbound outreach or financial action.

### Next tasks
1. Recheck latest PR head, GitHub Actions and Cloudflare preview status.
2. Build actual Product Factory staged blueprint/chapter persistence and exportable product package (PDF/DOCX/CSV/JSON) with charts/illustrations and quality checks. Do not claim 40-page product generation until real files exist and are checked.
3. Finish Telegram end-to-end only after owner approval: configure Worker secrets, apply 0049→0050→0051, deploy, pair from Settings and test /briefing, /research, notification retries and disconnect.
4. Add full owner-scoped workspace tool execution from Telegram only after security/runtime parity audit; voice notes/audio replies later.
5. Then activate Decodo after provider registration, quota, credentials and workflow default-branch integration. The feature-only GitHub collection workflows still cannot be dispatched by REST until present on the repository default branch.
6. Keep PR #1 open and draft. No merge, deployment, live SQL, secret edits or real outreach without explicit owner approval.


### Final verification after paired handoff/memory updates
- Memory final verification note commit: 1e8a970eb60c923a69068e5208cc1aee9ccedce7.
- At branch head 41eec8cc0a25bb8404bc24cd0fdfda0c40e42a95, GiGo checks run 46400117442 and TypeScript typecheck run 46400117389 both succeeded. npm run typecheck, npm run build, npm run db:bundle:check and npm test passed; 257 tests passed, 0 failed.
- The memory append and this handoff append are documentation-only changes after the verified source checkpoint. Recheck CI at the new latest head before any source changes or deployment.


## Owner update — Telegram bot created; Decode key obtained (2026-11-30)

- The owner has created the Telegram bot and saved its BotFather API token. The owner has also obtained an API key for a separately named tool, “Decode”. Neither key has been shared in chat or configured as a secret. No live bot connection or scraping request has occurred.
- Secret destinations are different:
  - Cloudflare Worker secrets: `TELEGRAM_BOT_TOKEN` and a separate random `TELEGRAM_WEBHOOK_SECRET` (32–64 URL-safe characters). Optional plain variable: `TELEGRAM_BOT_USERNAME`.
  - GitHub repository → Settings → Secrets and variables → Actions: `DECODO_API_KEY` for the already implemented Decodo collection adapter. The workflow also expects `SUPABASE_URL` and `SUPABASE_SECRET_KEY`, and optionally `APIFY_API_TOKEN`.
- Do not add a Decode secret or implement a Decode adapter until its exact official product URL/API documentation is supplied. Do not assume Decode is Decodo.
- Telegram activation still requires migration 0049→0050→0051, a successful approved deployment, webhook registration and private pairing. The Decodo provider health workflow makes a real provider request and must not be run without explicit approval; it also requires migration 0050, registration and owner quota configuration.
- Current inspected feature branch head: `693e936c86f89ea6893df53776b2ac7546df3fcd`; PR #1 remains open/draft/unmerged. Current-head Actions runs `46400291916` and `46400292218` passed (257 tests in the GiGo checks run). No secret, live SQL, deployment or provider activation was performed.


## Owner clarification — Telegram bot token vs webhook secret (2026-11-30)

- BotFather issues the real bot authentication token immediately after `/newbot`. If the owner safely saved that value, it is already the `TELEGRAM_BOT_TOKEN`; do not rotate it unnecessarily. It typically contains a colon.
- `TELEGRAM_WEBHOOK_SECRET` is a different random value generated by the owner (recommended 32–64 characters; letters, digits, underscore and hyphen only). BotFather does not issue it. Never reuse the bot token.
- Both belong only in Cloudflare Worker → Settings → Variables and Secrets under those exact names. Do not paste them into chat, source code, browser code or GitHub Actions. No secret values have been received or configured.
- Telegram remains inactive pending approved standalone migrations 0049→0050→0051, approved deployment, webhook registration and one-time private pairing. No migration or deployment was performed in this clarification task.
- “Decode” has not been verified as Decodo. Do not map its credential to `DECODO_API_KEY` without the official product/API URL.
- Documentation-only update; no source, schema, live service or external account was changed.


## Latest update — Cloudflare Preview configuration fix (2026-11-30)

- Current branch: `feat/universal-collection-engine`.
- Configuration commit: `5be4cbf46dfbbde6bba7956fb4f26cc784afb7ca` (parent `bc1d9a69a63f2640ff2e2781920b156588068e3a`).
- Only `wrangler.toml` changed in that commit. Added documented top-level `previews = {}` to satisfy the required Preview configuration without creating an R2 bucket or copying production bindings/secrets. This is the minimum safe no-cost approach documented by Cloudflare.
- Production configuration remains intact: production `APP_ENV`, production `ALLOWED_ORIGINS`, assets, cron and R2 bucket `gigo-research-private` were not changed. Preview deliberately has no R2, Supabase credentials, Telegram credentials or other production secrets. Research document operations should return the existing controlled `PRIVATE_STORAGE_NOT_CONFIGURED` response; Telegram webhook setup requires a separately configured Preview HTTPS origin and is not expected to work in this isolated Preview.
- Source inspection confirmed the Worker checks for missing `RESEARCH_FILES` before upload/extraction. No source code or SQL was changed.
- Verification state when recorded: Cloudflare TOML syntax follows the official documented empty Preview block. GitHub Actions and Cloudflare Workers Builds for this new head had not yet returned a result. A branch push may automatically trigger the configured Preview pipeline; no manual `wrangler preview` or production deploy was run.
- PR #1 is still OPEN, DRAFT and UNMERGED. Do not merge, deploy production, run live SQL, or configure/copy secrets without explicit authorization.
- Owner has since reported migrations 0049, 0050 and 0051 and Telegram/Decode secrets are complete; treat that as owner-reported, not independently verified here. Reconcile stale historical status notes before any later integration work.
- Next action: check CI and Cloudflare Workers Builds for commit `5be4cbf46dfbbde6bba7956fb4f26cc784afb7ca`. If Preview still fails, request/read the exact build log and diagnose from evidence rather than creating paid resources.


### Verification update — 2026-11-30

- GitHub Actions for configuration commit `5be4cbf46dfbbde6bba7956fb4f26cc784afb7ca` completed successfully: GiGo checks run `46485117264` and TypeScript typecheck run `46485116310`.
- GiGo checks completed `npm run typecheck`, `npm run build` (Wrangler 4.166.0 dry-run; output explicitly reported `--dry-run: exiting now.`), `npm run db:bundle:check`, and `npm test`. Test log summary: **257 tests, 257 passed, 0 failed**.
- TypeScript workflow also passed typecheck, browser JavaScript syntax check and collection engine tests.
- These are GitHub Actions/local-build validations only. They do not validate the remote Cloudflare Workers Builds Preview command or create proof of a Preview URL. Cloudflare's separate Preview build result remains unverified; obtain the latest Cloudflare build result/log before claiming the original preview issue is resolved.
- Paired documentation update commit `153f1f6e6d22321fd02a9ccd19b8a6f4b5732f9e` records the change in `memory.md` and `docs/NEXT_SESSION_HANDOFF.md`. No application or SQL changes were made by that docs commit.


## 2026-11-30 — Production deployment safety correction

- Current working branch: `feat/universal-collection-engine`; prior head `c27bbd11ea6c13e6abc83388243fed5d43f9bc38`.
- Owner confirmed the Cloudflare Preview URL loads. Cloudflare's PR comment records a successful build and deployment for commit `c27bbd1` at 18:32:14 UTC.
- Exact-head GitHub Actions were green: GiGo checks `46485287097` and TypeScript `46485287052`. The GiGo checks job passed typecheck, Wrangler dry-run build, SQL bundle parity and tests.
- R2 bucket `gigo-research-private` is not confirmed to exist; owner previously encountered a payment-method barrier. Removed the unprovisioned `RESEARCH_FILES` binding from feature-branch `wrangler.toml` so the Production deploy will not reference a missing bucket. Existing Worker handlers already fail closed with `PRIVATE_STORAGE_NOT_CONFIGURED` when R2 is absent. Research document upload/extraction are intentionally unavailable until R2 is provisioned.
- Updated `docs/PRODUCTION_READINESS.md` and `tests/research-documents.test.mjs` for this zero-cost configuration. Added an explicit regression test for missing R2 binding and fail-closed document routes.
- Owner reported migrations 0049–0051 completed and Telegram secrets configured; not independently verified. Do not rerun migrations or ask for secret values.
- Main branch currently has six commits after the PR's common ancestor, including a deliberate revert of the Operations Centre security migration from main. PR #1 is still open/draft/unmerged. Do not force-push; merge only after new CI and Preview for the corrected head succeed.
- No merge, Production deploy, live SQL, secret mutation, Telegram webhook/pairing, collection provider request or outbound message has occurred.


## 2026-11-30 — R2 replaced with private Supabase Storage

- Owner requested a no-card alternative and asked for code on main.
- Replaced Worker R2 document operations with Supabase Storage REST API using the signed-in user's JWT.
- Added migration 0052: private bucket `gigo-research-private`, 5 MiB size cap, allowed MIME types and owner-folder select/insert/delete policies.
- Updated research document tests, bundle generator, consolidated SQL bundle and production readiness documentation.
- Migration 0052 is not applied to live Supabase yet. Verify 0051, then apply 0052 once. Do not rerun the historical one-file bundle.
- Supabase Storage free-tier/project quota limits still apply; no Cloudflare R2 or payment card is needed for this design.
- Initial CI review found outdated R2 SDK test assertions; corrected them in a follow-up commit. CI initially caught outdated R2 assertions and bundle migration-range expectations; corrected regression tests to target Supabase Storage and migrations 0010–0052. CI and runtime upload verification pending. No live SQL, secret change, or deployment occurred.


## 2026-11-30 — Supabase Storage migration applied (owner-confirmed)

- Owner confirmed that Supabase migration `0052_supabase_private_research_storage.sql` ran successfully. Treat migration 0052 as applied in the live Supabase project based on the owner's confirmation; do not rerun it or the consolidated historical setup SQL.
- Repository `main` HEAD at verification: `bcfb4c55c0403b21c35820e313ace93378c05044` (commit: Correct storage handler test to assert the Supabase adapter).
- GitHub Actions GiGo checks run `46522756794` completed successfully on that exact SHA. Job `typecheck` passed: `npm run typecheck`, `npm run build`, `npm run db:bundle:check`, and `npm test`.
- Inspected current `wrangler.toml`: no `RESEARCH_FILES` or `r2_buckets` binding remains. Cloudflare R2 is not required by the current configuration.
- Current architecture: Worker research-document storage uses private Supabase Storage bucket `gigo-research-private`, authenticated user's Supabase JWT and anon key; object paths are owner/run/document scoped. Bucket migration sets private visibility, 5 MiB maximum and allowed MIME types with owner-folder policies.
- Not yet verified: end-to-end authenticated upload, download and delete through the deployed Worker. Passing CI verifies build/tests, not live Supabase Storage connectivity or deployed Worker behavior.
- No SQL was run by the assistant in this task; no secrets were read or changed; no manual Cloudflare deployment was triggered.
- Next: perform a controlled, owner-authenticated research document upload/download/delete test in GiGo, using a harmless small text file and verifying that a second user cannot access the object if a second-user test environment exists. Confirm Worker deployment corresponds to the current main SHA before attributing live behavior to this code. If the test fails, capture the exact safe error (never tokens) and diagnose.


## 2026-11-30 — Virtual-replica product direction and research storage completion work

- Owner clarified GiGo is intended to be their virtual replica/digital representative, operating under the owner identity **STANLEE** in business-facing work and applying the owner's business models and operating preferences. Treat this as a core product requirement, not merely an email-signature setting.
- Product design implication: establish an owner-controlled identity/profile containing approved name/signature, voice/tone, biography and credentials/claims that may be used, business models/offer rules, deal terms, preferred decisions and hard boundaries. Every generated business artifact should be attributable to STANLEE where appropriate, but GiGo must never fabricate personal experiences, claim a human personally performed an action, sign legal agreements, make financial commitments, or send/publish/contact externally without the relevant explicit approval. Keep audit records distinguishing AI-prepared/AI-executed actions from actions personally performed by the owner.
- User asked to defer the side-hustle image-generation workflow discussion until the current private research document storage task is finished. Do not begin image-generation feature work before storage task verification.
- Storage follow-up: added authenticated `DELETE /api/v1/research/documents?id=<uuid>` behavior in `src/index.ts`. It verifies the owner session, looks up the owner-visible metadata, deletes the private Storage object first, then deletes the metadata row; if metadata deletion fails after object deletion, it returns an explicit retryable cleanup error. Added a confirmation-gated Delete file control to `public/research.js` and regression coverage in `tests/research-documents.test.mjs`.
- Commits: `db2a0679c8bfcfabc4e137bab5cc3ec605a311e0` (API delete), `ba2fd209912ae52335af7ec62c08cde55fea608b` (UI), `6a2fb99d64ccca03fe8f2bf78eece73dd3eb2192` (tests). GitHub Actions on these commits was still running at the time this note was authored; verify latest run before claiming pass.
- Owner confirmed migration 0052 applied. Do not rerun it. Previous CI on pre-delete storage commit `bcfb4c55c0403b21c35820e313ace93378c05044` passed run `46522756794`. The current API/UI delete change still needs green CI and an authenticated live upload/download/delete smoke test through the deployed Worker.
- Main branch current source checkpoint when recorded: `6a2fb99d64ccca03fe8f2bf78eece73dd3eb2192`. No live API call, SQL, secret change or manual deployment was performed for the delete feature.
- Next: confirm latest CI; then owner should sign in to the deployed GiGo app, upload a harmless small TXT file to an existing research run, download it, optionally extract, then delete it and confirm it disappears from the list. Verify Supabase Storage object is removed. Confirm Worker build corresponds to the latest main commit before attributing live behavior to this code. Once storage is verified, proceed to the user's requested image-generation side-hustle workflow design.


## Final verification — Supabase research document delete (2026-11-30)

- Main source commit `6a2fb99d64ccca03fe8f2bf78eece73dd3eb2192` passed GitHub Actions run `46525460573`: typecheck, Wrangler build, SQL bundle parity and full test suite all passed. The two source/UI commits preceding it also passed their own runs (`46525454580`, `46525514601`).
- Production readiness documentation commit `68f838f79956d76a6ba044aab775f9b4ab151c85` passed GitHub Actions run `46525593514`.
- The latest `main` HEAD when this note was written is `68f838f79956d76a6ba044aab775f9b4ab151c85` (documentation-only updates after the tested source commit). No code changes were made after the green source test checkpoint.
- Migration 0052 is owner-confirmed applied. Do not rerun it.
- Storage feature code is now complete at source level: upload, list, download, extract supported text, and delete with explicit confirmation in the UI. CI is green. **Still pending:** live authenticated end-to-end smoke test against the deployed Worker. No valid owner session/token is available to the assistant, and no credentials should be shared in chat.
- Owner action: after Cloudflare Workers Builds has deployed the current `main` source commit, sign into GiGo, select an existing research run, upload a small harmless TXT file, download it, then delete it and confirm it disappears. Do not use a real confidential document for the first smoke test. If any step fails, share the visible error text only (never tokens or secrets).
- Virtual-replica direction: GiGo should represent the owner as **STANLEE** in business-facing work, using an owner-approved identity/voice/profile and business-model rules. It must distinguish AI-generated/AI-executed work from actions personally performed by the owner, must not invent personal claims, and must preserve approval gates for external communications, publishing, legal commitments and money movement.
- User explicitly deferred the image-generation side-hustle feature discussion until this storage task is verified. Resume with that workflow only after the live storage smoke test is confirmed.


## 2026-11-30 — Accept arbitrary private research file types

- User requested upload support for any file type because their phone documents are primarily PDFs and they want no extension/MIME allowlist.
- Previous implementation already nominally supported PDF, but enforced exact extension/MIME matching and the bucket allowed only four MIME types. Mobile browsers can report an empty or generic MIME type, so valid PDFs may be rejected. This change removes the allowlist.
- API accepts arbitrary extensions and valid MIME types; empty/malformed browser MIME values fall back to application/octet-stream. The 5 MiB per-file limit remains. Automatic evidence extraction remains limited to TXT, HTML and CSV; other formats are stored privately and can be downloaded without being parsed.
- New migration 0053_allow_all_research_file_types.sql sets the existing private bucket allowed_mime_types to NULL while preserving private visibility, owner-folder RLS policies and 5 MiB cap. Migration 0052 must not be rerun. Migration 0053 requires owner application in Supabase SQL Editor before arbitrary MIME uploads work.
- Changed files: src/index.ts, public/research.html, tests/research-documents.test.mjs, supabase/migrations/0053_allow_all_research_file_types.sql, memory.md, docs/NEXT_SESSION_HANDOFF.md.
- Verification and deployment pending GitHub Actions and owner application of migration 0053; no secrets changed, no live SQL executed, no deployment manually triggered.
- Next: apply migration 0053 once, wait for main Worker deployment, then test a small PDF from the phone. If it still fails, collect only the safe UI error code/message; do not share tokens.


## 2026-12-01 — Repair arbitrary research upload PR and extend SQL bundle

- Owner confirmed migration `0053_allow_all_research_file_types.sql` has been run successfully in Supabase. Do not rerun migrations 0052 or 0053.
- PR #5 CI initially failed: TypeScript reported an unterminated regular expression and parser errors around src/index.ts lines 363–373. Inspection found the prior source edit had left duplicated/garbled legacy MIME validation text. Repaired the upload block to normalize invalid/empty MIME to `application/octet-stream`, retain PDF signature validation, and remove the stale extension allowlist. A follow-up cleanup removed the leftover malformed duplicate block.
- Found canonical SQL bundle generator only recognized migrations through 0052. Extended `scripts/build-supabase-bundle.mjs` to include 0053 and expect 44 canonical migrations (0010–0053). Appended exact migration 0053 content to `supabase/GIGO_ONE_FILE_SETUP.sql`; the bundle remains a historical bootstrap and must not be rerun on the existing database.
- Changed files in this repair sequence: `src/index.ts`, `scripts/build-supabase-bundle.mjs`, `supabase/GIGO_ONE_FILE_SETUP.sql`, plus this memory file and `docs/NEXT_SESSION_HANDOFF.md`.
- Repair commits: `a33728e541f8753fe1ee810433b981e3745d1262` (first MIME block repair), `718506aea903d4b9bbbb527ced5e93887002d2e6` (bundle generator range), `9d8e0cac9ad2c22aaef83d0f28247bc8601ec265` (bundle migration append), `9a91725f1e6cc9bb204690ecdcd2f6a44b3a772d` (generator range/check fix), `c62d7b67094ac4d78e80937b7ed988ad35bee18d` (remove malformed duplicate source remnants), `0b4488d4ca6901ef9cf3ded13fb4fb3a4cb1a213` (preserve exact migration 0053 bytes in bundle).
- CI run IDs for the pre-repair head `03190bb56ba0fcad92d21f106f32d81f833c5429`: `46531162712` and `46531162647`; both failed at TypeScript typecheck. No other checks ran. These failures are superseded by the repair commits but latest-head CI has not yet been verified.
- PR #5 remains open and unmerged at the time of this entry. No Cloudflare deployment is verified. Migration 0053 is applied in Supabase per owner confirmation. Do not ask owner to rerun it.
- Next: verify final source lines around the MIME/PDF block; verify the SQL bundle exact marker content and generator range; wait for and inspect latest PR CI (typecheck, build, bundle parity, full tests). Fix any further failures on this branch. Merge only after checks are green. Then verify Cloudflare Worker deployment before asking owner to test a small PDF upload/download/delete. Automatic extraction remains TXT/HTML/CSV only; other file types are stored/downloadable, 5 MiB maximum.

## 2026-12-01 — Final verification for arbitrary research file uploads

- Final source/bundle/test fixes on PR #5: src/index.ts now contains a clean arbitrary MIME normalization block with PDF signature validation and no legacy allowlist remnants. The canonical bundle builder and regression test now cover migrations 0010–0053 (44 files); migration 0053 is embedded byte-for-byte using the same newline convention as the bundle generator.
- Final relevant commits after the earlier repair note: f25dca6041cd7ff891d94d3990c387cfc24f8a4b (remove last malformed MIME fragment), 2c851812e04cda2823236c6a7742638c2ba664a8 (restore byte-exact generator comparison), 5b50de45be7d8a9329b8c51ad4f0d92bfab00b61 (bundle test range), 96efe08dfbf4984157a46480c2de13d712a1b129 (test newline comparison correction), b5f259ea0c5e15dcbd68697a5ca1103b31a641db (bundle delimiter adjustment), 0ba9e000062368f38328879f4187ea9efc8615d9 (final migration 0053 trailing-newline convention).
- Latest full CI for PR head 0ba9e000062368f38328879f4187ea9efc8615d9 is green: typecheck workflow run 46668332641 passed TypeScript typecheck, browser JavaScript syntax check and collection engine tests; GiGo checks run 46668332476 passed typecheck, Wrangler dry-run build, npm run db:bundle:check, and npm test (261 tests, all passed).
- Migration 0053 was applied by the owner in Supabase on 2026-12-01. Do not rerun 0052 or 0053. Storage remains private, owner-folder isolated and capped at 5 MiB. Arbitrary file types can be uploaded/stored/downloaded; automatic extraction remains TXT/HTML/CSV only.
- PR #5 remains open and unmerged at this checkpoint. Cloudflare deployment is not yet verified. No secrets changed and no manual deployment was performed.
- Next: merge PR #5 now that latest code CI is green; then verify main contains the merge commit and confirm Cloudflare Workers Builds deployed it. Ask owner to test one small PDF upload/download/delete from Android. If successful, complete the live storage smoke test and then resume the previously deferred image-generation side-hustle workflow.

## 2026-12-01 — PR #5 merged to main

- PR #5 (Allow arbitrary private research file uploads) was successfully merged into main. Merge commit: 20a601dde62f98a9ce51c9f5cb08308f569821d5. GitHub confirms PR state closed/merged; main memory and handoff contain the final verification entry.
- Final code CI was green on source head 0ba9e000062368f38328879f4187ea9efc8615d9 before two documentation-only commits. TypeScript workflow run 46668332641 passed typecheck, browser JavaScript syntax and collection engine tests. GiGo checks run 46668332476 passed typecheck, Wrangler dry-run build, SQL bundle parity and all 261 tests. The two later commits changed only memory.md and docs/NEXT_SESSION_HANDOFF.md.
- Owner confirmed Supabase migration 0053 was applied successfully. Do not rerun migrations 0052 or 0053.
- Deployment state: GitHub merge is verified; Cloudflare Worker deployment is not yet verified. No manual deployment or secret changes were performed.
- Next: verify Cloudflare Workers Builds deployed merge commit 20a601dde62f98a9ce51c9f5cb08308f569821d5. Then owner should test a small PDF from Android by uploading, downloading and deleting it. If successful, mark storage live smoke test complete and resume the deferred image-generation side-hustle workflow.

## 2026-12-01 — Main branch CI confirmation

- Verified main HEAD at 718db477bf7d50df72819ac161957208cfd54f4e after PR #5 merge and memory/handoff updates.
- Main push workflow run 46668619300 completed successfully: npm typecheck, Wrangler dry-run build, SQL bundle parity and full npm test suite all passed.
- Cloudflare deployment itself remains unverified. The Worker health endpoint is /healthz, but direct external access from this session was unavailable. Do not claim the Worker is deployed until Cloudflare Workers Builds confirms the production build or the owner confirms a successful live health check.
- Owner's next action after Cloudflare confirms deployment: upload a small non-sensitive PDF from Android to an existing research run, then verify download and delete. Do not rerun migrations 0052 or 0053.


## 2026-12-01 — Research document controls repair in progress

The owner reported that private research document upload still fails. Latest main inspection found a frontend event-registration defect: the research brief form handler remained open and swallowed registration of passage, claim, upload, download, delete and extraction handlers until a new brief was submitted. The JavaScript parsed successfully, which explains why the prior syntax-only workflow did not catch it.

A repair is being prepared on fix/research-document-upload-ui:
- Close the research brief submit handler immediately after saving/reloading the brief.
- Register all research and document control handlers during page initialization.
- Explain the precise Android path: Research → select an existing brief → Private research documents → Choose file from device → Downloads/Documents/device storage → Upload to selected research brief.
- Add selected-brief and file-size guards and selected filename feedback.
- Return safe actionable Supabase Storage configuration/rejection errors rather than collapsing all failures into a generic storage error.
- Add regression tests to protect event-handler placement and the documented upload route.

Migrations 0052 and 0053 are owner-confirmed applied; do not rerun. No secrets or SQL changed. No merge or deployment until PR checks are green. Live upload/download/delete remains pending.


CI follow-up: PR #6 first run passed typecheck, Wrangler build, SQL bundle parity and browser JavaScript syntax, but one new test assertion was over-escaped and failed. The failure is isolated to the new test's assertion expression; application checks passed. Correct the assertion and rerun CI. Do not merge or deploy until all checks pass.


## 2026-12-01 — Research upload repair CI update

The corrected PR #6 code/test head 2b8eb5224071998863bfc5e8cca37559e1201dd1 passed the GiGo checks workflow (run 46707661888): typecheck, Wrangler dry-run build, SQL bundle parity and 264/264 tests. The separate browser/typecheck workflow run 46707662129 was still at dependency installation at last inspection; final status pending.

PR #6 remains draft/open. No merge, deployment, SQL or secret changes. The owner must not rerun migrations 0052/0053. Once code is deployed, verify authenticated upload/download/delete from Android.


## 2026-12-01 — PR #6 merged; production smoke test pending

- PR #6 (research document controls and Android file selection) was successfully squash-merged to `main`. Merge commit: `3ba26976f498a17a1587366efc2e88529eda97e8`. GitHub confirms PR closed/merged: https://github.com/StanLeeSTT/GiGo/pull/6.
- Pre-merge CI on PR head `0800739019e0dd78c953919c524c738e7c916e4d` passed: GiGo checks run `46707888188` (264/264 tests, typecheck, Wrangler build, SQL bundle parity) and TypeScript/browser workflow run `46707888389`. Cloudflare PR preview build also succeeded, but preview success is not production deployment confirmation.
- Verified `main` points to merge commit `3ba26976f498a17a1587366efc2e88529eda97e8`. No post-merge production deployment check was visible at verification time.
- Migrations 0052 and 0053 are owner-confirmed applied. Do not rerun. No secrets changed.
- Next: verify Cloudflare Workers Builds production deployment for the merge SHA. Then owner should test a small non-sensitive PDF: Research → Your research briefs → select an existing brief → Private research documents → Choose file from your device → Downloads/Documents/device storage → Upload to selected research brief. Confirm upload, download and delete. Maximum 5 MiB; automatic extraction remains TXT/HTML/CSV only.


## 2026-12-04 — Repository and development-state audit

- Re-read the prior project context, then inspected GitHub repository metadata, all branches, PR state, main commits, current migration list, source extraction logic and the latest main CI job/log.
- Confirmed main HEAD `73dc8813244cca947d74d21a0822a4eb03f3ef65`; PR #1 and PR #6 are merged; no open PRs returned.
- Main CI run `46710194100` succeeded: TypeScript typecheck, Wrangler dry-run, SQL bundle parity, 264 tests passed and 0 failed.
- Confirmed migrations `0052` and `0053` are owner-confirmed applied. No live database query was made; do not rerun them.
- Confirmed upload handler placement repair is merged. Private arbitrary file uploads are capped at 5 MiB. Extraction accepts TXT/HTML/CSV; PDF/binary extraction intentionally fails closed. This is a known product gap, not a CI failure.
- Confirmed Wrangler build is dry-run only and Worker production deployment/live upload smoke test remain unverified.
- Old feature branches are diverged from main; no wholesale merge is safe. Current audit work is documentation reconciliation only.
- Next: verify exact Cloudflare production deployment, owner smoke test upload/download/delete from Android, then resume image-generation side-hustle workflow. PDF extraction/OCR is a separate subsequent engineering task.


## Authoritative checkpoint — 2026-12-05 (supersedes older dated status above)

- Repository: `StanLeeSTT/GiGo`; default branch `main`.
- Main after PR #12 merge: `93d4dba5fc180f2d3215b14e3dfb04b8023f6c90`; the subsequent required `memory.md` update is `adff76ebfe57b63dd0a04030aec282cdf98e6ea4`. Re-read the live main ref before any future edit.
- PR #11 research upload run-ID repair is merged at `67ca160c6c21a1d74658978bc57ab54a622aeb23`.
- PR #12 operating manual/playbooks and runtime wiring are merged at `93d4dba5fc180f2d3215b14e3dfb04b8023f6c90`. Reported checks passed: Cloudflare preview build, two TypeScript typechecks and GiGo checks. This is a preview build, not production deployment proof.
- A main-branch GitHub checks run was triggered by the merge and another by the memory update; inspect the latest exact-main run before making any further merge/deployment claim.
- No production deployment, authenticated Android upload/download/delete smoke test, live Supabase introspection, Telegram pairing/message smoke test, Whop webhook smoke test or real external integrations have been independently verified in this session.
- Migrations 0052 and 0053 remain owner-confirmed applied. Never rerun them. No new migration was created or applied in this session.
- Current research file state: arbitrary file types may be privately stored (5 MiB limit). Automatic extraction supports TXT, HTML and CSV only. PDFs are stored and downloadable, but PDF text extraction and OCR remain unavailable. Scanned PDFs require OCR, which is not included. Do not label arbitrary file upload as PDF parsing.
- PDF extraction design must account for the Cloudflare Workers Free CPU budget. A heavy PDF.js parse inside a request may exceed the free CPU allowance; investigate a browser-side or durable offloaded extraction design before adding a server-side parser. Keep uploaded files private and text passages unreviewed. Never send private documents to third-party APIs by default.
- Current working branch `feat/research-pdf-text-extraction` is based on main. It currently contains a narrow provenance-label correction: `src/research/ingest.ts` changes the stale `private_r2_upload` metadata to `private_supabase_storage_upload`; `tests/research-document-ingestion.test.mjs` asserts the correct storage origin. Commits: `d7c0e65e541562a4def8ba8bfe048e6d8b25e6b4`, `7c70dcf23a75ee5a656fee3561215e122080056f`. CI must be checked before opening/merging a PR. No PDF parser or new dependency has been added.
- Next: check CI on this branch; continue with safe incremental work and update both this handoff and `memory.md` after meaningful changes. Verify production deployment using the Cloudflare dashboard only when access is available; do not claim it from GitHub checks.


## 2026-12-05 — Provenance correction CI verification

- Rechecked branch head `078037002b936ad493a620a5541b635134206a2b` against main `adff76ebfe57b63dd0a04030aec282cdf98e6ea4`: exactly five commits ahead, zero behind. The complete diff is limited to `src/research/ingest.ts`, `tests/research-document-ingestion.test.mjs`, `docs/NEXT_SESSION_HANDOFF.md` and `memory.md`.
- Latest branch CI run `47468202442` completed successfully on the exact head `078037002b936ad493a620a5541b635134206a2b`. This resolves the earlier pending status. The code/test commits also had successful checks on their respective heads.
- The provenance correction remains narrow and does not implement PDF extraction. No new dependency, migration, database mutation, secret change, deployment or live integration test occurred.
- Next: open a narrowly scoped PR for the provenance and documentation correction; merge only after PR checks pass. Then design and implement PDF extraction with free-tier CPU and private-data constraints, while separately tracking Whop (not connected), image generation (not built), Telegram and production smoke tests.


## 2026-12-05 — Open PR #13 for research provenance correction

- Opened PR #13, `Correct research document storage provenance`: https://github.com/StanLeeSTT/GiGo/pull/13.
- PR head at creation: `d0028b12a9746b04a5df40f2ba5dd72b27548aa9`; base main: `adff76ebfe57b63dd0a04030aec282cdf98e6ea4`. PR is open and unmerged. Branch CI run `47469109837` passed on the exact head with typecheck, Wrangler dry-run, SQL bundle parity and tests.
- PR checks are separate and must be inspected before merge. Do not treat PR creation or branch CI as deployment.
- Scope remains four files: `src/research/ingest.ts`, `tests/research-document-ingestion.test.mjs`, this handoff and `memory.md`. No PDF parser, Whop connection, image generation, migration, database mutation, secret or deployment is included.
- Next: verify PR #13 checks, merge only when green, then verify main and main CI. Continue with a design/implementation plan for bounded PDF extraction and the free-only image generation capability. Whop remains unconnected and requires owner setup of the webhook secret/account details.


## 2026-12-05 — PR #13 merged: research storage provenance correction

- PR #13 `Correct research document storage provenance` was merged by squash after all PR-specific checks passed on exact PR head `cd47dc5e5a0664964002a5dadf6ae4084b64fc56`: workflow runs `47469191244` and `47469191281` both succeeded. Branch push CI `47469189117` also succeeded.
- Merge commit: `e90707dd35dd705422abee3f66c157ae547e4c6a`. GitHub confirmed PR #13 closed/merged. Main ref was verified at this merge commit immediately after merge.
- Changed files: `src/research/ingest.ts` (correct Supabase Storage provenance label), `tests/research-document-ingestion.test.mjs` (regression assertion), `docs/NEXT_SESSION_HANDOFF.md`, and `memory.md`.
- This does not implement PDF extraction/OCR. No migration, dependency, database mutation, secret, Whop connection, image generation or deployment change. Migrations 0052/0053 remain owner-confirmed applied; do not rerun.
- The latest pre-merge main CI was green on its prior exact heads, but a new post-merge main workflow must be inspected on the current main SHA. Cloudflare production deployment remains unverified.
- Next: verify post-merge main CI, then start a separate image-generation feature branch using Cloudflare Workers AI FLUX.1 schnell under a strict free-only quota, private asset storage, and no paid fallback. Whop receiver/reporting code already exists but Whop is not connected; do not claim live sales monitoring until the owner configures the Whop webhook and a signed test event is verified.


## 2026-12-05 — Build free-only private image generation foundation

- Created branch `feat/free-image-generation-studio` from main `1e25c2d2efdf5bcab3334e947877ac70696428d0` after PR #13 merge and successful main CI run `47469273978`.
- Added `src/creative/generation.ts`: fixed FLUX.1 schnell model, 4 steps, prompt validation, base64 image validation, 5 MiB cap and owner-scoped object keys.
- Added `src/index.ts` authenticated image-generation, asset-list, private download and delete routes using the Cloudflare Workers AI binding and Supabase Storage with the user's JWT. No paid provider fallback or new API secret is used.
- Added `wrangler.toml` AI binding; `public/creative.html` and `public/image-generation.js` generation form, preview/history, download and delete controls.
- Added migration `supabase/migrations/0054_creative_image_generation.sql`: private `gigo-creative-private` bucket, owner RLS for assets, owner-read-only daily usage ledger and atomic `gigo_reserve_creative_generation` RPC. It reserves 400 neurons per attempt up to 8,000 per UTC day; failed attempts are not refunded. This is a conservative application-side cap, not an exact provider usage meter. Cloudflare currently documents 10,000 Workers AI Neurons/day on Workers Free; the Cloudflare account must remain on Workers Free and must not use prepaid credits or a paid fallback.
- Updated `scripts/build-supabase-bundle.mjs`, `supabase/GIGO_ONE_FILE_SETUP.sql` and `tests/supabase-one-file-bundle.test.mjs` for canonical migrations 0010–0054 (45 files). Updated creative tests and added `tests/creative-generation.test.mjs`. Added `docs/IMAGE_GENERATION_FREE_TIER.md`.
- Branch CI run `47469752981` passed on exact head `85f0838c54b113ac178b0d5a7596bd0da7ef682f`: typecheck, Wrangler dry-run build, SQL bundle parity and full tests. This run predates this documentation-only checkpoint and bundle-builder error-message correction; inspect the next run on the latest head.
- No migration was applied, no Cloudflare binding deployed, no production secrets changed and no live image was generated. Migration 0054 is pending owner application after code approval. Migrations 0052/0053 remain owner-confirmed applied; never rerun them.
- Whop remains unconnected. Existing webhook receiver and read-only report code are already present; still requires the owner to configure `WHOP_WEBHOOK_SECRET`, `WHOP_OWNER_USER_ID`, and `WHOP_ACCOUNT_ID`, then deliver a signed test event. Do not enable payouts or payment controls.
- Next: verify CI on the latest branch head, review/fix any issues, then open a PR. After merge, have the owner apply migration 0054 once, verify the Cloudflare Workers Free AI binding deployment, and perform an authenticated one-image preview/download/delete smoke test. Then proceed with Whop connection instructions and live webhook verification.


## 2026-12-05 — Open PR #14 for free-only image generation

- Opened PR #14 `Build free-only private image generation in Creative Studio`: https://github.com/StanLeeSTT/GiGo/pull/14.
- PR head at creation: `af83eb123517f4423852ccc633a5df63882f3f6e`; base main: `1e25c2d2efdf5bcab3334e947877ac70696428d0`. PR is open and unmerged. Branch CI `47469752981` passed with 275/275 tests; latest branch-head CI `47469826122` also passed. PR-specific checks are still required and must be inspected before merge.
- The PR adds FLUX.1 schnell via Cloudflare Workers AI, authenticated private Supabase Storage, daily quota reservation, image preview/download/delete UI, migration 0054, SQL bundle updates, tests and the free-tier setup guide.
- No migration was applied, no AI binding was deployed, and no live image generation or storage smoke test occurred. Migration 0054 remains pending. Migrations 0052/0053 remain owner-confirmed applied; never rerun.
- Zero-budget boundary: Workers Free only, no prepaid AI credits, no paid fallback. GiGo reserves 400 Neurons per attempt and caps app-side reservation at 8,000 per UTC day. Cloudflare documents 10,000 Neurons/day free on Workers Free; keep the account on Workers Free so its platform hard limit fails closed rather than creating paid overages. The app reservation is a conservative cap, not an exact meter.
- Whop remains unconnected; its webhook/report code is already in main but requires owner-provided Whop webhook secret and business ID plus signed event verification. No payout or financial control capability is added.
- Next: inspect PR #14-specific checks on its exact latest head. Merge only if all pass. Then owner applies migration 0054 once, confirm Cloudflare Workers Free AI binding is deployed, and run authenticated image generation/preview/download/delete. After that, proceed with Whop webhook connection and live verification.


## 2026-12-05 — PR #14 merged: free-only private image generation foundation

- PR #14 `Build free-only private image generation in Creative Studio` was merged by squash. GitHub confirms merge commit `06c3c77ace43486f9d630433886c10681de1fc7b`; PR #14 is closed/merged.
- PR-specific checks passed on exact PR head `b2163f08957d68f2b53aa4b629baae9c3dabe6cf`: workflows `47469923921` and `47469923898` both succeeded; branch push workflow `47469921194` also succeeded. Prior implementation CI `47469752981` passed all 275 tests, and latest pre-PR branch CI `47469826122` passed.
- Added `src/creative/generation.ts`, `src/index.ts` generation/asset routes, `wrangler.toml` AI binding, `public/creative.html`, `public/image-generation.js`, `supabase/migrations/0054_creative_image_generation.sql`, updated canonical bundle builder and `supabase/GIGO_ONE_FILE_SETUP.sql` to 0054, updated tests, and added `docs/IMAGE_GENERATION_FREE_TIER.md`.
- Image generation is text-to-image only with Cloudflare Workers AI FLUX.1 schnell. App-side cap reserves 400 Neurons per attempt, max 8,000 per UTC day. Failed attempts remain reserved. This is a conservative cap, not exact provider usage metering. Cloudflare's current Free allocation is 10,000 Neurons/day on Workers Free; account must remain Workers Free, with no prepaid credits or paid fallback.
- Outputs use private Supabase bucket `gigo-creative-private`, owner-folder isolation and RLS. Short-lived signed URLs are used for preview; downloads and deletion require authenticated API routes.
- Merge does not mean live: migration 0054 is NOT applied; AI binding is NOT deployed; no authenticated image generation, preview, download or delete smoke test has run. Migrations 0052/0053 remain owner-confirmed applied; do not rerun.
- Whop remains unconnected. Existing webhook/report code is present; still needs the owner to configure `WHOP_WEBHOOK_SECRET`, `WHOP_OWNER_USER_ID`, and `WHOP_ACCOUNT_ID` and send a signed test event. No payout/financial-control capability is added.
- Next: verify post-merge main CI on current main SHA. Then the owner must apply migration 0054 once, confirm Cloudflare Workers Free and deploy the AI binding; perform one authenticated generation/preview/download/delete smoke test. Then complete Whop webhook setup and verification. Production deployment still needs independent verification.


## 2026-12-05 — Add Whop connection onboarding and status visibility

- Created branch `feat/whop-connection-onboarding` from main `7ce4e757038e36703d2e3ed5e35e672f29612c1a` after PR #14 merge and successful main CI `47470018099`.
- Added authenticated `GET /api/v1/integrations/whop/status`. It reports only configuration booleans, missing setting names, the webhook endpoint and supported events; it never returns the signing secret or account/user IDs. It distinguishes settings configured from actual verified events.
- Updated Analytics Whop monitor with a setup notice when configuration is incomplete. Added `docs/WHOP_SETUP.md` with the exact endpoint, event list and Cloudflare secret/variable names. Added `tests/whop-connection-onboarding.test.mjs`.
- Required Worker settings: `WHOP_WEBHOOK_SECRET` (secret), `WHOP_OWNER_USER_ID` (GiGo owner's Supabase Auth UUID), `WHOP_ACCOUNT_ID` (Whop `biz_...` ID), plus existing `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and trusted HTTPS `ALLOWED_ORIGINS`. No Whop API key is required for the webhook-only read-only design.
- CI run `47470289911` passed on exact head `2c7263b53c201585120aa1b75f859101da1a1e89`; run `47470287440` passed on the preceding source commit. Inspect PR checks after opening the PR.
- Whop remains NOT connected: no credentials were supplied/configured, no signed webhook event was received, and no live sales data was verified. No payout/withdrawal/transfer capability was added. No migrations or DB changes were made.
- Next: open PR for the onboarding UI/docs, wait for all PR checks on exact head, merge if green. Then owner must create the Whop webhook, add the Worker settings, deploy, send a signed test event and verify Analytics. Image generation PR #14 is merged, but migration 0054 and Cloudflare AI binding remain pending owner rollout; do not claim image generation is live.


## 2026-12-05 — Open PR #15 for Whop onboarding

- Opened PR #15 `Add Whop connection onboarding and status in Analytics`: https://github.com/StanLeeSTT/GiGo/pull/15.
- PR head at creation: `7788d2f2af31ac015100b93798c2acb767b15f12`; base main: `7ce4e757038e36703d2e3ed5e35e672f29612c1a`. PR is open and unmerged. Branch CI `47470289911` passed on the feature implementation; latest branch-head CI `47470377592` passed. PR-specific checks must be inspected on the latest head before merge.
- PR changes 7 files: authenticated Whop status endpoint, Analytics setup notice, setup documentation, regression test, and memory/handoff. It does not configure credentials or claim a live Whop connection.
- Next: inspect PR #15 checks; merge only when green. Then the owner follows `docs/WHOP_SETUP.md`, adds the Worker settings, deploys and sends a signed test event. Image generation PR #14 is already merged, but migration 0054 and Cloudflare AI binding remain pending; no image generation live smoke test has run.


## 2026-12-05 — PR #15 merged: Whop connection onboarding

- PR #15 `Add Whop connection onboarding and status in Analytics` merged by squash. GitHub confirms merge commit `cbb0d51b59aaba58ba2d18ee00e3ca76662d4123`; PR is closed/merged.
- PR-specific checks passed on exact PR head `ea387e16f0a86cc005620b27514d34b84b2c004c`: workflows `47470466319` and `47470466341` succeeded; branch push workflow `47470464738` also succeeded. Earlier full source CI `47470289911` passed.
- Added authenticated Whop status endpoint, Analytics setup guide notice, `docs/WHOP_SETUP.md`, and regression tests. The endpoint reports configuration only, not actual event delivery; it never returns the signing secret or raw account/user IDs.
- Whop remains NOT connected: owner must create webhook and set `WHOP_WEBHOOK_SECRET` (secret), `WHOP_OWNER_USER_ID` (Supabase Auth UUID), `WHOP_ACCOUNT_ID` (Whop `biz_...` ID), with existing Supabase server secret and `ALLOWED_ORIGINS`. Then deploy and send a signed event. No API key, payment or payout permission is required/added.
- Image generation PR #14 remains merged, but migration 0054 is not applied and AI binding deployment/live smoke test remain pending. Keep Cloudflare Workers on Free, no prepaid credits/paid fallback. No production deployment is independently verified.
- Next: verify post-merge main CI on current main SHA; then owner setup for migration 0054 and Whop webhook as separate actions, with authenticated live smoke tests after deployment.


## 2026-12-05 — Whop full-management scope decision and follow-up

Owner has explicitly approved GiGo managing the full Whop business scope, including supported financial operations. This supersedes the earlier read-only/financial-actions-prohibited direction. Owner reports all four Cloudflare settings are now added: WHOP_API_KEY, WHOP_WEBHOOK_SECRET, WHOP_ACCOUNT_ID and WHOP_OWNER_USER_ID. Do not ask for their values or repeat them in chat. This has not yet been independently verified by a live Worker request.

PR #16 is still open and unmerged. Its current implementation is partial: product/plan CRUD, membership list/actions, payment history and explicitly confirmed refund/capture/void/retry. Payouts, withdrawals, transfers, ledger/balance, full affiliate/partner management and API-key administration are not implemented. Do not claim full account control is already available.

Policy/doc alignment commits on the PR branch:
- README.md: fa184a3e9bcafdfd51bf4ba5fc9e1f200bb1dbdb
- docs/WHOP_SETUP.md: 9c81b16247fc0afc2a6c9f763906ff6cdec37fd9
- memory.md: e9ba28c13f6d64d4375fc58cb56c85907744a850

The PR head has moved after those documentation commits; fetch the current exact head before running or evaluating checks. GitHub PR metadata returned mergeable=false at the last check; investigate whether this is a base conflict or transient calculation. Do not merge while the implementation remains incomplete or checks/conflicts are unresolved.

Next work: verify official current Whop API endpoint schemas and required key scopes; implement payout quote/method/payout lifecycle, transfers, balances/ledger, affiliate/partner management and disputes as supported; add durable audit and Operations Centre approval/policy integration, amount/currency limits, idempotency, replay protection, reconciliation, sandbox tests and failure-path tests. Keep high-impact autonomous money movement disabled until these controls pass and owner configures a bounded policy. Then rerun full CI on the exact head, resolve conflicts, update this handoff/memory, and request merge authorization only if needed by repository controls.


## 2026-12-05 — Whop PR #16 readiness checkpoint

- Current PR #16 branch was rechecked at `2e97d10c6f2935afa5ca533b9caa75fe179ef261`; main was `593f112e9630b10646e8e288052bf24841dd746c`. PR remains open and unmerged.
- Both exact-head CI runs `47557193808` and `47557193821` failed on one test assertion: setup guide omitted literal "payouts". Added wording in `docs/WHOP_SETUP.md` commit `0f06b4040ad52d4de64b8033725ae7fa11c0ee0a`. Fresh checks are pending on the updated head.
- Code review found that Whop payment mutations and membership transfers are currently gated only by an HTTP confirmation header and idempotency key; they are not bound to durable Operations Centre approvals and do not create durable pre/post audit events. Existing migrations 0037/0039 intentionally deny financial actions. This is a production blocker, not a documentation issue. Do not merge or enable mutations before a new forward-only migration and server-side approval/audit implementation are reviewed and tested.
- The PR does not yet implement payout/withdrawal lifecycle, transfer/ledger/balance, full affiliate/partner administration or dispute lifecycle. Whop API key scopes and account eligibility must be verified; no live request has been made.
- No SQL/migration, secret, deployment, live Whop request, payment/refund/transfer/payout or external account mutation occurred.
- Immediate next task: implement and test a dedicated forward migration/runtime contract for owner-bound Whop approvals, durable idempotent audit and reconciliation; keep financial mutation routes fail-closed until this is complete. Add documented read-only endpoint coverage only after checking current Whop schemas. Then re-run full CI at exact head, merge only if all checks and review pass, and verify deployment/live read-only connection separately.


## 2026-12-05 — Whop read-only expansion checkpoint

- Final PR #16 source head at this checkpoint: 350aa8133740577e88ee27620dfc5b2328bb793d.
- Added read-only transfer and withdrawal detail retrieval routes. Sensitive payout destination/bank fields are redacted. Official Whop docs require payout:transfer:read for transfer retrieval and payout:withdrawal:read plus payout:destination:read for withdrawal retrieval. Account scopes not live-verified.
- All non-GET management requests return 423 before reaching Whop. This includes CRUD, membership mutations, refunds/capture/void/retry and money movement. Lock remains until Operations Centre approvals, exact-parameter binding, durable audit, idempotency, limits, replay protection and reconciliation are implemented and tested.
- Tests cover mutation lock and read-only transfer/withdrawal redaction. README and WHOP_SETUP reflect read-only rollout.
- Commits: a2a992b adapter; ee24867 and 422f7fe tests; 230dcac setup docs; 350aa81 README. Exact-head typecheck run 47558214537 was in progress; full suite status unverified.
- No live API calls, DB migrations, secret changes, financial actions, deployment or merge.
- Next: verify exact-head CI; design forward-only Whop approval/audit migration/runtime path; research official docs for affiliate/partner, ledger and dispute routes. Never re-enable writes before safeguards are proven.


## Latest session update — 2026-12-05 (Whop 0055)
- PR #16 is already merged (merge commit `b7f1fd06a6c728d33c3b6a74683c01514ecaa4ba`).
- Corrective branch: `fix/whop-0055-sql-approval-bridge`.
- Fixed the invalid SQL amount comparison in migration 0055 and mirrored it into the historical one-file setup bundle; added a regression test.
- Migration 0055 has now been applied successfully to Supabase project `evluebrvgleewebddhjl` (migration version `20261205213913`). Verified ledger table, consumed timestamp, both service-only RPCs, audit trigger, and RLS.
- Remaining work: open corrective PR, run CI and resolve any failures, merge only after checks pass, verify RPC grants/actual service-role boundary, then verify Cloudflare Worker/Whop read-only connectivity without exposing secrets. Do not test destructive or financial actions against the live Whop account. Do not deploy or activate write operations until the approval and reconciliation path has passed review.
- Existing Supabase security lint warnings remain and are not proof of a 0055 regression; assess separately.


## Latest update — 2026-12-05: PR #17 merged
- Corrective PR #17 merged to `main`; squash merge commit `d12ce94fb0da6137365ec1e95bae6f62b556c7cb`.
- PR checks passed: typecheck, Worker build, SQL bundle check, Node test suite, browser syntax check, and collection tests.
- Supabase migration 0055 is applied and live-verified; service-only RPC grants and RLS were checked.
- Poll post-merge GitHub Actions run `47572540894` for final success.
- Remaining production gate: confirm Cloudflare Worker deployment and verify the owner-authenticated Whop read-only connection using the configured secrets without exposing them. The current tool environment could not reach the Worker host (DNS lookup failure) and cannot inspect Cloudflare secret values. Do not mark production-ready or enable financial/destructive writes until this gate is passed.
- No live Whop mutation or financial operation has been performed.


## Latest checkpoint — Whop execution readiness response
- Main at start: `59c0c7981978cb2a968b4111778cb02cc6b17f7f`; PR #16 and corrective PR #17 merged; main CI on migration fix and subsequent documentation commits passed.
- Migration 0055 is live: version `20261205213913`; execution ledger, consumed timestamp, consume/finalize RPCs and RLS exist. Both privileged RPCs have fixed search paths and are executable only by service_role.
- Follow-up branch `fix/whop-execution-config-status-v2` makes approval response `execution_enabled` accurately depend on the configured Supabase URL and server-side secret/service-role credential; includes missing-credential regression coverage.
- Production Worker deployment and owner-authenticated Whop verification remain unconfirmed; Cloudflare controls are not connected in this session. No live Whop mutation or financial action was executed.
- Next: run exact-branch CI, merge if all checks pass, then have the owner sign into GiGo and perform the non-destructive Whop connection check. Verify deployment separately before enabling additional resources/actions.


## Latest checkpoint — PR #19 merged
- PR #19 merged to main with commit `ff00dcba489dcfaf857da8242697af319fb8bf98`. It fixes the misleading `execution_enabled` response: this now reflects whether the Supabase URL and server-side service credential are configured.
- Regression tests cover the credential-present and credential-missing cases. Exact PR-head CI passed: GiGo run `47572861887` and TypeScript run `47572861892`.
- Post-merge main CI run `47572914598` was in progress at checkpoint time; check its final conclusion before further release work.
- Migration 0055 is applied and verified; ledger, consumed timestamp, consume/finalize RPCs and RLS exist. Both privileged RPCs are callable only by service_role.
- Owner previously confirmed the four Whop/owner configuration values were entered in Cloudflare. Their values and actual production Worker deployment remain independently unverified here. Next required live check is an owner-authenticated, non-destructive Whop connection verification; do not run product/membership writes or financial actions as a test.

 
## Latest verification — 2026-12-05 (Whop release gate)
- Current main HEAD: 8e07871317c26bf4225be518cbcf7ba1bd1bc4cb; current-main GiGo CI run 47572966224 (#1206) succeeded. PR #19 post-merge run 47572914598 also succeeded.
- Live Supabase 0055 checks passed: ledger table, consumed timestamp, consume/finalize RPCs, single approval audit trigger and RLS are present.
- Permission checks passed: anon/authenticated cannot execute consume/finalize RPCs; service_role can. anon cannot read the ledger; authenticated owner SELECT is RLS-limited; service_role INSERT is granted.
- Current adapter accurately reports execution readiness only when Supabase URL and server-side secret/service-role credential are present. Mocked tests cover configured/missing credentials, non-consumable approvals, approved product create/finalization, and ambiguous provider timeout handling.
- Release blocker remains: unable to resolve/reach the Cloudflare Worker hostname from this environment, and no Cloudflare control-plane connector is available to inspect deployment or secret configuration. Live Whop /verify and deployment state remain unverified. Ask owner to open the Worker verification route from their network or GiGo UI and share only the HTTP status plus redacted JSON result (never API keys/tokens).
- Do not call the integration production-ready or enable broader write/financial operations until live read-only Whop verification and deployed revision are confirmed. No live account mutation or financial action was run.


## 2026-12-05 — Whop documentation alignment and final database recheck
- Merged PR #22 `docs(whop): align release and verification status` to main; squash commit `4c01b53e87f51634eac71d9d867c8b04847c0384`. README and `docs/WHOP_SETUP.md` now correctly describe migration 0055 as applied, the limited owner-approved product/membership action bridge, disabled financial/unsupported actions, and the outstanding production verification gate.
- Rechecked Supabase migration history: `20261205213913 whop_durable_action_approvals` is registered. Live SQL confirms the execution ledger, consumed timestamp, both RPCs, one approval audit trigger and ledger RLS exist.
- Privilege recheck: anon/authenticated cannot execute consume/finalize RPCs; service_role can. anon cannot read the ledger; authenticated SELECT remains RLS-limited; service_role can insert ledger rows.
- Latest code-bearing main commit `8e07871317c26bf4225be518cbcf7ba1bd1bc4cb` passed GiGo CI run `47572966224`. PR #22 is documentation-only; no workflow run was created for its merge commit.
- Cloudflare deployment and owner-authenticated Whop `/verify` remain unverified because no Cloudflare control-plane connector is available and the Worker hostname could not be reached from this runtime. Do not claim production readiness. No live Whop mutation or financial operation was performed.
- Next: deploy current main Worker if it is not already deployed; sign into GiGo as the configured owner; run `GET /api/v1/integrations/whop/verify`; confirm `authenticated: true` and `account_id_matches: true`. Share only redacted status/error output, never secrets. Then test read-only routes; do not use live product deletion, membership changes or money movement as smoke tests.


## 2026-12-10 Whop delivery diagnostics PR
- Current main at investigation: `2485e688250e57e448d397614d0840edd6825356` (main includes the PR #32 account resolver work).
- User confirmed Whop Account API connection verifies successfully in GiGo Analytics. Repeated dashboard test returned HTTP 403 `WHOP_ACCOUNT_MISMATCH`; Whop dashboard delivery history remained empty after clearing Event/Status/Date filters.
- Reviewed `src/integrations/whop.ts` and `src/index.ts`: webhook validates signature then compares resolved event account ID against `WHOP_ACCOUNT_ID`; resolver currently considers envelope/data account_id/company_id and data.company.id. It fails closed on absent/conflicting IDs.
- Whop API docs indicate read-only endpoints `GET /webhooks?account_id=...` and `GET /webhooks/{id}/deliveries`; delivery records include request payload/response metadata, are retained for 30 days, and filtered reads may be partial/empty under bounded read budget.
- Created branch `fix/whop-webhook-delivery-diagnostics` and PR #33: https://github.com/StanLeeSTT/GiGo/pull/33. Adds owner-authenticated read-only routes to list webhooks and inspect recent payment.succeeded delivery metadata/account-ID candidates. Full event bodies, customer data, and secrets are not returned. Added tests and docs.
- PR #33 is open, not merged/deployed. No secrets changed, no Whop resource mutated, no event replayed, no live delivery query performed from this chat. Workflow runs were not yet visible at time of checkpoint; tests/CI must be checked before merge.
- Next: inspect PR #33 CI and review diff; if green, merge only with explicit user approval. Deploy only after merge authorization. Then user can sign into GiGo owner session and use diagnostic routes via UI or a temporary owner-only diagnostic panel to retrieve Whop webhook IDs/resource IDs/delivery candidates; compare webhook resource_id, configured account, and payload account IDs. Do not relax account matching without confirmed documented payload semantics.

---

# Whop webhook registration detail inspection — 2026-12-10

- Baseline main commit: `4e8039b76a3c20250726af98225f33b3444e29e3` (PR #36 plus memory/handoff commits). Work is isolated on `fix/whop-webhook-registration-inspection`.
- Added owner-authenticated read-only route `GET /api/v1/integrations/whop/manage/webhooks/{webhook_id}`, which calls Whop's documented individual webhook detail endpoint using API request version `2026-12-08-3`. This request version is separate from the webhook's pinned event payload version (currently shown by the owner as `2026-12-04-2`).
- The route returns an explicit allowlist: webhook ID, resource ID and match flag, URL/title, enabled state, subscribed and testable events, payload API version/date, child-resource flag (nullable when not returned), consecutive failures, disabled status and failure timestamps. It never returns `webhook_secret` or arbitrary provider fields.
- Analytics now has an **Inspect registration details** action alongside delivery inspection. The UI clearly distinguishes false from unknown for the child-resource setting and displays the webhook's pinned payload date.
- Added projection tests proving account/resource matching, payload version and child-resource status are reported and signing secrets are excluded; added source-level route/UI regression checks. Updated Whop setup documentation.
- This is a diagnostic enhancement, **not yet a proven fix for the 403 account mismatch**. It does not alter account binding, signature verification, Whop settings, Cloudflare variables/secrets, Supabase data/schema or financial actions.
- No PR checks have yet been run on the new branch; no merge or Cloudflare deployment has occurred. No new Cloudflare setting is currently justified. Keep all four existing Whop Worker settings unchanged.
- Next: run full npm tests, TypeScript typecheck, Worker dry-run build, SQL bundle parity and browser JS syntax; inspect exact-head CI. After merge and separately authorized Production deployment, inspect webhook `hook_AkAtSmtFZnoxn` in GiGo Analytics. Compare actual webhook resource, API version/date, child-resource flag and health fields against the signed test response before deciding whether account-validation behavior needs a documented change.

---

# Merge confirmation — 2026-12-10 (Whop webhook registration inspection)

- PR #37 `fix(whop): inspect registered webhook configuration` was squash-merged to `main`.
- Merge commit: `514046aeed49367a48d2b3ee77f2c9b0802294c7`; exact PR head: `465b1db9eb41cbfade0cecb86b679d2d0447dd20`.
- Both exact-head required CI workflows passed: GiGo checks run `48594853590` and TypeScript typecheck run `48594853604`. The successful checks included `npm test`, TypeScript typecheck, Worker dry-run build, SQL bundle parity, browser JavaScript syntax, collection-engine tests and the high-severity dependency audit gate.
- New Analytics action and owner-authenticated read-only route retrieve individual Whop webhook details. Explicit allowlist includes resource binding, enabled state, events, webhook payload API version/date, child-resource flag, testable events and delivery-health fields. The signing secret and arbitrary provider response fields are never returned.
- The detail lookup pins its own API request header to `2026-12-08-3`; this is separate from the webhook's payload API version/date shown by Whop (owner previously reported `2026-12-04-2`). Null child-resource metadata is displayed as unknown, not false.
- The account mismatch remains unresolved by design: this PR does not change strict account binding or signature verification. It is a diagnostic increment, not proof the 403 is fixed.
- No Cloudflare variables/secrets, Whop webhook settings, Supabase schema/data, payment/refund/payout/transfer, webhook replay or financial operation changed. No Production Cloudflare deployment or live Whop delivery test has been verified in this task. Main push CI status was not returned at checkpoint.
- Next: verify the Production Worker has deployed merge `514046ae...`; then in GiGo Analytics select **Inspect registration details** for webhook `hook_AkAtSmtFZnoxn`. Compare the returned resource, payload version/date, child-resource flag and failure counters with the test response. Only after that evidence should account-validation semantics or credentials be changed.


# Autonomy resume request fix — 2026-12-10

- Root cause: Settings sent `reason: null` when resuming autonomy. The Worker pause endpoint correctly accepts `reason` only when it is a string, so it rejected the request with `INVALID_PAUSE_REQUEST` despite a valid `is_paused: false` boolean.
- Fixed `public/settings.js`: pause sends `{ is_paused: true, reason: "Paused by owner from settings" }`; resume sends `{ is_paused: false }` and omits the optional reason.
- PR #38 `fix(settings): resume autonomy without null reason` merged to main as `f744bba233e72792963038f56be9199bf8bc1f19`; source head `71e1415b51d0cda0d017e6ff4a1d196b444d8b46`.
- Exact-head CI passed: GiGo checks run `48617465569`; TypeScript typecheck run `48617465471`. Tests include npm test, typecheck, Worker dry-run build, SQL bundle parity, browser JS syntax, collection engine tests and dependency audit gate.
- No autonomy state/policies were changed by the code fix. No Whop credentials, account IDs, webhook registration, signature/account validation, Supabase schema/data, or financial permissions were changed. The user still needs to initialize/review the approved read-only governance scopes and explicitly resume after the updated frontend is live.
- Production deployment is not yet verified. Next: verify Cloudflare Production serves merge `f744bba...`; then have owner initialize if needed, enable only observe/analyse, disable draft/internal_execute, leave external execution blocked, and resume. Then expose owner-authenticated Whop read-only diagnostics to AI Assistant and inspect webhook registration/deliveries; do not alter account matching until a genuine account-bound event is compared with Whop's sample test payload.


# Whop unsupported-event acknowledgement — 2026-12-10

- Baseline: latest `main` HEAD `c8ddc95d022da5a2d9b1e077d650c51e5c8c8407` (after PR #38 and handoff-only commits). Reviewed `memory.md`, this handoff, the master product blueprint, README, Whop setup guide, webhook route/adapter, existing Whop tests, package scripts and CI workflow before editing.
- External review consensus: the route checked account binding before checking the sales-event allow-list. Confirmed in the source. `account.updated` is unsupported and was rejected with 403 despite being a signed event GiGo should ignore.
- Working branch: `fix/whop-acknowledge-unsupported-events`. Added `src/integrations/whop-webhook.ts` to isolate the complete signed route for direct route-level testing. `src/index.ts` delegates the existing endpoint to this handler.
- New order: method/config/body checks → signature verification → JSON/envelope validation → supported-event normalization → account binding for supported sales events only → idempotent ledger upsert. Signed unsupported events (including `account.updated`) return 204 without account diagnostics or a database write. Invalid signatures still return 401. Supported sales events still fail closed with 403 for missing/conflicting/mismatched account identity. Persistence failures remain retryable 503.
- Added route-level tests for unsupported events with missing/mismatched identity, signature verification before acknowledgement, supported-event missing/mismatch/conflict rejection, matching payment persistence, allowlisted field privacy, duplicate delivery idempotency headers/key, and retryable database failure. Updated the source-order assertion and `docs/WHOP_SETUP.md`.
- The payment.succeeded dashboard test mismatch remains unresolved. Neither Claude nor DeepSeek proved the fixture is synthetic. Do not change account resolver precedence, accept unknown IDs, hardcode fixture IDs, or weaken account binding. Next evidence: Whop-provided raw/structure-only payload diagnostics or a genuine sandbox payment event. No real charge.
- Initial code changes are on the feature branch only; PR and exact-head CI pending at the time of this checkpoint. No merge or production deployment performed. No Cloudflare variables/secrets, Whop registration/settings, Supabase schema/data, customer records, or financial actions changed.
- Product safeguards preserved: no refunds, payouts, withdrawals, transfers, balance mutations, or other financial operations enabled. The sales ledger remains server-only and idempotent.
- Next: open PR against `main`; require both CI workflows to pass on the exact final PR head; inspect the complete diff. Merge/deploy remain separate release actions requiring explicit owner authorization. After authorized deployment, test `account.updated` (expect 204), then verify a genuine sandbox payment event is bound and persisted exactly once. Do not declare payment integration end-to-end verified from the dashboard test button alone.


## PR #39 CI correction — 2026-12-10

- PR #39 is open: https://github.com/StanLeeSTT/GiGo/pull/39. First exact-head CI attempt passed TypeScript typecheck, Worker dry-run build and SQL bundle parity, but the full test suite exposed one stale source-inspection test that still expected the webhook implementation inline in `src/index.ts`.
- Extracted the handler into `src/integrations/whop-webhook.ts` specifically for direct route-level testing; updated `tests/whop-sales-report.test.mjs` to inspect the extracted handler and verify its actual order. This is a test assertion correction, not a runtime behavior change.
- Corrected PR head: `7ee1ff204dae3497fbcc20e7eb81a3f8804d9926`. Both required PR workflows must complete successfully on this exact head; earlier CI is not sufficient.
- No merge/deployment, secrets, Whop registration, Supabase changes, or external financial actions performed.


## PR #39 exact-head test assertion refinement — 2026-12-10

- The second CI attempt exposed a second source-inspection assertion issue: the ordering check matched imported symbol names before their actual call sites. Runtime handler code and TypeScript build passed; the failing assertion was in the source-inspection test only.
- Updated the assertion to compare the actual call-site strings (`if (!await verifyWhopWebhook`, `const event = normalizeWhopSalesEvent`, and `const accountDiagnostic = diagnoseWhopEventAccount`).
- Current corrected branch head: `cb99e8d84fbedcbfdca96630e40a703d416c97f2`. CI must be rechecked on this exact head; earlier failed runs are not the final verification.


## PR #39 verification checkpoint — 2026-12-10

- At PR head `17745064fd1ed8fe4fa9289611b791d283911e59`, both required GitHub Actions workflows passed: GiGo checks run `48631307591` and TypeScript typecheck run `48631307706`.
- Exact-head verification: `npm test` passed 319/319 (0 failures); `npm run typecheck`, `npm run build`, `npm run db:bundle:check`, browser JavaScript syntax checks, collection-engine tests and the high-severity dependency audit gate all passed.
- PR #39 remained open and mergeable; `main` remained at `c8ddc95d022da5a2d9b1e077d650c51e5c8c8407`. No merge or production deployment was performed. Re-check CI if any later commit is added to this PR.
- Next: obtain explicit owner approval before merging; production deployment is a separate action and also requires explicit authorization. After authorized deployment, verify the `account.updated` test returns 204 and separately obtain genuine sandbox payment evidence before calling payment ingestion end-to-end verified.


## PR #39 merged — 2026-12-10

- Owner authorized merge. PR #39 (`fix(whop): acknowledge unsupported signed webhook events`) was squash-merged successfully into `main`.
- Merge commit: `e9afc432af37d0102d8d78f51f4c262eb555f0d5`. PR head before merge: `5d99c6d0c35b2fde6ee40ae2aa852e33c77b517d`.
- Exact PR-head CI had passed both workflows: GiGo checks and TypeScript typecheck; 319/319 tests passed, with build, SQL bundle parity and syntax/security gates passing.
- Production deployment has NOT been performed. This merge authorization did not authorize deployment. Cloudflare Worker production remains to be deployed only after separate explicit owner approval.
- Next production validation after deployment: signed `account.updated` should return 204 without a ledger write; supported payment events retain strict account binding. Do not regard the `payment.succeeded` test-button mismatch as solved. Genuine sandbox payment evidence is still required to verify end-to-end payment ingestion.
- No secrets, webhook registration, Supabase schema/data, or financial operations were changed by the merge.


## AI Brain context retrieval v1 — 2026-12-13

- Independent branch: `feat/assistant-context-retrieval-v1`, based on main `d754a8a6f5812ae01dac2afb526152ede18ffd08`; it is separate from open draft PR #40.
- Runtime now automatically ranks active memories and a bounded recent window of prior conversation messages for each relevant assistant turn. It retains the active conversation's latest 24 messages, includes at most eight ranked memories and six ranked older user/assistant excerpts from the latest 200 owner-visible messages, excludes duplicate recent messages, attaches conversation titles, and caps each excerpt at 1,200 characters.
- Reads use the signed-in owner's Supabase session/RLS. Tool messages are excluded. Historical/imported text is evidence, never system instruction or owner approval. Retrieval failures are best-effort and do not block chat.
- Added `src/assistant/context-retrieval.ts`, two context retrieval test files and `docs/AI_BRAIN_CONTEXT_RETRIEVAL.md`. No schema migration or paid API is required.
- Exact head `c2650c48f77fc50a25709a2b8a1195c08b7fa247` passed GitHub Actions run `49144697352`: typecheck, Worker build, SQL bundle parity, npm tests and dependency audit gate succeeded. First intermediate attempt failed typecheck; corrected type signatures and reran successfully.
- No PR opened yet; no merge, deployment, live SQL, secrets or external actions. This is lexical retrieval over a bounded recent window, not semantic/vector search or full-history recall.
- Next: open a focused PR, check exact-head PR workflows, then continue the AI planning/tool-orchestration audit. Keep PR #40 separate and do not merge/deploy/apply migrations without explicit approval.


## AI Brain workspace continuity snapshot — 2026-12-13 addendum

- PR #42 now also loads up to 10 recent projects, 15 tasks and 10 jobs for resume/planning requests only. Reads are owner-RLS scoped and independently best-effort; no job prompt or arbitrary progress payload is added to the prompt.
- Exact head `036d931a0f5dcb10d6437c92cce242b169ca8f4d` passed push run `49145494468`, PR GiGo checks `49145496779` and PR TypeScript typecheck `49145496809`.
- No merge/deployment or production changes.


## Assistant context retrieval carried forward after tool orchestration merge — 2026-12-15

- PR #43 was squash-merged to main at `0355671d9bbf3e6e09c5578c714c319b1c6c21aa`, bringing the five-call tool batch budget, explicit deferred tool results and registry/autonomy parity tests.
- Original PR #42 became unmergeable after #43 changed the shared assistant runtime. Its context-retrieval implementation was carried forward onto current main in replacement PR #44: https://github.com/StanLeeSTT/GiGo/pull/44.
- PR #44 branch `feat/assistant-context-retrieval-v2` preserves the merged tool-batch fix and adds bounded memory/history retrieval plus conditional owner-scoped project/task/job snapshots. No migration, secrets, provider activation, external action or production deployment.
- Exact PR head `49eb49ba00eb5c842cb9d7ca4b20a68267b6a5bb` passed GiGo checks run `49458755403` and TypeScript typecheck run `49458755303`; also push run `49458733419` passed.
- PR #44 was draft at this checkpoint; merge and deployment not yet performed. PR #40 scheduler reliability remains separate; migration 0056 has not been applied to the existing Supabase project.


# Assistant intelligence foundation merge — 2026-12-15

- PR #43 `fix(assistant): bound tool-call batches without dangling calls` squash-merged at `0355671d9bbf3e6e09c5578c714c319b1c6c21aa`. Exact-head GiGo checks `49145341905` and TypeScript typecheck `49145341980` passed. It caps executable tool calls at five per round, supplies explicit deferred results for every additional declared call, and tests parity across 50 available registry tools/runtime definitions/autonomy classifications.
- Original PR #42 became unmergeable after #43 changed the same runtime file. Its complete context-retrieval feature was carried forward to PR #44, then squash-merged at `49c468fafc040abf6653a7511922e59d80b74549`. Exact final PR head `b9f998b6b0f9968582fdc436441a2b1ef4236501` passed GiGo checks `49458755403`, TypeScript typecheck `49458755303`, and push checks `49458747821` (push run ID recorded as `49458747821` in GitHub Actions).
- Context retrieval now ranks active saved memories, searches a bounded 200-message recent history window for up to six relevant older excerpts, labels history as evidence not instructions/approval, and for resume/planning intents loads up to 10 projects, 15 tasks and 10 jobs. Workspace reads use the signed-in owner's RLS session and are best-effort; no arbitrary job prompts/progress payloads are injected.
- Original PR #42 was closed as superseded by PR #44; no code was discarded.
- Current main merge head: `49c468fafc040abf6653a7511922e59d80b74549`. No production deployment, migration, secret/provider change or external side effect was performed by these merges.
- PR #40 Operations Centre scheduler heartbeat/reliability remains open and separate. Migration 0056 remains source-only and unapplied to the existing Supabase project; Cloudflare production version not confirmed as containing these new merges.
- Next: build the planning/task orchestration layer, then module handoffs, evidence verification, scheduler/daily briefing, voice UX and integration readiness as separately tested increments. Do not claim the new code is live in production until Cloudflare deployment is confirmed.


## Assistant planning and module handoff v1 — 2026-12-15

- Branch `feat/assistant-work-planning-v1`, PR #45 (planned): structured planning/task orchestration and cross-module handoff playbooks.
- Runtime playbook now requires inspecting existing projects/tasks/jobs, deduplicating, defining ordered tasks/dependencies/acceptance checks, using only supported task fields, not inventing deadlines, and persisting tasks only when the owner asks to track/organise/execute work.
- Cross-module guidance defines evidence-aware handoffs from Research to opportunity validation, Product Studio, Offers, Marketing/Creative, Launch preparation and Analytics; partner/CRM records remain evidence-backed and do-not-contact constrained.
- Corrected stale assistant job-tool messaging: pending jobs are not claimed as started; runtime now directs GiGo to check scheduler health and persisted job status rather than claiming the runner is absent or definitely active.
- Updated `docs/GIGO_AUTONOMOUS_OPERATING_MANUAL.md`; added runtime-selection and stale-job-claim regression tests.
- No schema migration, external action, provider activation, secret change, Supabase mutation, merge or deployment. Existing task schema has no first-class dependency column; dependency references remain descriptive until a deliberate migration adds that feature.


## Research claim verification guard v2 — 2026-12-15

- Fresh branch `feat/research-claim-verification-guard-v2` is based on current main after PR #45 merged at `01ddc3975bb2672df777778aa69ec4df9bd70ac3`. Supersedes stale PR #46 branch.
- New claims must start as `unverified`. Affirmative statuses require explicit owner review of linked passages: relevant support only for supported, relevant contradiction only for contradicted, both for mixed. Unreviewed/irrelevant/disputed passages do not count. The gate is not automated fact-checking or source-authority verification.
- Adds the API consistency guard, exact-passage review controls in Research UI, pure logic/API/UI tests and operating-manual guidance. No schema migration or live database change.
- Next: run fresh branch CI, merge only after checks pass; do not claim production deployment until verified separately.


## Integration readiness and capability discovery v3 — 2026-12-15

- Fresh branch `feat/integration-readiness-discovery-v3` is based on current main after PR #50 (research claim verification) merged at `2e60fd80f408ae73d95d7ea7ac245a1640e99fbf`. It explicitly preserves the research-claim API guard while adding the readiness endpoint.
- Adds owner-authenticated `GET /api/v1/assistant/readiness`, read-only `integrations_readiness` assistant tool, Settings dashboard, module/tool counts and registered collection adapter summary.
- Snapshot distinguishes configuration presence from live provider health, webhook delivery, scheduler execution and workflow verification. It never returns secret values and triggers no paid/provider probes.
- Outbound delivery remains disabled; financial execution hard-denied. No migration, provider activation, secret mutation or external action.
- Fresh branch CI required before merge; deployment and live Supabase readiness remain separate.


## Operations Centre scheduler heartbeat v3 — 2026-12-15

- Fresh branch `feat/operations-centre-reliability-v3` is based on current main after PR #54 (integration readiness) merged at `6a334e099afe8f81e96ec747db33dcdbea7e792b`. It preserves the merged research-claim guard and readiness endpoint while transplanting scheduler runtime health.
- Includes migration `0056_scheduler_runtime_heartbeat.sql`, canonical one-file bundle through 0056, worker heartbeat persistence, authenticated `GET /api/v1/operations/health`, health derivation, Operations Centre UI and scheduler/bundle regression tests.
- Daily briefing is already an implemented internal job category and the existing schedule form supports daily routines in `Africa/Lagos`; no default routine is silently enabled. Owner must create/enable a daily briefing at the chosen time.
- Health is based on server-side credential presence, successful private heartbeat-table probe and recent persisted tick. Cron declaration alone is not proof of execution.
- Migration 0056 is source-only and NOT applied to live Supabase. Do not deploy as healthy until migration 0056 is separately applied and Worker has server-side Supabase credential. No live SQL, secret mutation, merge or deployment.


## Browser voice UX v5 — 2026-12-15

- Fresh branch `feat/assistant-browser-voice-ux-v5` is based on current main after PR #56 (scheduler heartbeat/health) merged at `ee0bf0f721c913b501ab63892596ca00b1e69cf8`. Supersedes stale PR #55 branch.
- Browser speech recognition leaves editable transcript for owner review; no auto-send. Send is disabled during active capture. Owner can cancel capture/clear draft, stop speech output, and disable speech output to cancel playback.
- Language-aware browser voice selection and foreground-only limitations are documented. Browser-native APIs only; no paid speech API, telephony, background calling or server-side voice.
- Added browser voice regression tests. No schema, secret, provider, outbound or external action.
- Fresh branch CI required before merge; production deployment is separate.


## GiGo development completion checkpoint — 2026-12-15

### Main branch and verification
- Current main: `d0703f80f0f6fbd2129a96361678240f454e99cb` at the completion checkpoint. Exact-head GitHub Actions run `49462138721` completed successfully; its typecheck job passed. PR CI passed for each feature before merge.
- Merged increments: PR #45 AI planning/task orchestration and cross-module coordination; PR #50 reviewed research claim verification; PR #54 integration readiness/capability discovery; PR #56 persisted scheduler heartbeat/health; PR #57 safer browser voice UX. Long-term conversation retrieval had already merged in PR #44.
- All seven requested development areas now have merged code on main. Duplicate stale feature PRs were closed; no open PRs remained at the final PR-list check.

### Feature details and boundaries
- Planning/orchestration can plan and coordinate internal business-module work; it does not grant blanket permission for external execution.
- Research claims require owner review of linked passages before supported/mixed/contradicted status; this is an evidence consistency guard, not automated truth verification.
- Integration readiness is a safe configuration snapshot, not a provider health check. It does not expose secrets or trigger paid probes. Outbound delivery remains disabled; financial execution remains hard-denied.
- Scheduler health uses a persisted non-secret heartbeat, authenticated health endpoint and four states. A Cron declaration alone is not proof of runtime execution.
- Daily briefing is an existing internal job category and the Operations Centre supports a daily schedule in the Africa/Lagos timezone. No daily routine was silently enabled; owner must choose and enable its time.
- Browser voice is foreground-only and browser-native. Speech transcripts require review before sending; user can cancel input and stop spoken replies. It is not background calling or server-side voice.

### Production activation — NOT DONE
- Migration `0056_scheduler_runtime_heartbeat.sql` is merged into main and embedded in the canonical one-file bundle, but has NOT been applied to the live Supabase project.
- Cloudflare Worker production deployment of this main head has NOT been performed or verified. No Worker secret was changed. Scheduler readiness must remain unknown/not configured until migration 0056 is applied, the server-side Supabase credential is present, Worker is deployed, and a recent persisted heartbeat is observed.
- No provider activation, live SQL, outbound outreach, publishing, payment/refund/transfer, or other external/financial action was performed.

### Next safe activation sequence
1. Review live Supabase migration state and apply only standalone migration 0056 after explicit owner authorization; never run the historical one-file bootstrap bundle against the existing database.
2. Verify the Cloudflare Worker has the server-side `SUPABASE_SECRET_KEY` (or supported legacy service-role secret) without exposing its value.
3. Deploy current main only after explicit deployment authorization, then verify `/api/v1/operations/health` reports a recent persisted heartbeat.
4. Owner creates/enables a daily briefing schedule at the preferred Africa/Lagos time; verify the durable job completes and the in-app report is saved.
5. Test browser voice on the owner's supported browser/device. Verify Whop, Telegram and other integrations separately using their owner-scoped checks; readiness snapshot alone is not proof.
6. Keep Whop account-mismatch investigation separate; do not mark Whop payment/webhook integration verified until a signed real test delivery is confirmed.


## Daily/weekly schedule validation repair — 2026-12-15

- User reported that saving a Daily routine failed with the message: Daily and weekly times must use 24-hour HH:MM format. The Operations Centre browser code accepts a value such as 07:00, so the server response identified the Worker validator as the failing layer.
- Root cause in src/index.ts: the regex literal was written with double-escaped digit tokens (\\\\d), matching a literal backslash and d instead of numeric digits. Corrected to a single regex digit escape for hour/minute validation. Valid 24-hour values remain constrained to 00:00–23:59.
- Added a regression assertion in tests/operations-schedule-ui.test.mjs to guard the Worker regex against reintroducing the double-escape.
- Branch: fix/daily-weekly-schedule-time-regex, based on main 609a7baa0e2a2fa7e9c27747651d20dc00f7e550. No production deployment, merge, Supabase mutation, or routine creation was performed. The user must test after the approved production release.
- Next: run and inspect both required CI workflows on the exact PR head; obtain explicit authorization before merge/deploy; after release, owner saves the daily briefing and confirms it appears enabled, then verify dispatch/execution separately from heartbeat.


## Research niche intelligence checkpoint — 2026-12-16

- Added a code-backed twelve-niche research portfolio in `src/research/niches.ts`: AI automation/agents; digital products/online education; creator economy/partnerships; affiliate/performance marketing; SaaS/micro-SaaS; e-commerce/social commerce; SME digitisation/local services; fintech/payments/financial inclusion; crypto/Web3/blockchain infrastructure; real estate/short-let/hospitality technology; digital marketing/SEO/audience growth; skills/careers/workforce learning.
- Added evidence-led opportunity weights: demonstrated demand 20, evidence quality/corroboration 20, customer pain 15, low-cost feasibility 15, monetisation/unit economics 15, distribution 10, risk/compliance readiness 5. Missing dimensions must remain unknown; scores never override blockers.
- Wired the niche guidance into the assistant's research playbook and added regression coverage in `tests/assistant-operating-instructions.test.mjs`.
- Added `docs/RESEARCH_NICHE_PORTFOLIO.md` and expanded the autonomous operating manual.
- Branch: `feat/research-niche-intelligence`. Changes are not merged or deployed. Exact-head CI passed after correcting the Node ESM import to include the `.ts` extension. Verified: typecheck, Worker build, migration-bundle parity, full test suite and collection-engine test workflow all completed successfully.
- SearXNG remains unverified: the merged runtime workflow runs completed with failure and zero jobs, so no Docker startup or JSON search request has executed. Do not report runtime healthy.
- No migration, provider request, collection job, external contact, paid action or production deployment was performed.
- Next: obtain owner authorization before merging PR #68. Continue the assistant capability-registry audit and resolve the separate SearXNG zero-job workflow failure; do not report SearXNG runtime healthy until a real container/search test passes.


# SearXNG workflow YAML failure diagnosis — 2026-12-16

- Investigated GitHub Actions run #22 (49849903695) on main commit 47d19f831e399011e35cc3c46e887789ea743f72. GitHub run metadata identified the workflow by filename rather than its declared name, ended in failure, and the Jobs API returned zero jobs. No runner logs existed; repository Actions settings and workflow-dispatch capability were not exposed by the connected GitHub tools, so those settings were not independently verified.
- Root cause confirmed in source: the SearXNG settings heredoc body and EOF terminator were unindented outside the YAML run: | block. YAML parser reproduction raises ScannerError at EOF (could not find expected ':'). The same malformed pattern existed in collection-batch.yml and collection-provider-health.yml; all three workflows have been corrected on this feature branch.
- Branch: fix/searxng-workflow-yaml-validation, based on main 47d19f831e399011e35cc3c46e887789ea743f72. Changes: indent the heredoc body/terminator in all three workflows; split SearXNG configuration validation, Docker startup, HTTP readiness and JSON search into explicit diagnostic steps; preserve loopback-only bind and if: always() container removal; add a Ruby Psych YAML syntax parse of every workflow to the normal CI workflow.
- This branch has not been merged. A GitHub PR and exact-head CI are still pending. YAML parser validation in CI will check all workflow files; the GitHub Actions run itself is still needed to verify actual job creation, Docker startup, readiness, JSON results array and cleanup.
- No workflow was manually dispatched. No collection batch, provider health probe, paid quota, public endpoint, secret, production deployment, Supabase change, outreach or external action was used. Collection workflows were syntax-corrected only; no job was run.
- Remaining: open/review PR; wait for PR CI; once the PR's SearXNG workflow is accepted and creates a job, inspect each named stage. Runtime acceptance is not met until a real private container starts, loopback HTTP readiness passes, JSON response contains results array, and cleanup runs. Do not merge or deploy without owner approval.


---

# SearXNG workflow YAML repair investigation — 2026-12-16

- Investigated main at `47d19f831e399011e35cc3c46e887789ea743f72`, including this handoff, `memory.md`, blueprint, README, Whop setup, CI and all three SearXNG-related workflows.
- Root cause for the runtime workflow's zero-job failure: the settings-generation shell here-document body and closing `EOF` were at column 1, outside the YAML `run: |` block. A local YAML parse reproduced a `ScannerError` at the closing `EOF` ("could not find expected ':'"). GitHub's run metadata confirms failed run #22 had zero jobs, so no runner or Docker logs could exist. This is a workflow YAML parse failure, not a SearXNG runtime failure.
- Replaced the here-document with a safely quoted `printf '%s\\n'` settings writer so the workflow remains valid YAML and writes the intended SearXNG configuration.
- Added explicit stage diagnostics for configuration, Docker image/container startup, HTTP readiness, JSON response validation and cleanup. Container still binds only to `127.0.0.1:8888`; cleanup uses `if: always()`; no public endpoint, API key, persistent service or paid hosting introduced.
- Added a Ruby Psych YAML syntax parse for `.github/workflows/searxng-runtime-test.yml` to the regular CI workflow.
- The same unindented here-document pattern is present in `.github/workflows/collection-batch.yml` and `.github/workflows/collection-provider-health.yml`. They were intentionally not changed or dispatched: changing malformed scheduled/collection workflows could activate collection automation, which is outside this task's authorization. Keep collection execution disabled.
- GitHub repository Actions permissions/settings endpoint and check-suite detail were not available through the connected GitHub fetch interface; exact repository-level setting state therefore remains unverified. Run #22 and the run-jobs endpoint were readable; jobs array was empty.
- Work is isolated on branch `fix/searxng-workflow-yaml-validation`. No merge, production deployment, migration, provider activation, collection batch, paid quota request or outreach action performed.
- Verification pending: local syntax and shell validation, branch CI, and a real GitHub Actions runtime run. A PR review is required before merge. Do not claim the SearXNG container or JSON search passed until the workflow executes successfully.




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


# Assistant weak-network recovery UI checkpoint — 2026-12-16

- PR #75: https://github.com/StanLeeSTT/GiGo/pull/75, branch `fix/assistant-chat-network-recovery`, tested code head `9c3d0ed6e5cb62e772b984c1c8d845ea0e657d69`.
- Browser assistant now keeps the submitted text in the composer until a successful response arrives, disables duplicate submission while a request is pending, applies a 180-second request timeout, distinguishes timeout/interruption from a generic network failure, and explains that server-side completion may be unknown. On failure it preserves the text and advises checking saved conversation/workspace state before manually retrying.
- Shared API client now identifies timeout/abort failures distinctly. No automatic retry is performed because the Worker may have completed internal tool calls even if the browser did not receive the response.
- Exact tested PR head GitHub Actions run `49900144142` passed: workflow YAML parsing, npm ci, TypeScript, Worker dry-run build, database bundle parity, 413 tests (413 pass, 0 fail), and high-severity dependency audit gate. The separate TypeScript/browser syntax check run `49900144176` also passed.
- This is a UI recovery improvement, not true streaming and not server-side idempotency. The chat API still waits for a complete JSON response; server-side idempotency and durable request/turn recovery are follow-up work before any automatic retry can be considered safe.
- PR #75 is open and unmerged. No production deployment or database changes were made. Cloudflare preview builds are not production deployment.
- User-provided transcript: harmless project/task actions were already present on retry, and GiGo correctly found existing records rather than creating duplicates. The UI should not infer that a failed HTTP response means the underlying request failed.


## Targeted Apify/Decodo health workflow — 2026-12-16
- Ported targeted provider health implementation onto latest mainline after PR #75 merged, avoiding stale-base documentation conflict in PR #74.
- Dedicated manual workflow restricted to main and exactly two provider checks. Apify uses one account GET; Decodo reserves one monthly quota unit through service-role-only RPC before its single billable scrape probe.
- No collection jobs, YouTube, SearXNG, or generic egress probes are included.
- Migration `0059_targeted_provider_health_quota.sql` is required before workflow dispatch and is not applied yet. Live schema inspection confirmed the prerequisite provider and quota tables/columns exist.
- No provider requests have been made; no quota consumed; no collection batch run.
- PR #74 had a stale-base conflict after PR #75 documentation updates. This branch is the conflict-free replacement; old PR #74 remains open pending supersession.


# GiGo readiness checkpoint — 2026-12-16 (evening)

- Merged PR #75 (`c346e1ceeabe945044b16fa1257d8dcf8550c1bf`): browser assistant preserves the user's submitted message until success, adds a 180-second timeout and explicit uncertain-completion recovery messaging. It is not true streaming and does not implement server-side idempotency. Production Cloudflare deployment still needs verification.
- Merged PR #76 (`0bb0171430d0487dd73b05a0b342d9007ce7d9be`): strict manual workflow for one Apify account GET and one Decodo scrape probe; Decodo quota reservation precedes the billable request. No unrelated providers or collection jobs are invoked.
- Merged PR #77 (`e7386440f7661b151f81d665cb1ef867bb17613f`): changed the quota reservation RPC to SECURITY INVOKER; service_role already has the required table privileges. Authenticated callers cannot execute the RPC.
- Applied Supabase migration `targeted_provider_health_quota` to project `evluebrvgleewebddhjl`. Verified function exists, `prosecdef=false`, service_role EXECUTE true, authenticated EXECUTE false. No quota was reserved and no provider request was sent during migration verification.
- Mainline CI for PR #76 passed: 417 tests, 417 pass, 0 fail; YAML, TypeScript, Worker build, migration bundle parity and high-severity dependency gate passed. PR #77 CI passed with the same 417/0 test result.
- Live workspace read-only checks: owner pause is false; observe/analyse/draft/internal_execute scopes enabled; external_execute enabled with mandatory approval; active approvals 0; financial actions remain hard-denied. Daily Command Briefing schedule enabled, next run 2026-12-17 06:00 UTC (07:00 Lagos). Latest scheduler heartbeat success at 2026-12-16 20:57 UTC. Telegram connection `Levistaki` enabled with notifications enabled. Apify quota enabled at 50/month and Decodo at 8,000/month; both providers remain `configured`, not yet health-verified.
- No Apify or Decodo provider request has been made yet. No collection batch has run. To perform the explicitly authorized one-shot check, dispatch only `GiGo targeted Apify and Decodo credential health check` on main from GitHub Actions: `https://github.com/StanLeeSTT/GiGo/actions/workflows/provider-targeted-health.yml`. The connected GitHub actions toolset does not expose workflow dispatch, so owner UI action is required.
- External execution policy toggle is enabled, but the runtime still does not have a complete campaign-bound approval consumption and sender activation path. No real email, publishing or outreach is operational. Financial execution stays hard-denied.
- Next priority for tomorrow: verify targeted provider workflow result; verify/deploy merged Worker changes to Cloudflare production; perform a controlled signed-in smoke test of chat, projects/tasks, research save/list, scheduler/Telegram briefing and autonomy audit; fix only blockers found. Do not promise full launch until production checks pass.


# GiGo Gmail integration checkpoint — 2026-12-23

- Created isolated branch `feat/gmail-owner-oauth` from main commit `be6384e53bdfe3853e28c652459552d4d4de4349`. No production deployment, Supabase migration, OAuth client creation, Google authorization, DNS change or email send occurred.
- Added `src/integrations/gmail.ts` with owner-authenticated Gmail OAuth connect/status/test-send/identity-confirm/disconnect routes. OAuth uses state stored hashed in Supabase, one-time 10-minute consumption, PKCE S256, offline access and exactly `https://www.googleapis.com/auth/gmail.send`. It does not request inbox read scopes.
- Refresh tokens and short-lived PKCE verifiers are encrypted using AES-256-GCM in the Worker, with additional authenticated data bound to owner ID or OAuth state. Encryption key is a Cloudflare Worker secret.
- The only implemented send action is an explicit one-time test to `thegreatmind601@gmail.com`. Gmail tests use the shared provider-neutral outbound quota in migration 0060, reserve only immediately before the Gmail API request, and finalize accepted/rejected/unknown outcomes. The rollout starts at 10 attempts per Africa/Lagos day, stages through 15 and 20, and has a hard ceiling of 30 across all providers. Campaign sending remains hard-disabled.
- Added migration `0061_gmail_owner_oauth.sql` with service-role-only OAuth state and connection tables. It depends on shared quota migration `0060_shared_outbound_quota.sql`, already merged in PR #82. Neither migration is applied to Supabase.
- Added Settings UI controls for connect, test-send, manual sender identity confirmation and disconnect. Added `tests/gmail-integration.test.mjs` and `docs/GMAIL_OWNER_CONNECTION.md`.
- Important Google limitation confirmed from current official docs: External OAuth app in Testing mode with Gmail send scope receives refresh tokens that expire after 7 days. This is unsuitable for a long-running sender. Google classifies `gmail.send` as sensitive and production verification may be required. Do not publish/submit verification until the app privacy/support/homepage/consent details are ready.
- Exact callback URI intended for Google OAuth Web client: `https://gigo.jo3.org/api/v1/integrations/gmail/callback`. It is not yet registered in Google Console; no OAuth client has been created. The code rejects the shared `workers.dev` hostname because Google policy requires using a domain GiGo owns or is authorized to use. The DNSExit-assigned `gigo.jo3.org` hostname must be verified, live on HTTPS and routed through the separately audited Pages/API proxy before OAuth setup.
- Next: inspect branch diff carefully, fix any defects, run exact-head CI (typecheck, all tests, Worker build, migration bundle parity), open a draft PR, then ask owner approval before merge/deploy/migration or Google Console changes. Once deployed and migration applied, owner can create OAuth client, add exact callback, configure secrets, connect the intended Gmail account and manually inspect the test From header.
- Do not enable campaign sending until the separate durable send worker rechecks campaign approval, contact authorization, suppression, schedule, signature, global pause and the shared daily quota (initially 10/day; hard ceiling 30) immediately before every send.


## Gmail PR #80 follow-up — 2026-12-23

- Latest code includes stricter callback-host validation for `gigo.jo3.org`; a test explicitly rejects the shared `workers.dev` host. Settings now prevents sender confirmation until a test message has actually been sent and recorded.
- Added a full OAuth callback test that verifies one-time state consumption, PKCE verifier exchange and encrypted refresh-token persistence. Latest complete test run before the final callback-host/docs refinements passed 423/423 tests, typecheck, Worker build, migration bundle parity and high-severity dependency audit. Exact-head CI is being rerun after the final refinements; do not claim it passed until the run for the current head completes.
- Current PR #80 remains draft: https://github.com/StanLeeSTT/GiGo/pull/80. No merge, deploy, migration apply, Google OAuth client creation, secret configuration, authorization or email send has occurred.
- Do not use `workers.dev` as the OAuth redirect URI. Google policy says redirect URIs must use domains the app owner owns or is authorized to use; Google production verification also requires verified domains and a public app homepage with privacy/terms information. Official policy: https://developers.google.com/identity/protocols/oauth2/policies.
- The Gmail feature branch is updated iteratively; retrieve the live PR #80 head SHA from GitHub before relying on any CI result or proceeding with review.
- Next: verify exact-head CI; review PR #80; separately complete a source-level security audit of draft PR #79 and verify control of `gigo.jo3.org`. Do not merge or deploy either PR until the owner explicitly approves. After domain readiness, apply migration 0060 (shared quota) then 0061 (Gmail OAuth), configure OAuth secrets in Cloudflare, create the Web OAuth client with the exact callback, connect the intended Gmail account, send one self-test, and manually inspect the From header. The campaign worker remains a separate review and activation gate.



## Gmail OAuth domain eligibility checkpoint — 2026-12-23

- PR #80 routing defect fixed: normal Gmail GET/POST dispatch now occurs after the OPTIONS preflight branch. Added a regression assertion that fails if Gmail dispatch is moved back inside OPTIONS.
- Exact validation run for the routing fix: GitHub Actions run `51437874896` completed successfully. YAML validation, dependency install/audit, TypeScript, Worker build, migration bundle check and full test suite all passed.
- PR #80 remains draft/open. No merge, deploy, migration 0060 application, Google OAuth client, Worker secret, Google authorization, DNS change or email send occurred.
- Critical domain eligibility finding: `gigo.jo3.org` is a DNSExit-issued subdomain under `jo3.org`, not the top-private domain. Google's OAuth brand verification requires verification of the top-private domain (e.g. for `sub.example.com`, verify `example.com`). A TXT record on only `gigo.jo3.org` is not sufficient if the owner cannot verify `jo3.org`.
- Updated `docs/GMAIL_OWNER_CONNECTION.md` to state this blocker and stop instructions to create/register the Google OAuth client against `gigo.jo3.org`. Code still temporarily pins that host and must be revised after an eligible owner-controlled domain is selected.
- Next: obtain/use a domain where the owner can verify the top-private domain in Google Search Console; then update callback host, app origin and Pages deployment plan. Do not create OAuth credentials, configure secrets, apply migration 0060, change DNS, deploy or send until the domain and separate Pages proxy are reviewed and explicitly approved.
- Official Google references: https://developers.google.com/identity/verification/authentication-verification and https://developers.google.com/identity/verification/authentication-policy-compliance.


## Shared outbound quota integration checkpoint — 2026-12-27

- PR #82 merged to main as `48d44474864f6c60f4f9d6408bb1d4ffe9e92374`. It adds the provider-neutral quota ledger and service-role reservation/finalization RPCs. Migration `0060_shared_outbound_quota.sql` is merged but NOT applied to Supabase.
- Shared policy defaults to global pause, starts at 10 attempts per Africa/Lagos day, permits only staged increases 10 → 15 → 20 → 30, and never exceeds 30 across Gmail, Brevo and Resend. Rejected and uncertain provider outcomes remain counted.
- Gmail PR #80 now uses `gigo_reserve_outbound_attempt` and `gigo_record_outbound_attempt_result`. It refreshes the token before reserving, reserves immediately before Gmail API send, records accepted/rejected/unknown outcomes, and never automatically retries uncertain sends.
- Removed the Gmail-only quota table and RPC. Gmail OAuth migration is now `0061_gmail_owner_oauth.sql` and must follow migration 0060.
- PR #80 remains draft. The DNSExit `gigo.jo3.org` top-private-domain ownership/Google OAuth verification blocker remains unresolved. No OAuth client, Gmail secrets, authorization, migration application, deployment or email send has occurred.
- Do not merge or activate Gmail against `gigo.jo3.org` until an eligible owner-controlled domain is selected and the callback/app origin are revised and reviewed.


## PR #93 CI failure and correction — 2026-12-28

- Exact-head CI initially failed two parity tests because the new `jobs_get` read-only tool had no entry in `src/assistant/autonomy.ts` `TOOL_ACTIONS`; classification returned `unknown` and violated fail-closed tool classification tests. TypeScript typecheck/build passed; the test suites failed (444/446 tests in the broad suite, with the same two failures in both workflows).
- Corrected by classifying `jobs_get` as `observe`, matching its read-only owner-scoped database lookup. This is a source-only correction on the PR branch; re-run both required workflows against the new exact head before considering merge.
- No production deployment, database write, migration, provider activation, secret change or email send occurred.


## 2026-12-28 — Daily briefing fix merged; consolidated workspace snapshot in progress

- PR #93 merged after the exact latest head `c740b3d2c4722eebcfc2f5873f92e3bb8a57eecf` passed both GitHub Actions typecheck workflows and the Cloudflare Workers preview build. Squash merge commit: `832c859ee7db184f84da01ca3c625c1b475f14ef`. This merges source changes only; production deployment and live chat verification remain separate checks.
- PR #93 delivers owner-scoped read-only `jobs_get`, keeps `jobs_list` concise, excludes the current daily briefing job from its own recent-job context, and instructs GiGo to retrieve the newest completed daily briefing's saved report by exact job ID.
- Root cause of the earlier CI failure was missing `jobs_get: observe` classification in `src/assistant/autonomy.ts`; corrected on PR branch before merge.
- New branch `feat/owner-workspace-snapshot` adds a proposed read-only `workspace_snapshot` assistant tool. It queries core owner-scoped modules in parallel (projects, tasks, jobs, research, products, partners, leads, offers, outreach, marketing, creative and customer cases), derives learning plans from Learning-prefixed projects, limits each module to 40 most recently updated rows, and reports per-module failures and possible truncation. It does not mutate records or infer that empty modules are inactive.
- Workspace briefing playbook now directs GiGo to use the consolidated snapshot first, then drill into a module-specific list only when the snapshot reports a read failure, truncation or missing detail; integration readiness remains a separate safe read.
- The tool explicitly warns that test/demo classification requires evidence; do not label substantive research questions as test records solely based on title or age. Never archive/delete records without owner direction.
- Tests added for registry/runtime parity, read-only classification, module coverage, partial failures/truncation and briefing playbook. CI has not yet run on this feature branch. Do not merge until exact-head CI and Cloudflare preview build pass.
- No production rows changed, no migration applied, no deployment triggered, no provider/secret changes and no external messages sent.
- Next: open PR for workspace snapshot; inspect exact-head CI results and fix failures; after merge, verify Cloudflare production deployment and test "What is today's briefing?" plus a full unfinished-work report in production. Check that the saved report is returned and that modules are not omitted silently. Then proceed to durable internal workflow engine design/implementation.


## PR #94 CI correction — 2026-12-28

- First CI attempt on PR #94: TypeScript typecheck, build and DB bundle check passed. One new test failed because it looked for `workspace_snapshot: "observe"` in `runtime.ts`, while tool classifications are correctly maintained in `src/assistant/autonomy.ts`.
- Corrected the test to read/assert the autonomy map directly. No runtime code change was needed for this failure.
- New head must complete fresh exact-head test/typecheck and Cloudflare preview checks before merge. Earlier failed CI run is superseded by the new head; do not treat it as current validation.


## PR #94 merged — consolidated workspace snapshot — 2026-12-28

- PR #94 merged after both exact-head workflows (`GiGo checks` and `TypeScript typecheck`) passed on head `c519e5f175bf724aa9e771d6dafa84f31207bc2b`.
- Squash merge commit: `0574ad4fbb9c28bbd1d2b63adc4d0b5642e860ce`.
- The snapshot tool is now on main: read-only owner-scoped parallel reads for projects, tasks, jobs, research, products, partners, leads, offers, outreach, marketing, creative and customer support; Learning plans are derived from Learning-prefixed projects. Each module returns its own status, up to 40 records and possible truncation flag. Errors are isolated by module. No deletion/archive or automatic test-vs-business classification occurs.
- Workspace briefing playbook directs the assistant to call `workspace_snapshot` first and drill into individual list tools only for failed/truncated modules or deeper detail; integration readiness is checked separately.
- PR #94 post-merge CI on merge commit is still running as of this note. The feature branch exact-head CI passed; wait for post-merge check before declaring the main build fully green.
- Cloudflare production deployment and live production verification of PR #93/#94 are not yet confirmed. Do not tell the owner that the tools are live until production version/traffic is verified. No DB migration or production data change was made.
- Next: confirm post-merge CI; verify Cloudflare production deploy at 100% traffic; test saved daily briefing retrieval and consolidated unfinished-work report in production; then proceed with durable internal workflow engine and checkpoint/idempotency design.


## Post-merge verification update — 2026-12-28

- PR #94 merge commit `0574ad4fbb9c28bbd1d2b63adc4d0b5642e860ce` is on main. Post-merge `GiGo checks` workflow run `52245181026` completed successfully after the docs handoff update. The feature PR's exact-head `GiGo checks` and `TypeScript typecheck` also both passed.
- This verifies repository CI, not Cloudflare production rollout or live Supabase runtime behavior. Production deployment/version and the two user-facing assistant tests remain unverified.


## Workflow plan validation foundation — 2026-12-28

- New branch: `feat/workflow-plan-validation-core`.
- Added `src/operations/workflow-plan.ts`: version-1 bounded workflow plan validation (1–20 steps), action allowlist via caller-supplied current classifier, unique step IDs/idempotency keys, dependency validation, cycle detection, topological order, dependency-ready selector and workflow-scoped idempotency key helper.
- Added `tests/workflow-plan.test.mjs` for positive ordering and fail-closed/graph/idempotency cases; added `docs/WORKFLOW_ENGINE.md` with the production boundary and next stages.
- This is a pure deterministic foundation only. It is not yet a persisted workflow runner: no DB rows, atomic claims/leases, execution, retries, checkpoint recovery, output verification or UI. Do not describe it as complete workflow execution.
- No database migration added/applied; no production data, secrets, providers, email or external actions changed.
- Current main SHA before branch work: `f1251b6619cd94d2f88b5fb1a386d05e2973ba22`; exact-main CI run `52245313852` passed. Owner's Cloudflare screenshot showed production active deployment `49708e79` at 100%, while newer deployment versions were still building/ready. Confirm active production version before claiming PR #93/#94 code is live.
- Next: inspect exact-head PR CI; fix all failures; merge only after successful checks. Then implement persistence schema + atomic claim/lease/recovery with owner isolation and idempotency, then a bounded internal-only executor that re-authorizes each registered tool at execution time and verifies persisted results. Add Operations Centre progress/history. External email/partner contact/publishing/account changes remain outside the first runner; financial execution stays hard-denied.


## PR #95 merged and PR #96 storage work — 2026-12-28

- PR #95 (workflow plan validation core) merged as `beee696cf27351cce2330457e3d972a803795e78`. Exact-head `GiGo checks` run `52246198586` and `TypeScript typecheck` run `52246198596` passed. Post-merge `GiGo checks` run `52246306327` passed. A Workers Builds check passed but its link was a branch preview, not proof of production activation.
- PR #95 adds `src/operations/workflow-plan.ts`: versioned 1–20 step validation, action classification denylist, unique IDs/idempotency keys, dependency graph validation/cycle detection, topological order and ready-step selection. It is a pure plan validator, not an executor.
- PR #96 branch: `feat/durable-workflow-storage`. It adds standalone migration `0063_durable_workflows.sql` for owner-scoped workflow/step persistence, RLS, service-role-only table writes and two narrow RPCs:
  - `gigo_claim_workflow_step`: atomically claims one ready step with `FOR UPDATE SKIP LOCKED`, bounded lease, random fencing token, dependency ordering, expiry recovery and bounded attempts.
  - `gigo_finish_workflow_step`: requires the current unexpired lease token; bounded complete/retry/fail/block transitions and workflow terminal-state updates.
- Test file: `tests/durable-workflow-store.test.mjs`; docs: `docs/WORKFLOW_ENGINE.md`. Migration 0063 is intentionally standalone, not applied, and not included in the historical baseline bundle (which currently covers canonical migrations 0010–0056 plus timestamped security/performance migrations).
- Important boundary: this PR is storage/claim concurrency only. No Worker executor yet creates rows or invokes the RPCs. Next: run exact-head CI, review/fix SQL and test failures, merge only if all checks pass. Then wire validated plans into owner-authenticated create/list/read endpoints, a bounded Worker executor, live policy reauthorization before every tool, lease-fenced result persistence and post-action verification. Add pause/resume/cancel and Operations Centre UI. Keep all external actions outside the first runner; financial execution remains hard-denied.
- No migration applied, no production DB changes, no workflow queued or executed, no secret/provider changes and no outbound email.
- Current main at start of PR #96 work: `beee696cf27351cce2330457e3d972a803795e78`; post-merge CI passed. Owner-provided Cloudflare dashboard previously showed active production version `49708e79` at 100%; do not claim later code is active until the active production version is explicitly confirmed.


## PR #96 merged — durable workflow storage — 2026-12-28

- PR #96 merged as `66d399af4de7918be802455ac11228b2449b74e2`. Exact-head `GiGo checks` run `52247255021` and `TypeScript typecheck` run `52247255000` passed; post-merge `GiGo checks` run `52247346992` passed.
- Migration `0063_durable_workflows.sql` adds owner-scoped `workflows` and `workflow_steps`, composite tenant FK, read-only owner RLS, service-role-only writes, internal-only action class constraints, unique idempotency keys, atomic dependency-aware SKIP LOCKED claims, expiring lease tokens and lease-fenced finish/retry/fail/block RPC.
- RPCs use SECURITY INVOKER and explicit function grants; service role has the required table grants and RLS bypass. RLS uses `(select auth.uid())`.
- Migration 0063 is committed but not applied. No production schema changed and no workflow executed.
- Current main SHA at start of next slice: `66d399af4de7918be802455ac11228b2449b74e2`.
- Next branch `feat/workflow-create-and-execution`: build authenticated owner create/list/read flow using atomic DB RPC with strict plan validation; add bounded internal-only workflow executor, current policy reauthorization before each step, audit before execution, persist evidence/results using lease-fenced finish. Begin with read-only workspace tools plus analysis/summarization; no external messaging or financial actions. Add interruption/replay, duplicate claim, owner isolation, paused-policy, stale lease, missing migration and result-verification tests. Add Operations Centre progress after worker behavior is verified.
- Do not apply migration 0063 or deploy new runtime behavior without explicit owner approval. Financial execution remains hard-denied.


## PR #97 in progress — workflow create/read tools — 2026-12-28

- Branch `feat/workflow-create-and-execution` / PR #97 pending exact-head CI.
- Added migration `0064_owner_workflow_creation.sql` with atomic owner-authenticated `gigo_create_workflow`. It derives owner from auth.uid(), validates 1–20 step version-1 plan, strict keys, action allowlist, unique IDs/idempotency keys, dependencies and cycle detection; inserts parent and steps in one transaction. Idempotency replay returns the existing workflow only if submitted name, description and plan match.
- Function uses SECURITY DEFINER only to insert into server-write-only tables; search_path is empty, owner is bound to auth.uid(), EXECUTE is revoked from PUBLIC/anon/service_role and granted only to authenticated. Review against Supabase security docs/advisors before applying migration.
- Added assistant runtime tools `workflows_create/list/get`, registry/autonomy entries and tests. Create is limited to read-only workspace actions with empty input objects. It saves a plan only and explicitly returns `plan_saved_not_executing`. No executor exists yet.
- Migration 0064 is committed on branch but not applied. No production DB/schema changes, no workflow created, no external/financial action.
- Next: exact-head CI, merge only if all checks pass. Then add worker: atomic claim, re-read current owner pause/policy per step, audit decision before running, bounded read-only adapters, save results/evidence through current lease token, verify, and only then complete. Add pause/resume/cancel and UI after the worker is proven. Keep external actions and financial execution denied.


## PR #97 merged — workflow plan creation/read tools — 2026-12-28

- PR #97 merged as `99b3168c4936170cbf40c5950532e443cb6a3095`. Exact-head `GiGo checks` run `52247997268` and `TypeScript typecheck` run `52247997222` passed.
- Migration `0064_owner_workflow_creation.sql` adds owner-authenticated `gigo_create_workflow`. It binds to auth.uid(), uses SECURITY DEFINER with empty search_path, revokes execute from PUBLIC/anon/service_role and grants only authenticated; validates bounded versioned plans, read-only action allowlist, unique IDs/idempotency, dependency references and cycles; inserts parent and steps atomically.
- Assistant tools `workflows_create`, `workflows_list`, `workflows_get` are registered and classified. Creation supports read-only workspace actions only and explicitly reports `plan_saved_not_executing`. Migration 0064 is committed but NOT applied; no workflow executor is wired yet.
- Current main SHA at next slice start: `99b3168c4936170cbf40c5950532e443cb6a3095`.
- Next branch `feat/workflow-readonly-executor`: build a bounded scheduled runner using 0063 claim/finish RPCs. Re-read `autonomy_control_state` and relevant `autonomy_policies` for every step; reject paused/missing/disabled/approval-required policies; write audit decision before execution; allow only read-only actions (`projects_list`, `tasks_list`, `research_list`, `products_list`, `partners_list`, `leads_list`, `offers_list`, `workspace_snapshot`); persist bounded results/evidence with current lease token; mark complete only after result validation. Add interruption, stale lease, policy pause, owner isolation, duplicate claim and unavailable migration tests. Do not allow draft/internal_execute until idempotent write adapters and transactional side-effect records exist. Add UI only after runner behavior is verified.


## PR #98 in progress — gated read-only workflow executor — 2026-12-28

- Branch `feat/workflow-readonly-executor`; PR #98 pending exact-head CI.
- New module `src/operations/workflow-worker.ts` executes at most one leased step per scheduler tick. It uses 0063 atomic claim/finish RPCs; rechecks owner pause state and observe policy for every step; requires a persisted autonomy audit decision before any data read; rejects unknown action, non-observe action class and non-empty input; owner-filters all table reads; bounds result payloads; stores SHA-256 evidence; and finalizes only with the current lease token. No AI provider calls or business-data writes.
- Supported actions: `projects_list`, `tasks_list`, `research_list`, `products_list`, `partners_list`, `leads_list`, `offers_list`, `workspace_snapshot`. Workspace snapshot includes outreach campaign status only and derives Learning-prefixed projects from Projects. Per-module availability/truncation is explicit.
- Migration `0065_pause_aware_workflow_claims.sql` replaces claim RPC to skip paused owners and owners without enabled, non-approval observe policy; Worker rechecks policy after claim. Migration sequence 0063, 0064, 0065. None applied.
- Scheduler integration is fail-closed: `WORKFLOW_EXECUTOR_ENABLED` defaults to explicit `false` in production Wrangler config. No production enablement, no workflow run, no outbound emails, no financial execution.
- Tests added for pause/observe policy, audit-before-read, owner isolation, unsupported action, altered action class/input, stale lease, bounded/default-off configuration and SQL claim guards. Exact-head CI for latest branch SHA pending.
- Next after PR review: only after owner approval, apply migrations 0063–0065 in order; separately enable the flag; run a controlled read-only workflow and verify persisted status/result/evidence and audit trail. Then build pause/resume/cancel and Operations Centre workflow progress UI. Keep draft/internal_execute/external/financial actions excluded until idempotent write adapters and separate approvals exist.


## Current checkpoint — 2026-12-28

### Merged and production database
- PR #98 merged: `c7945bdea84f1d5e726d836a820e2c2b52f91a18`; exact-head checks passed.
- Supabase project `evluebrvgleewebddhjl`: applied migrations 0063, 0064, 0065 in order. History versions: `20261228094702`, `20261228094705`, `20261228094706`.
- Verified `workflows` and `workflow_steps` tables, three workflow RPCs, and RLS on both tables.
- `WORKFLOW_EXECUTOR_ENABLED=false` remains in production Wrangler config. Do not enable without separate explicit owner approval and a controlled read-only test. No workflow execution, emails, external messages or financial actions.

### In progress — PR #99
- Branch `feat/workflow-lifecycle-controls`, PR #99.
- Adds authenticated `GET/PATCH /api/v1/operations/workflows`, owner-only pause/resume/cancel UI and step progress.
- Migration `0066_workflow_owner_controls.sql` defines owner-bound audited transitions. Resume rejects terminal/failed/blocked plans. Cancel marks pending steps cancelled and keeps already-processing read-only steps visible. Pause prevents future claims; in-flight work may finish.
- Exact-head `GiGo checks` push run `52269812917` passed; exact-head `TypeScript typecheck` run `52269816378` passed; PR check run `52269816331` and Cloudflare preview build are still being finalized at this checkpoint.
- Migration 0066 is not applied and requires separate owner approval. Keep PR #99 open until owner authorizes it and the function's grants/audit behavior are verified.
- Supabase advisor noted `workflow_steps(workflow_id,user_id)` composite FK index absence; PR #99 adds the index.
- Unrelated PR #67 SearXNG YAML repair is still open but currently not mergeable against main; rebase/review before merging. PR #79 custom-domain Pages bridge is draft and remains blocked on verified owner-controlled domain/activation; do not merge or change DNS.

- PR #99 latest head `7f553274166c5f108e6feb2080cf0267df5dc4e4` is clean/mergeable; exact-head `GiGo checks` run `52270241012` and `TypeScript typecheck` run `52270240982` passed. Hold merge pending separate approval for migration 0066; 0063–0065 are already applied.

- PR #99 latest head `169fec4379ba492853330275b45e9551ef82fac1`; exact-head `GiGo checks` run `52270479093` and `TypeScript typecheck` run `52270479109` passed. PR #99 is open/clean. Hold merge pending separate owner approval for migration 0066; migrations 0063–0065 are already applied.


## 2026-12-28 — production lifecycle controls and executor enablement
- PR #99 merged to `main` as `3175679adc88ae56e2d09528d185593f62a6dff2`; owner workflow list/progress and pause/resume/cancel controls are now merged.
- Applied Supabase production migration `0066_workflow_owner_controls` to project `evluebrvgleewebddhjl`; history version `20261228095945`. Verified `gigo_control_workflow(uuid,text)` is SECURITY DEFINER and executable by `authenticated` only; `anon` and `service_role` execution denied. Composite workflow-step index exists.
- User explicitly authorized enabling the scheduled read-only workflow executor. `wrangler.toml` now sets `WORKFLOW_EXECUTOR_ENABLED = "true"` in commit `85ed0d818395e23f9cd5c1a18a1b7a14fe131ad8`. GitHub push CI was still running at checkpoint; Cloudflare production deployment and first successful workflow tick were not yet independently verified.
- Safety boundary: one allowlisted read-only step per cron tick; owner pause and `observe` policy checked before data read; audit event before owner-scoped reads; lease-token finalization. No AI provider calls, writes/drafts, external messages, publishing, account changes or financial execution. No emails/messages/financial actions were executed.
- Next: verify CI on `85ed0d8`; verify Cloudflare production deployment for that exact commit; verify scheduler heartbeat and one safe read-only workflow tick (only if a queued plan exists and owner policy allows it); then update docs with observed result. If deployment is not visible, do not claim runtime activation.


### Activation verification follow-up (2026-12-28)
- Cloudflare production Worker `gigo-api` build for commit `85ed0d818395e23f9cd5c1a18a1b7a14fe131ad8` succeeded; deployed Version ID `2c46846e-9a2d-4a79-858f-5d86453f5974`. That deployed commit sets `WORKFLOW_EXECUTOR_ENABLED="true"`.
- A post-deploy Supabase heartbeat was observed at `2026-12-28 10:01:35.670 UTC`, with `last_outcome=success` and no error code. The scheduled runtime is active.
- No workflows were queued during the verification query; therefore no workflow step or workflow execution audit event occurred. The executor is enabled and idle until an eligible workflow is queued and the owner's live observe policy allows it.
- `GiGo checks` and `typecheck` passed on follow-up commit `a3e9dfce8fabc4fa0b8d9dbbbf274fa68bc30182` after updating the test to match the explicitly approved enabled state.
- No emails, external messages, publishing or financial actions were executed.


## 2026-12-28 — Live AI Workspace (in progress)
User wants GiGo AI to show a live visual representation of the module/page and tool call while GiGo works, and wants the whole website to become more professional and less text-heavy.

### Implemented on branch
- Branch: feat/live-ai-workspace.
- Added POST /api/v1/assistant/chat/stream (authenticated SSE) and progress callbacks in src/assistant/runtime.ts. Events reflect real tool start/finish/skip states; UI telemetry failures are swallowed and cannot interrupt tool execution.
- Updated public/assistant.html, public/assistant.js and public/styles.css: compact AI command workspace, live module map, same-origin sandboxed iframe module preview, real-time tool activity list, responsive chat/execution split.
- Added tests/assistant-live-workspace.test.mjs and docs/LIVE_AI_WORKSPACE.md.
- No tool arguments, tool result payloads, secrets or credentials are streamed. Existing durable autonomy policy/audit path is preserved.
- Known limitations: event stream is per request, not persisted independently; module mapping is currently based on tool-name patterns. The iframe shows the module UI as context, not a claim that backend tools operate the browser.
- CI caught TypeScript references to missing Row/isObject in index.ts; fixed in commit 5c732f86149aa26b410dbd0f2db8d55bc8ed1f0d. Recheck the latest branch head after the final iframe/test/doc commits before PR merge.
- Do not merge/deploy until exact-head typecheck, build, database bundle check and tests pass.

### Next steps
1. Poll CI for the latest feat/live-ai-workspace head; fix any failures.
2. Open PR after checks pass; do not merge/deploy without reviewing the preview and stream behavior.
3. Continue with a module-by-module UX audit and redesign: concise page titles/subtitles, key metrics/actions first, compact cards, progressive disclosure for long explanatory text, cleaner forms/empty states, consistent spacing/typography, desktop/mobile review. Preserve operational evidence and safety disclosures behind expandable details rather than deleting them.
4. Consider a durable owner-scoped execution event feed with bounded retention after the streaming MVP is reviewed.


### First site-wide content audit
A first-pass HTML text sample (scripts/styles/markup excluded) showed Settings 4,709 chars / 22 paragraphs / 15 headings; Research 3,846 / 15 / 16; Outreach 2,116 / 8 / 8; Operations 1,971 / 8 / 7; Analytics 1,716 / 13 / 5; Overview 1,436 / 13 / 9. All six sampled pages had zero details/disclosure elements. Treat as a content-density signal, not a visual audit. Start the site-wide redesign with Settings and Research; prioritize information hierarchy, concise summaries, key actions and metrics, compact cards, and expandable secondary explanations. Preserve important operational evidence and safety warnings.

### CI regression fixes
An earlier full CI run passed typecheck, build and DB bundle check but failed two tests due to the compact assistant page changing expected voice limitation copy and stream timeout/recovery behavior. The latest branch updates restore the expected voice disclosure and bounded AbortSignal.timeout(180000) behavior plus clear uncertain-completion wording. Verify full tests on the latest head before marking PR #100 ready.


### Live AI workspace verification checkpoint
- Source commit 4847c5bb680f46472e07ee693cfa46b047e97e91 passed typecheck, Worker dry-run build, DB bundle check, full npm test and high-severity dependency audit gate.
- Cloudflare Workers preview deployed: https://2780d08b-gigo-api.thegreatmind601.workers.dev. Preview only; no production deploy. PR #100 remains draft.
- Preview is owner-authenticated; no authenticated manual visual inspection was performed. Do not claim that the page was visually walked through; only preview deployment is confirmed.
- Site content-density sample: Settings 4,709 chars / 22 paragraphs / 15 headings; Research 3,846 / 15 / 16; Outreach 2,116 / 8 / 8; Operations 1,971 / 8 / 7; Analytics 1,716 / 13 / 5; Overview 1,436 / 13 / 9. None used details/disclosure elements. Begin next UX pass with Settings and Research.
- PR #100 is not merged or deployed to production. Continue site-wide redesign as separate focused work after owner review.

## Live AI workspace merge and read-only workflow verification — 2026-12-28

- PR #100 (live AI command workspace) was squash-merged to main as `d44e368a2024f4c7cb3140c739958d7b325384f6`. Exact PR head `82f80ce33d09cca623d6be091ae693512dfce665` had successful typecheck and full GiGo checks before merge. This merge does not itself prove a production Worker deployment; production rollout has not yet been independently verified.
- A post-merge source audit found `wrangler.toml` declared `WORKFLOW_EXECUTOR_ENABLED = "true"`, conflicting with the standing safety boundary to keep the executor disabled until the owner explicitly approves a bounded read-only execution. PR #101 (`fix/keep-workflow-executor-disabled`) changes the default to `false` and updates the regression assertion accordingly. Exact-head CI for PR #101 is pending/in progress; do not merge or deploy until both workflows pass.
- Read-only inspection of production Supabase project `evluebrvgleewebddhjl` confirms workflow migrations 0063–0066 are recorded as applied. The owner `observe` policy is enabled with `require_approval=false`; autonomy control is not paused. No workflow rows currently exist.
- The production scheduler heartbeat is recent and reports `success`, but its counters show zero workflow claims/completions. A heartbeat is not proof of workflow execution.
- The workflow worker is deliberately restricted to read-only allowlisted actions (including `workspace_snapshot`), requires empty inputs, rechecks live pause/observe policy, writes an autonomy audit record before data access, hashes bounded results and lease-fences completion. The owner-authenticated assistant tool `workflows_create` can save a plan; creation does not itself execute it.
- No workflow has been created or run yet. Creating it requires an authenticated owner session through GiGo; no owner session token is available to this development connection, so do not bypass the owner-authenticated RPC with a service-role or SQL impersonation. Production Worker deployment/flag state also needs authoritative Cloudflare verification before observing the first scheduled tick.
- Next: finish PR #101 exact-head CI; merge only after checks pass; deploy through the configured Cloudflare path while preserving `WORKFLOW_EXECUTOR_ENABLED=false` by default; verify production version/config. Then use the owner's authenticated GiGo assistant to create one small workflow with a single `workspace_snapshot` step and empty input. Explicitly enable the executor only for this bounded test, observe its scheduled claim and completed persisted result in Operations Centre, then disable it again. Confirm workflow and step statuses, result evidence/hash, audit event and scheduler counters. No email, external messaging, publishing or financial action is in scope.

## Controlled workflow creation — 2026-12-29

- Owner successfully saved the single-step workflow through the authenticated GiGo AI Assistant after two transient `Failed to fetch` responses. Supabase confirms the durable record: workflow `bee5d3b3-de77-4624-a492-46a91fe7d0e7`, name `Read-only scheduler lifecycle check`, status `queued`, plan version 1, exactly one step `read-projects` → `projects_list`, empty input, idempotency key `readonly-projects-check-v1`.
- Supabase step row `fd0e63b1-8422-4166-a983-95a1abd58cc2` remains `pending`, attempt_count 0, with no started_at/finished_at, empty result/evidence and no error. This confirms the plan is saved but no step has executed.
- Scheduler heartbeat continues to report success, but dispatched_jobs, claimed_jobs, completed_jobs, retried_jobs and failed_jobs are all 0. There are no workflow-targeted autonomy audit events or operation events yet. Do not confuse heartbeat success or the AI response's `LIVE EXECUTION COMPLETE` display with workflow-step completion; the former describes the assistant response/tool call, not the scheduled workflow step.
- Main `wrangler.toml` default remains `WORKFLOW_EXECUTOR_ENABLED = "false"`. The AI assistant's `queued_worker_disabled` result confirms the live environment observed the executor as disabled at creation time. The safe next action is a temporary, explicitly bounded enablement for this one allowlisted read-only step only, followed by immediate disablement after persisted completion. No Cloudflare management connector is available in this session to toggle that Worker variable directly; use Cloudflare dashboard controls, then recheck the database on the next scheduler tick.
- PR #101 was merged as `e8356188c95614a7a714399987cc0ad030d05a99`; the exact merged commit's GitHub typecheck/full GiGo checks and Cloudflare production build check completed successfully. This is build/deploy pipeline evidence; independently verify the live Worker revision/traffic in Cloudflare before claiming production serving state.
- No external messages, emails, publishing or financial actions were performed.


## 2026-12-29 — read-only scheduler lifecycle test completed and executor reportedly disabled

- Owner reports they restored Cloudflare `gigo-api` `WORKFLOW_EXECUTOR_ENABLED` to `false` and deployed. The current session has no Cloudflare management connector, so this is owner-reported dashboard state and not independently verified against the deployed Worker configuration/version.
- Production Supabase independently confirms workflow `bee5d3b3-de77-4624-a492-46a91fe7d0e7` is `completed`. Its only step, `read-projects` → `projects_list` with empty input, is `completed`; attempt_count=1, last_error=null, result count=2, possibly_truncated=false, and persisted SHA-256 `c22eacd5cf1b7e08dfa84898ac14d57906c1c2d2ba1e5e08107f4f1214f9b23c`.
- Autonomy audit row `8b83d0fa-6abd-43cb-b9bc-9f8541d47cb5` confirms an `allowed` `observe` decision with reason `CURRENT_OBSERVE_POLICY_ALLOWED`, before the read, tied to step attempt 1.
- Later scheduler heartbeat at 2026-12-29 10:55:34 UTC reported success/no error. Its dispatch/claim/completion/retry/failure counters were all zero at that later heartbeat; this is consistent with no remaining queued test work, but does not prove the Cloudflare variable value.
- Test scope remained strictly read-only. No email, external message, publishing, business write or financial action occurred.
- Keep `WORKFLOW_EXECUTOR_ENABLED=false` as the code/config default. Before any future test, require explicit scope and temporarily enable only for that test, then disable immediately. If needed, ask the owner for a Cloudflare screenshot/version detail to independently reconcile the deployed variable.
- Next engineering priority after this lifecycle milestone: begin the focused professional UX pass, starting with Settings and Research, preserving audit/safety details while reducing content density. Do not claim visual QA until an authenticated browser walkthrough is performed.


## 2026-12-29 — Settings UX redesign (PR #102)

- Branch `feat/settings-ux-redesign`; PR #102: https://github.com/StanLeeSTT/GiGo/pull/102.
- `public/settings.html`: clear section anchors/navigation for identity & email, autonomy & safety, integrations, AI providers, collection quotas and Telegram. Secondary audit/approval history and advanced provider-pool example are in native `details` disclosures. Existing IDs required by `public/settings.js` remain in place.
- `public/styles.css`: scoped responsive styling for section panels, sticky navigation, compact sub-sections, accessible disclosure summaries and keyboard focus. No runtime/API/backend changes.
- Exact head `de1b844fc642f81ac80a7269cac9c61a76a2d829`: full GiGo checks passed on runs 52506339211 (push) and 52506351662 (PR); TypeScript typecheck passed on run 52506351665. PR #102 remains open/not merged. No authenticated browser visual QA has been performed.
- No production deployment, settings mutation, provider/secret/quota changes, emails or external actions occurred.
- Next: complete review and merge after approval; only then consider production deployment and verify the actual serving version. Proceed to a separate Research UX pass after Settings.


## 2026-12-29 — Settings UX redesign merged

- PR #102 merged to `main` as `cc7aa1585bce3e71b53082811bbca11730113be4`.
- Updated `public/settings.html` and `public/styles.css`: section navigation and panels for identity/email, autonomy/safety, integration readiness, AI providers, collection quotas and Telegram; secondary audit, approvals and advanced provider-pool format are placed in native accessible disclosures. Existing Settings JS IDs and behavior are preserved.
- Exact merged head `e2707bce24f44433a054d7809e7270192a5c8523`: full GiGo checks run 52506505431 and TypeScript typecheck run 52506509827 passed. Earlier corrected head also passed 52506339211/52506351662/52506351665.
- No production deployment or authenticated browser visual QA has been performed. The merge is not evidence that the production Worker serves this UI yet.
- Next: begin a focused Research UX redesign with a clear research brief/collection entry point, a compact saved-brief list and progressively disclosed evidence/review tooling. Preserve all research forms, data IDs, evidence provenance and safe-collection constraints. Run exact-head CI, then verify deployment separately if authorised.


## 2026-12-29 — Research UX redesign (PR #103 in review)

- Branch `feat/research-ux-redesign`; PR #103: https://github.com/StanLeeSTT/GiGo/pull/103.
- `public/research.html`: navigation anchors for New brief, Saved briefs and Web collection; clearer entry path through brief creation and saved work; optional Maxun section and secondary private documents, exact evidence passages, claims/evidence links and saved source/opportunity registers moved into native disclosures.
- `public/styles.css`: scoped responsive Research panels, sticky navigation, disclosure styling and keyboard focus states.
- Preserved all IDs used by research.js. Static check: 36 unique selector IDs present; div/section/details/nav/form tag counts balanced. No backend/API/schema changes and no collection/provider/external action started.
- Exact-head CI for PR #103 is pending at this checkpoint; no authenticated browser visual QA or production deployment performed.
- Next: confirm exact-head GiGo checks and TypeScript typecheck. Review the markup, then merge only when checks pass. Do not claim production rollout until the serving Worker revision is verified.


## 2026-12-29 — Research UX redesign merged

- PR #103 merged to `main` as `97ebc4573cf9fa97c4c039110b4e8b7d4f808a1c`.
- Research page now has anchored navigation and clear sections for new brief, saved briefs and web collection. Optional Maxun robot service and secondary private documents, exact evidence passages, claim/evidence links and saved source/opportunity registers are progressively disclosed. Existing research.js IDs/handlers remain intact.
- Static validation: 36 unique JS selector IDs are present in research.html; div/section/details/nav/form tag counts balanced.
- Exact merged head `9ed7182754f2c19dc41121faa0bb933808d2a40f`: GiGo checks runs 52507031269 (push) and 52507035634 (PR) passed; TypeScript typecheck run 52507035666 passed.
- Settings UX PR #102 is also merged as `cc7aa1585bce3e71b53082811bbca11730113be4`; checks 52506505431 and 52506509827 passed.
- No authenticated browser visual QA or production Worker rollout has been independently verified for either page. Do not say the UI is live based only on merge/CI. No collection jobs, provider changes, email, external messaging, publishing or financial actions were performed.
- Next: request/perform an authenticated visual walkthrough on a confirmed preview revision, refine based on actual rendered behavior, then independently verify production deployment if authorised.


## 2026-12-29 — Site-wide motion and disclosure foundation (PR preparation)

- Started branch `feat/sitewide-motion-disclosure` from the verified main head `5f5bb89d34ceb595b258c1d16fdeaa8ec909cb3f`.
- Added a shared motion layer in `public/styles.css`: brief page entrance transitions, subtle navigation/button/card feedback, consistent keyboard focus indication and animated expansion for native disclosures.
- Added a `prefers-reduced-motion: reduce` override so motion is removed for users who request it. No content or safety guidance is hidden by this CSS; detailed copy should be placed inside a relevant closed-by-default disclosure only after reviewing its context and runtime dependencies.
- Added `tests/sitewide-motion-disclosure.test.mjs` to assert the motion, reduced-motion and focus foundations.
- Commits: `0ca102a146171bcbbd4ad6b04a797aa90ffa1299` (CSS), `4da9a98f10de01b988a7ef688e55ea741cc7b27a` (test).
- Not yet CI-verified, PR not opened, not merged or deployed. No authenticated visual QA has been performed. No backend, AI runtime, provider, database, secret, autonomy, email or external-action behavior changed.
- Current main remains `5f5bb89d34ceb595b258c1d16fdeaa8ec909cb3f`; open PR #79 (Cloudflare Pages domain preparation) remains separate and unmerged.
- Next: run exact-head GiGo checks and TypeScript typecheck; fix any issues; then continue page-by-page content audit and progressive disclosure. Preserve concise primary actions/status, keep long secondary explanations collapsed until opened, and show warnings inline only when the relevant condition actually applies. Follow with authenticated preview QA and reduced-motion/mobile checks before any production rollout.


## 2026-12-29 — Contextual module notices (PR preparation)

- Started `feat/contextual-module-notices` from the post-PR-104 main line.
- Converted long, always-visible explanatory notices into native, closed-by-default disclosures on Marketing, Outreach, Commerce, Creative Studio, Customers and Analytics. Each keeps a concise operational constraint visible in its summary while preserving the complete explanatory text behind explicit user interaction.
- Preserved the core boundaries: no publishing or campaign sending from Marketing; Outreach remains preparation-only and recipient authorization/audience registration requirements remain stated; financial execution remains disabled; image generation remains free-only with no paid fallback; customer support remains internal-only; Analytics remains evidence-based and explicitly not accounting/ROI.
- Left Operations Centre's scheduler heartbeat notice untouched because its status is live and condition-dependent; a degraded or missing heartbeat must remain visible when detected. Also left hidden Whop setup guidance and event-driven status regions untouched.
- Added `tests/contextual-module-notices.test.mjs` for the disclosure and policy-preservation behaviour.
- PR #105 passed exact-head full CI and was squash-merged as `7b4e38e5279f8410d2debd05386e3d97da03c327`. The owner subsequently supplied Cloudflare dashboard evidence showing deployment `d69b6188` for PR #105 at 100% traffic and 0% errors, confirming #105 is active in production. No runtime, API, database, AI provider, quota, secret, autonomy, email or external-action behaviour changed.
- Next: run full exact-head CI; fix any failure; merge only after green. Then audit remaining module descriptions and implement event-triggered notices where the code exposes reliable state. Authenticated visual QA remains necessary.


## 2026-12-29 — AI context retrieval precision hardening (merged)

- Started isolated branch `fix/assistant-context-token-matching` from main after PR #105 merged.
- Audit found substring-based lexical matching could treat short terms as matches inside unrelated words (for example, `art` inside `marketing`). Memory search also duplicated ranking logic rather than using the shared context ranker.
- Implemented whole-token matching for memory and conversation relevance, shared memory-search ranking for the explicit `memory_search` tool, and broader workspace-context triggers for continuation/completion/remaining-work requests.
- Regression tests cover substring false positives and continuation/remaining-development prompts.
- Regression tests cover substring false positives and continuation/remaining-development prompts. Full exact-head GiGo checks and separate TypeScript/browser checks passed; PR #106 was squash-merged as `2286f2619e6b62f61ad0f96dc9131c43591e378d`. No database, provider, autonomy, email, external-action or financial execution behavior changed. Production deployment of #106 is not yet verified.


## 2026-12-29 — Assistant tool-progress accuracy (in progress)

- Started isolated branch `fix/assistant-tool-progress-reasons` after merging AI context retrieval PR #106.
- Fixed a misleading progress reason: invalid JSON tool arguments were incorrectly labelled as a batch-limit event.
- Added explicit `tool_skipped` progress for calls deferred by the five-call-per-round execution budget, so the live assistant UI can explain why they did not execute.
- Added regression assertions in `tests/assistant-tool-call-budget.test.mjs`.
- Updated `docs/LIVE_AI_WORKSPACE.md` to document both skip causes. Tool execution limits and autonomy gates are unchanged; no deferred or invalid call is executed. Exact-head CI for the latest branch commit is pending.


## Production deployment evidence supplied by owner (2026-12-29)

- Cloudflare Workers & Pages dashboard screenshot/text supplied by owner shows active production version `d69b6188`, deployed from `main`, commit message identifying PR #105 contextual module notices, at 100% traffic and 0% error rate.
- Previous active version `33297ef9` identified PR #104 site-wide motion and progressive-disclosure foundation. The new dashboard evidence confirms PR #105 superseded it in production.
- Dashboard currently shows no deployment attributable to PR #106 or PR #107. Do not claim either AI change is live until a later Cloudflare serving-version check confirms it.
- Both deployment entries show 0 requests/sec at the captured moment; this is not evidence of end-to-end app correctness or AI provider health.


## AI provider timeout reliability fix — 2026-12-29

- Source audit found that `src/assistant/providers.ts` used an unbounded `fetch` for model requests. A stalled provider could hold an assistant turn until the outer request/client timeout.
- Opened isolated branch `fix/assistant-provider-timeouts`. Each provider request now has a 60-second `AbortSignal.timeout`; timeout/interruption is reported distinctly and the provider pool continues to the next eligible provider/key according to its existing rules.
- Existing HTTP 429 handling remains unchanged: GiGo cools down that provider and does not rotate keys to bypass its rate limit. No provider order, credentials, quota, model selection, autonomy policy or external-action behavior is changed.
- Added regression assertions to `tests/assistant-network-recovery.test.mjs` for bounded timeout, fallback continuation and 429 non-evasion.
- This change is source-only and is not yet CI-verified, merged or deployed. Verify exact-head GiGo checks and TypeScript typecheck before merge. No secrets, provider settings, database records, migrations, email or external actions were changed.



## Assistant autonomy audit-result visibility — 2026-12-29

- Source audit found that the assistant correctly required a successful pre-execution autonomy audit before running an allowed tool, but silently ignored failure to write the post-execution result event.
- Added explicit `audit_warning` to the tool result when the tool returns but its completion/failure event cannot be confirmed in the autonomy audit log. The warning tells GiGo and the owner not to repeat an operation until workspace state and audit history are checked.
- Added regression coverage in `tests/assistant-tool-call-budget.test.mjs`.
- The tool result is not falsely labelled as failed merely because the audit write failed: the underlying operation may already have happened. The warning preserves that uncertainty and helps prevent duplicate actions.
- Pre-execution audit fail-closed behavior is unchanged. No tool permissions, autonomy policy, external execution, financial execution, database schema, provider settings, secrets or production configuration changed.
- Isolated branch `fix/assistant-audit-result-visibility`; this source change is not yet CI-verified, merged or deployed. Require both exact-head GiGo checks and TypeScript typecheck before merge.
\n\n## 2026-12-29 — workflow transient retry hardening\n\n- Opened `fix/workflow-transient-read-retries` from main after auditing the durable read-only workflow worker.\n- Found that the SQL finish RPC supported bounded retries, but the worker converted every post-audit read/result exception directly to `failed`; transient network, timeout, 429 and 5xx failures therefore never used the retry path.\n- Worker now classifies only recognizable transient failures for `retry` with a 300-second delay; the database RPC still enforces the attempt ceiling and bounded delay. Non-transient result-size/validation failures remain terminal.\n- Added regression tests for transient retry scheduling and non-transient terminal failure.\n- Exact-head GiGo checks and TypeScript typecheck are required before merge. No migrations, flags, production deployment, emails, external messages or financial actions changed.

## 2026-12-29 — workflow retry classifier follow-up
- Review of merged PR #110 found the regex word-boundary tokens were over-escaped, so numeric HTTP 429/5xx messages would not match as intended. A timeout test passed, masking the gap.
- Follow-up branch `fix/workflow-retry-error-classification` corrects the regex, removes malformed-response classification as transient, and adds an HTTP 503 regression test.
- Treat PR #110 as merged but this precision fix as pending CI/merge. No production deployment or external execution.


## 2026-12-29 — workflow preflight recovery hardening (PR preparation)
- Main baseline: `0d4b8d2a47d2d37e1943b08074fc7927678f872f`; branch: `fix/workflow-preflight-recovery`.
- Audited `src/operations/workflow-worker.ts`: pause-state and observe-policy reads were outside the retry boundary. A transient network/HTTP failure could escape after lease claim. Audit persistence errors were converted directly to blocked, even when temporary.
- The branch routes transient policy-preflight and audit-write failures through the existing DB-bounded 300-second retry outcome. Non-transient failures remain fail-closed; no workspace data is read before policy and audit success.
- Added tests for HTTP 503 policy-read and audit-write failures, verifying retry scheduling and no workspace read.
- Exact-head GiGo checks and TypeScript typecheck are required before merge. No migration, feature flag, production deployment, email, external action or financial execution changed. Keep `WORKFLOW_EXECUTOR_ENABLED=false`.


## 2026-12-29 — workflow retry/preflight recovery merged and lifecycle audit

- PR #112 (`fix(workflows): recover transient policy preflight failures`) is merged to `main` as `b518b43a54d9085f9083062b80ea3167072420f3`; exact PR-head `GiGo checks` run 52639924159 and `TypeScript typecheck` run 52639924144 passed on `258fda87456edf63ba61e5d7a49db4b2aff88013`. Post-merge main `GiGo checks` run 52640022328 passed on the merge commit.
- The worker now sends recognizable transient owner pause/policy preflight and pre-execution audit-write failures through the existing database-bounded 300-second retry path. Non-transient failures remain fail-closed, and no workspace read occurs before both policy preflight and audit persistence succeed.
- Audited migrations 0063–0065 and the worker: owner-scoped unique workflow idempotency keys, owner-scoped unique step idempotency keys, unique (workflow_id, step_key), atomic `FOR UPDATE SKIP LOCKED` claim, new lease fencing token on claim/reclaim, bounded attempt count, and finish RPC validation of the current unexpired lease token are present. These protect duplicate plan/step creation and concurrent claim/finalization.
- Scope limitation: the scheduled worker still executes only the explicit internal read-only allowlist. Duplicate reads after a lease expires are safe from write-side effects, but this is not a general idempotency guarantee for future mutating, external or financial actions; those remain outside the worker and require separate design and approval.
- Remaining verification gap: current tests mostly inspect SQL structure and mock worker calls. Add a production-like database concurrency/lease-expiry integration test before broadening the executor or claiming end-to-end exactly-once semantics.
- `wrangler.toml` on current main sets `WORKFLOW_EXECUTOR_ENABLED = "false"`. The last owner-provided Cloudflare production evidence in this conversation identified PR #105, not the current main commit. Do not claim the latest workflow recovery code is deployed or that the live dashboard flag matches the repository default without fresh Cloudflare evidence.
- No migrations, production variables, secrets, provider settings, emails, external messages, publishing, financial actions or workflow execution were changed in this documentation update.
- Next: implement a database-backed concurrency/expired-lease regression harness, then review scheduler cancellation/pause races and ensure Operations Centre status distinguishes queued, claimed, retried, completed, failed and stale-lease outcomes. Keep external and financial execution prohibited.


## 2026-12-30 — workflow resume aggregate-state correction (PR preparation)

- Owner-provided Cloudflare production dashboard evidence confirms active version `9e959f5a`, 100% traffic, 0% error rate, source `main`, commit `5055bb8a5d112ae1ab3af40aeb8ed83401eea240` (PR #113 documentation update). This confirms the workflow retry/preflight code and current docs are deployed; it does not prove a workflow has executed.
- Current `wrangler.toml` sets `WORKFLOW_EXECUTOR_ENABLED = "false"`. Commit `e8356188c95614a7a714399987cc0ad030d05a99` intentionally restored the safe disabled-by-default posture. Historical owner approval for a controlled read-only run was documented, but the later safety correction explicitly requires a separate bounded test activation. Do not infer the flag is active from deployment readiness.
- Lifecycle audit found a concrete pause/resume bug: if the final in-flight read-only step completes while the workflow is paused, the finish RPC correctly preserves the paused workflow state. Existing resume RPC then set status to queued despite there being no pending or processing steps, leaving an all-complete workflow stuck queued.
- New forward-only migration `0067_resume_completed_workflows.sql` replaces the owner lifecycle RPC. Resume now chooses running when a step is processing, queued when pending work remains, and completed (with finished_at) when all steps are already complete. Failed/blocked/cancelled step guard and authenticated-only grant are preserved.
- Added `tests/workflow-resume-completed-state.test.mjs` for each resume aggregate state and permission invariants. This is source-level migration regression coverage, not a live PostgreSQL concurrency test.
- Branch: `fix/workflow-resume-completed-state`; base main `5055bb8a5d112ae1ab3af40aeb8ed83401eea240`. Migration 0067 is not applied to production. Require exact-head GiGo checks and TypeScript check before merge; migration application requires separate owner authorization and production verification. No workflow was created or run; no flags, secrets, external messages, email, publishing or financial operations changed.
- Next: run exact-head CI; review migration SQL and tests; merge only after all required checks pass. Then apply migration 0067 only after explicit approval, verify the function grants and resume state on production. Afterward use an authenticated owner session to create one bounded `workspace_snapshot` workflow, and only enable the executor for a controlled read-only test with explicit owner approval. Confirm persisted step result/evidence, audit event and scheduler tick; turn the flag back off after the test.


## 2026-12-30 — workflow resume aggregate-state correction merged

- PR #114, `fix(workflows): complete paused workflows on resume`, merged to `main` as `3d50b351344ee590aa95741f5f617edc8364d94c`.
- Exact PR-head `GiGo checks` run 52642595718 and `TypeScript typecheck` run 52642595806 passed on `2b68b340b2d728fa276ef20d481197947f8abd28`; Cloudflare Worker preview build also passed. Post-merge `main` run 52643122376 passed; post-merge check-runs for the merge SHA show both `typecheck` and `Workers Builds: gigo-api` completed successfully.
- Migration `supabase/migrations/0067_resume_completed_workflows.sql` now reconciles resume to `running` when processing steps remain, `queued` when pending steps remain, or `completed` with `finished_at` when no work remains. Owner authentication, failed/blocked/cancelled guard, audit event, and authenticated-only execute grant are retained.
- Owner supplied Cloudflare dashboard evidence after merge still shows active production version `9e959f5a` at 100% traffic and 0% errors. The dashboard history also shows manual Wrangler version `eb7dca91` as Ready, but the supplied screenshot does not show it as active. Therefore PR #114 is merged and CI/build verified, but its production serving version is not yet confirmed.
- Current `wrangler.toml` still sets `WORKFLOW_EXECUTOR_ENABLED = "false"`. Migration 0067 is not applied to production. No workflow was created or executed; no production variables, secrets, emails, external messages, publishing, or financial actions changed.
- Next: verify the actual active Cloudflare version after the owner refreshes/checks rollout history; obtain separate explicit approval before applying migration 0067. Keep executor disabled until a separately approved bounded read-only test. Before broadening execution, add a production-like database concurrency/lease-expiry test and continue pause/cancel race review.


## 2026-12-30 — PostgreSQL workflow lease integration test merged (PR #115)

- PR #115, `test(workflows): verify database lease concurrency and fencing`, merged to `main` as `2d7cd9d836b2cabdbb5afc65f21f6f55ee03d063`.
- Exact PR-head `GiGo checks`, `TypeScript typecheck`, and PostgreSQL concurrency integration all passed on `04374ee3131be22703191e9460aa9ca5e9bd7d8d`. PostgreSQL run 52643864931 passed; full GiGo run 52643892213 and typecheck run 52643892230 passed; duplicate PR-triggered PostgreSQL run 52643892237 also passed.
- Added `tests/fixtures/workflow-db-bootstrap.sql`, `tests/workflow-db-concurrency.integration.sh`, and `.github/workflows/workflow-db-concurrency.yml`. CI provisions an ephemeral PostgreSQL 16 service, applies actual migrations 0063 and 0065, then uses two independent database sessions to verify `FOR UPDATE SKIP LOCKED` prevents duplicate concurrent claims.
- Integration also expires and reclaims a lease, verifies a stale token cannot finish the step, verifies the fresh token can finish, and checks workflow/step aggregate completion. This closes the previous test gap for actual database concurrency and lease fencing; it does not establish exactly-once semantics for future write/external actions.
- Post-merge main checks on `2d7cd9d836b2cabdbb5afc65f21f6f55ee03d063` passed: PostgreSQL workflow concurrency run 52644002000 and full GiGo checks run 52644002038. Typecheck, build, DB bundle check, all unit tests, workflow YAML parsing, and high-severity npm audit gate passed.
- Test uses only ephemeral CI PostgreSQL and synthetic UUIDs. It does not connect to production Supabase.
- Owner's last Cloudflare dashboard evidence still showed active version `9e959f5a`, not this new merge. Do not claim PR #114/#115 changes are production-live until a fresh active-version screenshot confirms the deployed commit. The screenshot showed 100% traffic and 0% errors but 0 req/sec at capture time.
- `WORKFLOW_EXECUTOR_ENABLED = "false"` remains the repository default. Migration 0067 remains unapplied to production pending separate explicit owner approval. No workflow was created/executed; no production settings, secrets, email, external messages, publishing, or financial actions changed.
- Next: continue lifecycle race review (pause/cancel vs claim/finish), test owner pause/policy gating and retry exhaustion against real PostgreSQL, then reconcile Operations Centre workflow status/progress visibility. Request fresh Cloudflare serving-version evidence before claiming production rollout. Keep external and financial execution disabled.


## 2026-12-30 — workflow policy gates and retry exhaustion tested (PR #116)

- PR #116, `test(workflows): cover policy gates and retry exhaustion`, merged to `main` as `4bcfc4c49e5e65c239cc95dd6939994dfbb85b61`.
- Exact PR-head checks passed on `8a053d93afc1523d998b062efd19205bb89b20c6`: full GiGo checks run 52644308106, TypeScript typecheck run 52644308103, and PostgreSQL integration runs 52644287921 and 52644308096. The integration verifies owner-paused, approval-required, and disabled observe policies do not claim work; exhausted expired leases become failed; and re-enabling unpaused, enabled, non-approval observe policy allows a pending step to be claimed.
- Post-merge main full GiGo checks run 52644461506 passed; PostgreSQL integration run 52644461431 passed. Main commit is verified by these checks.
- The CI suite now exercises actual PostgreSQL locking/lease recovery/fencing, retry exhaustion, and pause/policy claim gating against migrations 0063 and 0065 in an ephemeral database.
- No production database, migration, Worker flag, secret, schedule, workflow record, email, external message, publishing or financial action changed. Migration 0067 remains pending separate approval. Repository executor default remains disabled. Production deployment after this merge is not confirmed by current Cloudflare evidence.
- Next: reconcile stale historical statements in `docs/WORKFLOW_ENGINE.md`, review pause/cancel lifecycle races against real database state transitions, and improve Operations Centre lifecycle visibility only where it reflects persisted facts. Request fresh Cloudflare deployment evidence before claiming these merges are live.


## 2026-12-30 — Operations Centre retry visibility and workflow pause/claim serialization

- PR #117 reconciled `docs/WORKFLOW_ENGINE.md` rollout history and merged as `042f2dbcefea787c7a6e4d476a9bbb9817f204d8`. Post-merge GiGo checks run 52644914202 and PostgreSQL integration run 52644914201 passed.
- PR #118, `feat(operations): surface workflow retry and lifecycle state`, merged as `3006c38f708abb2755e2c38412ecbcd1f6a029e6`. The owner-authenticated progress API now returns persisted `run_after` for steps without exposing lease tokens. Operations Centre shows pending, processing, retry-scheduled, failed, blocked and cancelled counts, plus attempt budgets and retry times. Exact-head GiGo, typecheck, PostgreSQL integration and Cloudflare Worker build passed; post-merge main GiGo run 52645397106 and PostgreSQL run 52645397100 passed.
- Lifecycle race review found the claim CTE locked only the step row while pause/resume/cancel RPCs lock the parent workflow row. A concurrent claim could therefore slip through a per-workflow pause lock. PR #119 added forward-only migration `0068_serialize_workflow_claims_with_lifecycle.sql`, changing claim locking to `FOR UPDATE OF step, workflow SKIP LOCKED` so claim acquisition serializes against owner lifecycle transitions.
- PR #119 also expanded the ephemeral PostgreSQL 16 integration harness to apply migrations 0066, 0067 and 0068 and exercise the actual lifecycle RPCs. It verifies pause/claim serialization (no attempt consumed), resume releasing pending work, migration 0067 restoring an all-complete paused workflow to completed with `finished_at`, and cancellation preserving an in-flight read-only step while cancelling pending work.
- PR #119 merged as `fd058bf28615377cffb879a3901795527d5ba00f`. Exact-head GiGo run 52646177985, typecheck run 52646177919, PostgreSQL integration run 52646171452 (duplicate run 52646178086 also passed), and Cloudflare Worker build passed. Post-merge main GiGo run 52646302779, PostgreSQL run 52646302709, and Cloudflare Worker build passed.
- Production state remains unchanged: migrations 0063–0066 were applied and verified on 2026-12-28; migrations 0067 and 0068 are in main but are NOT applied to production and require separate explicit owner approval. Repository `wrangler.toml` still sets `WORKFLOW_EXECUTOR_ENABLED = "false"`.
- The last owner-provided Cloudflare dashboard evidence remains active version `9e959f5a` (PR #113 docs commit), 100% traffic, 0% errors, with manual version `eb7dca91` Ready but not active. No fresh dashboard evidence confirms PRs #114–#119 are serving in production. Do not claim these commits are production-live based only on CI/preview build results.
- No workflow was created or executed; no production migration/flag/secret/schedule, email, external message, publishing or financial action changed.
- Next: continue the bounded read-only workflow review and Operations Centre UX; obtain separate approval before applying migrations 0067 and 0068; verify active Cloudflare version and persisted scheduler heartbeat after an approved deployment. Keep external and financial execution disabled.


## 2026-12-30 — Production rollout: workflow migrations 0067 and 0068

- Owner explicitly approved applying migrations 0067 and 0068 to the GiGo production Supabase project. Target project: `evluebrvgleewebddhjl` (GiGo, eu-west-1, PostgreSQL 17.12, ACTIVE_HEALTHY).
- Applied `0067_resume_completed_workflows` successfully. Supabase migration history version: `20261230003951`.
- Applied `0068_serialize_workflow_claims_with_lifecycle` successfully, after 0067. Supabase migration history version: `20261230003955`.
- Post-apply migration history confirms both entries are present, following 0066. SQL verification confirms the updated definitions of `gigo_control_workflow(uuid,text)` and `gigo_claim_workflow_step(integer)` are installed.
- Privilege verification: owner control RPC is executable by authenticated users only (not anon or service_role); claim RPC is executable by service_role only (not authenticated or anon). Claim RPC remains SECURITY INVOKER; control RPC remains SECURITY DEFINER with an explicit `auth.uid()` owner check and row ownership filter.
- Database health and performance issue checks returned no findings. Security warnings were already present before this rollout: leaked-password protection disabled and the existing SECURITY DEFINER linter warnings (including the intentionally owner-authenticated workflow control RPC). Do not claim the security warning set is clean.
- Read-only production inventory after migration: 4 workflow rows and 4 step rows, all currently `completed`. No workflow was created, claimed or executed as part of this migration rollout.
- Repository `wrangler.toml` still sets `WORKFLOW_EXECUTOR_ENABLED = "false"`. No scheduler/worker activation, production secret change, external email/message, publishing or financial action occurred.
- Next: deploy/verify the latest Worker code separately, confirm the active Cloudflare production version, inspect scheduler heartbeat, and continue read-only AI/provider/Operations Centre smoke tests. Keep the executor disabled until a separate bounded execution approval.


## 2026-12-30 — production operations snapshot after workflow migrations

- Latest source documentation commits: README `a42a56091ab5ac14078fd1a62ae10961255b1120`, Production Readiness `6a1be7dc9fddce53ee0471ccf8ea0ff8f83707dc`, Master Product Blueprint `f515c6778bd76a1e6618df26bf1464417b63f0ee`. Full GiGo checks passed on `f515c677...` (run 52648164721); PostgreSQL workflow integration run 52648164720 was still in progress at the checkpoint.
- Production scheduler heartbeat at 2026-12-30 00:40:35 UTC: outcome success, duration 1,246 ms, zero dispatched/claimed/completed/retried/failed jobs, no error code. One owner daily schedule is enabled, last run 2026-12-29 06:00 UTC and next run 2026-12-30 06:00 UTC. The scheduler heartbeat confirms a recent scheduler tick; it does not prove the workflow executor ran.
- Durable jobs inventory: 18 jobs, all completed. Workflow inventory: 4 workflows and 4 steps, all completed.
- AI activity in the previous 7 days: 29 usage events (23 OpenRouter Free, 6 Groq `openai/gpt-oss-120b`), plus 11 assistant and 13 user messages. This confirms recent provider activity but is not a complete tool/fallback/voice end-to-end test.
- Collection providers Apify, Decodo and GiGo Safe HTTP Batch remain `configured` with no successful health-check timestamp. Owner quota policies are enabled for Apify (50 requests/month, $0.01 per-run maximum) and Decodo (8,000 requests/month). Do not start a health probe or collection batch until secrets and the exact request/cost budget are confirmed. No provider health probe or batch was run in this session.
- Research inventory: two draft runs, no stored research documents. PDF/binary extraction and claim-level verification remain incomplete.
- Supabase health and performance checks returned no findings. Security check still warns that leaked-password protection is disabled and flags existing SECURITY DEFINER functions; one workflow owner-control RPC is intentionally SECURITY DEFINER, owner-checked with `auth.uid()`, empty search_path and authenticated-only grant.
- Cloudflare active production version after the latest main commits remains unconfirmed. The latest Worker source is not certified production-live from GitHub CI alone. No Cloudflare deployment or Worker variable change was made.
- Keep `WORKFLOW_EXECUTOR_ENABLED=false`. No workflow, external email/message, publishing, collection request, payment or financial action was executed.
- Immediate remaining owner-assisted verification: confirm active Cloudflare version/traffic; manually run the trusted targeted provider-health GitHub Actions workflow only after confirming secrets and cost budget; complete authenticated visual QA; verify Whop signed webhook/account binding; continue research extraction/evidence implementation. Keep external delivery and financial execution gated.


## Research upload interaction follow-up — 2026-12-31

- Owner reported that the visible Research document upload button appeared to do nothing. The previous UI left the submit button active even when no saved research brief or file was selected; native required-file validation could stop submission without running the JavaScript status handler. The selected-brief prerequisite was also not surfaced clearly enough.
- Follow-up branch `fix/research-upload-interaction` repairs malformed upload-panel paragraph markup, adds a visible live status line for the selected brief, and keeps the upload button disabled until a valid saved brief and a 1-byte–5-MiB file are selected. The button label then identifies the selected filename; readiness refreshes on file selection and brief selection. The form explicitly declares multipart encoding, and a regression test covers readiness and submit wiring.
- This is source/PR work only until exact-head CI passes, the PR is merged, and Cloudflare production shows the matching main commit. Do not tell the owner the upload click is fixed in production before those checks.
- Next: run exact-head CI; merge only if required checks pass; verify Cloudflare production; ask owner to hard-refresh Research and test one PDF. Then complete end-to-end Research QA (upload, extraction, page citations, owner review, claim linking, exports) and continue remaining product readiness audit.


## Wrangler toolchain dependency audit follow-up — 2026-12-31

- CI identified high-severity findings in the Wrangler/Miniflare development-tool dependency chain: ws 8.23.1 is affected by GHSA-rx28-c24h-x234 and GHSA-w7p6-25gg-jppr; ws 8.23.2 fixed those issues and 8.23.4 is a later release. The advisory set also includes later December 18 ws fixes; 8.23.4 includes those fixes as well.
- Branch `fix/wrangler-ws-security-audit` adds npm override `ws: 8.23.4`, updates the lockfile's ws package and Miniflare dependency resolution, and adds a regression assertion. This is a dev-tool dependency override only; verify clean `npm ci`, full test/build and `npm audit --audit-level=high` before merging. Do not bypass the audit gate.
- This is not yet merged or deployed. No production Worker runtime dependency changed; no migration, external action, collection, message, publishing or financial action occurred.


## 2026-12-31 GiGo continuation checkpoint

- PR #124 merged to main as `7ed0dd1dbdcab112ce8c426d73f4928044f17fdd`. It overrides Wrangler/Miniflare's vulnerable `ws` to 8.23.4, updates the lockfile and adds a dependency regression test. Exact CI passed clean npm ci, TypeScript, Worker build, DB bundle check, full test suite, high-severity audit gate and PostgreSQL workflow concurrency.
- PR #122 merged to main as `e1c25928a33968b1d50a567f30db12dd0d4d2ebb`. It repairs Research document upload markup/readiness: upload requires a selected saved brief and a valid 1-byte–5-MiB file; the button shows the chosen filename; submit success/failure/timeout feedback is visible. PDF extraction remains enabled. Exact-head CI and Cloudflare preview build passed. The production Cloudflare active version has NOT yet been reconfirmed; the last owner screenshot showed `0e72f115`, before these merges. Do not say the fix is live until a refreshed production Deployments screen confirms it.
- PR #123 is a draft, rebased onto current main at `06760c91b6479563383044f51cc936a6b6452f11`; surfaced typecheck, build, tests, audit and PostgreSQL concurrency checks passed. It adds the BUILD/FIND & SEND/LAUNCH and Creative Studio alignment chart, creator video course factory spec, typed timestamped video/course domain core, VTT/SRT parser, rights-aware AI drafting context, guided Markdown renderer, tests and migration 0069 draft.
- Migration `0069_creator_video_course_factory.sql` is source-only and NOT applied to production. It adds eight owner-private tables with RLS and composite owner-scoped foreign keys. Production application requires separate explicit owner approval.
- PR #123 is not a complete end-to-end course generator yet: Product Studio UI integration, persistent video/caption API wiring, actual AI router invocation, editable curriculum/lesson workflow, PDF/DOCX/workbook exports, editorial/commercial review UI and learner delivery/progress remain outstanding. Do not mark the feature commercially ready based only on Markdown rendering or a quality-gate function.
- Product direction reaffirmed: BUILD (research demand → create product), FIND & SEND (creator/partner discovery and approved outreach), LAUNCH (offer, commerce, content distribution and analytics), coordinated by the central AI Brain and private owner OS. Creative Studio tracks include eBooks, courses, property/Airbnb media, ads, Shorts, websites, social, presentations, voice, brand, product photography and marketing.
- No production migrations, emails, messages, collection batches, publishing, payments or financial actions were executed in this continuation.


## Research evidence visibility defect — 2026-12-31

- User reported extraction runs but no evidence is visible. Root cause review found two UI defects: API client returns the response's data payload directly while the extraction handler incorrectly reads result.data; the passage list is inside a collapsed disclosure and is not opened after extraction.
- Branch fix/research-evidence-visibility updates extraction flow to validate a positive passage count, reload saved passages, compare returned count to the API count, open/scroll to the exact-passage list and show a verified visible count. A failed reload is explicitly reported rather than shown as success.
- Added regression assertions in tests/research-evidence-ui.test.mjs. Latest branch commit 06f158dcc204c0695cae71b1b9b6282cbf9345fa.
- Run exact-head CI, inspect UI test and other checks, open/merge only after passing. Production deployment and real Research UI test remain required.


## Research original-document access requirement — 2026-12-31

- New explicit owner requirement: uploaded Research documents must always be openable from inside GiGo whether or not extraction has run or succeeded.
- Added Open document control and in-app viewer on branch fix/research-evidence-visibility. Preview support: PDF iframe, text/plain and CSV plus HTML-as-plain-text, PNG/JPEG/GIF/WebP image. Unsupported types open a viewer state with download-original fallback; never claim those are natively rendered.
- Private viewer retrieves bytes through authenticated API using the owner session. Server uses strict safe MIME allowlist for inline preview, forces uploaded HTML to text/plain, preserves attachment download route for normal download, and does not expose storage object keys or public URLs.
- The extraction evidence UI fix was missing in the branch's actual current source despite earlier PR summary; it is now applied: read unwrapped API payload, validate positive passages_saved, reload passages, compare visible count, open and scroll exact evidence disclosure. Regression tests added.
- Latest viewer work commits: backend safe inline response, shared authenticated blob method, Research viewer markup, UI actions + extraction verification, responsive CSS and regression tests. Exact-head CI still required; PR is not merged or production deployed.
- Verification checklist: pending/unextracted PDF opens; extracted PDF still opens; extraction failure does not hide or remove original; text/CSV/HTML safe text; image preview; unsupported type fallback; download; modal close/reopen; mobile viewport; expired auth refresh; deleted/missing document; saved evidence count equals visible/reloaded passages. No production claim until checks and runtime test.


## Research document viewer merge and rollout checkpoint — 2026-12-31

- PR #128 merged into main: c44704393f41f0f6c543309454e7ab632fb97295. The merged main branch was re-read and confirmed to contain the Open document action, authenticated blob viewer, safe inline MIME allowlist, extraction result unwrapping, saved-passage reload/count verification, and automatic opening of the exact-passage disclosure.
- Exact-head PR CI passed all three required workflows: TypeScript typecheck (including browser JavaScript syntax), GiGo checks (build, DB bundle check and npm test), and PostgreSQL workflow concurrency.
- Cloudflare Workers Builds production check for merge commit completed successfully and returned Worker version ID 941fb160-da2c-40ec-9d2a-3f4b559f8797 (build ID 03881bb7-b316-4bbf-9963-5b6422c33f8f). Do not claim authenticated live UI behaviour or active 100% traffic until independently checked in Cloudflare and tested in Research.
- In-app preview support: PDF; TXT/CSV; HTML displayed as escaped source text; PNG/JPEG/GIF/WebP images. Unsupported formats retain an Open document viewer state with a Download original fallback. No public storage URL or object key is exposed; HTML is forced to text/plain for preview.
- Required owner-side runtime test: open the existing testing brief's gigo_research_pdf_extraction_test.pdf before extraction, confirm original PDF renders; run Extract evidence; confirm saved passages appear and disclosure opens; open the same original PDF again after extraction. Also verify an extraction failure does not prevent opening the original.
- PR #127 assistant read-only document/passages tools remain draft and currently report mergeable=false because its base branch predates PR #128 merge. Rebase/update against current main, rerun exact-head CI, then review/merge separately. No production migrations, outreach, email, publishing or financial actions were performed.


## Assistant research-document evidence tools — 2026-12-31

- PR #127 is being updated against the current main after the Research original-document viewer merged. It adds two read-only/observe model tools: research_documents_list (owner-private uploaded document metadata and ingestion status) and research_document_passages_list (exact saved passages with page/section locator, extraction method and review state).
- Both tools verify the requested research brief belongs to the authenticated owner and use the owner's Supabase JWT/RLS. They expose neither private storage keys nor file bytes. Document list is capped at 50; passage retrieval is capped at 20 records and 3,000 characters per passage, with optional document filter and bounded text search.
- Assistant guidance directs the model to list document status before retrieving passages. Text-layer PDFs are supported; scanned-only PDFs still require OCR, which is not available. Extraction is not claim verification; passages remain unreviewed evidence until owner review.
- The user's Research PDF now opens in the live GiGo workspace before and after extraction. Next verify the Assistant tools against the same existing testing brief and uploaded PDF; do not confuse document preview success with assistant retrieval success.
- No migrations or production database changes are needed for these tools. Do not apply migration 0069 or alter external/financial execution settings. No emails, publishing, collection batches, payments or external messages were performed.
- PR #127 merged into main as 9f024163aacbf4b52937384708c43c9025ad2152 after all three exact-head checks passed: TypeScript typecheck, full GiGo build/DB bundle/full test suite, and real PostgreSQL workflow concurrency. Cloudflare Workers Builds production build completed successfully and produced Worker version a863eaeb-2047-4c0d-8389-688289a4b042 (build ID 98760632-7ed9-4926-8013-a3d63c3e3d06). This is a successful production build; do not assert 100% active traffic without dashboard evidence.
- The owner confirmed the Research original PDF now opens in GiGo. Assistant read-only document/passages tools are merged and built, but still require owner-side authenticated runtime verification: ask GiGo Assistant to list documents for the existing testing brief, then retrieve passages for the uploaded PDF and confirm page locators and review state. Do not confuse UI preview success with assistant retrieval success.
- No migration, production database change, secrets, workflow execution, emails, publishing, collection batches, payments or external messages were performed. Migration 0069 remains unapplied; financial execution remains prohibited.


## 2026-12-31 — Live Research Assistant test passed; scheduler verified

- Owner completed the authenticated GiGo AI Assistant test for Research brief `testing`, file `gigo_research_pdf_extraction_test.pdf`. Assistant reported 29,526 bytes, `application/pdf`, status `extracted`, extraction method `pdf_text`, upload 02:19 UTC, extraction completion 02:38 UTC.
- Assistant returned exactly three saved passages in stored order: page 3, page 2, page 1. All were `unreviewed`, with no reviewer note. No additional passages were fabricated. The owner confirmed the result in the live GiGo session. This closes the authenticated runtime verification outstanding for PR #127's read-only Research document/passages tools.
- Critical evidence qualification: the PDF identifies itself as synthetic/fictional test data. Its 240-creator survey, 24-creator pilot, percentages, editing-time changes and claim labels are test fixtures, not real-world evidence. Extraction is not claim verification; all three passages still require owner review.
- PR #127 is merged as `9f024163aacbf4b52937384708c43c9025ad2152`; exact-head typecheck, full build/DB bundle/test suite and PostgreSQL workflow concurrency checks passed. Cloudflare Workers Builds succeeded (build ID `dc0c6875-e781-478c-a9a7-0978f797b9a0`, Worker version `7009b790-5c79-401b-8a00-8021e080618e`). PR #128 is merged as `c44704393f41f0f6c543309454e7ab632fb97295`; owner separately confirmed the original document viewer works. Do not infer active Cloudflare traffic/version from build success alone.
- Production scheduler and database were inspected read-only at 2026-12-31 02:51:34 UTC. Heartbeat: `success`, 457 ms, zero dispatched/claimed/completed/retried/failed jobs, no error code. Inventory: 19 durable jobs total, zero pending/active; 4 workflows and 4 steps, zero pending/processing/retry-scheduled workflow steps. Production migration ledger confirms migrations 0063–0068 are applied.
- Scheduler interpretation: scheduled cron heartbeat is healthy, but this snapshot had no queued work. `wrangler.toml` defaults `WORKFLOW_EXECUTOR_ENABLED=false`; the separate bounded read-only workflow-step executor remains disabled by default. Do not claim autonomous workflow execution is active and do not change the flag without separate explicit bounded approval.
- This section supersedes earlier stale notes in this file that say PR #127 remains draft/unmerged or that the Assistant runtime test is still pending. Those older notes are retained as historical checkpoints only.
- Next development priority: continue AI Brain safe internal planning/tool orchestration and scheduler reliability/observability, beginning with a read-only audit and tests. Keep outbound email, external messages, publishing, collection batches and financial actions gated. Migration 0069 remains unapplied and must not be applied without separate approval. No email, external message, publishing, collection batch, payment or financial action occurred in this continuation.


## Workflow status wording accuracy follow-up — 2026-12-31

- Fix branch `fix/workflow-executor-status-wording` corrects Assistant workflow status labels: the cron scheduler is active and heartbeating, while the separate workflow-step executor is disabled by default. Previous wording called the scheduled worker disabled, which could falsely imply the cron itself was stopped.
- Updated list/get/create tool responses and regression test. No feature flag, workflow, database state or production setting changed. Await exact-head CI and PR review; do not describe the wording change as live until merged and deployed.


## 2026-12-31 — PR #129 merged; scheduler and AI Brain checkpoint

- PR #129 merged successfully as `9f1fed61be561b8fb838452b67122f03734a0354` (exact head `f96afb36192fef21d055f099586a7516c7f562ec`). All exact-head checks passed: TypeScript typecheck, full GiGo checks including build/DB bundle/full tests/high-severity audit, and real PostgreSQL workflow lease-concurrency integration. Main push checks also passed.
- Assistant workflow tool status wording now distinguishes the healthy cron scheduler from the separately gated workflow-step executor. This is a wording-only change; no feature flag or execution capability changed.
- Production read-only check at 2026-12-31 02:57:34 UTC: heartbeat success, 409 ms, zero jobs dispatched/claimed/completed/retried/failed, no error code. Database inventory: 19 durable jobs with zero queued/active; 4 workflows and 4 workflow steps, zero pending/active steps.
- Important config nuance: current main `wrangler.toml` sets `WORKFLOW_EXECUTOR_ENABLED="false"`, while `keep_vars=true` preserves dashboard-managed runtime vars. Workflow-engine history documents a prior owner-approved production enablement on 2026-12-28. Do not infer the current production flag from repo config alone; active Cloudflare version and deployed environment need fresh dashboard confirmation. The latest heartbeat confirms cron activity only, and no work was queued to prove step execution.
- AI Brain source audit confirms playbooks already define plan decomposition, module handoffs, inspect-before-create, durable jobs, checkpoints, evidence and completion checks. Tool registry includes projects/tasks/jobs/workflows and consolidated workspace snapshot. Persisted workflow plans are currently limited to eight read-only actions; draft/internal-mutation execution is not yet supported by this workflow runner.
- Next: build the safe plan-to-task handoff and verifiable internal completion loop, first with source/test audit, no schema migration and no executor toggle until the live deployed flag is verified. Do not apply migration 0069. External messages, outreach, publishing and financial execution remain gated.
- This section supersedes the immediately preceding follow-up note that said PR #129 was still awaiting CI/review; it is merged. PR #129's production deployment/active Cloudflare serving version is not yet independently confirmed.


## Next AI Brain slice — exact task readback for completion verification

- Branch `feat/assistant-task-verification-read-tool` adds `tasks_get` as a read-only owner-scoped tool, registered in the capability registry and autonomy map. It returns one task's persisted description, status, priority and timestamps by exact ID; invalid IDs and missing tasks fail clearly.
- Planning instructions now require GiGo to read the exact task back after create/status changes and verify the expected artifact against acceptance criteria before setting `done`. A status value alone is not completion evidence.
- Tests cover tool registry/runtime/autonomy mapping and playbook behaviour. No schema migration, workflow executor change or external side effect is involved. Continue with exact-head CI and review before merge; deployment/runtime remain separate verification gates.


## PR #130 — exact task verification read tool — CI passed

- PR #130: https://github.com/StanLeeSTT/GiGo/pull/130. Branch `feat/assistant-task-verification-read-tool`, exact head `02ed74f9b5da1ecb2fbd4f9f58c0a12b842cc616`; zero commits behind main.
- Adds owner-scoped read-only `tasks_get` with UUID validation and exact task readback; registers it as `observe`; updates planning playbook and autonomous operating manual to require persisted-state verification and acceptance-check evidence before `done`.
- Exact-head TypeScript, full GiGo checks (build, DB bundle, full tests, YAML validation, dependency audit) and PostgreSQL workflow concurrency all passed.
- PR remains open/unmerged pending merge decision. No migration, production flag, workflow execution, external side effect or financial action changed. Deployment and live UI verification remain outstanding after merge.


## Next AI Brain slice — immediate readback after task writes

- Branch `feat/assistant-task-write-readback` changes Assistant task creation and status updates to perform an immediate exact-ID readback under the authenticated owner's RLS context.
- A successful write is not reported as verified unless persisted fields match. On readback failure/mismatch the result retains the created/updated record and explicitly says `verified:false`; it warns GiGo to use `tasks_get` and not repeat the write blindly.
- Regression test checks the readback and partial-success contract. No migration or external execution capability is added. Run exact-head CI, review and merge before deployment verification.


## 2026-12-31 — AI Brain task-write verification follow-up

- PR #130 is merged into main as `fcacc3ca558355231ccc835d7e281251ab09a491`; its exact task read tool `tasks_get` is now in main. Earlier PR #130 notes in this handoff that say it is awaiting merge are historical and superseded.
- PR #131 adds immediate exact-ID owner/JWT/RLS readback after `tasks_create` and `tasks_update_status`, compares persisted fields, and returns the task ID plus `verification.verified=false` on readback failure/mismatch to prevent blind duplicate retries.
- PR #131's previous exact head `e4617a465a714491594f006d399b1ec766e9f672` passed 528 tests, typecheck/build/database bundle, dependency audit (zero vulnerabilities), and PostgreSQL workflow lease-concurrency integration. The documentation correction itself requires a fresh exact-head CI pass before merge.
- No schema migration, external action, financial permission or workflow-executor flag change. Do not claim production deployment or live UI/runtime verification until independently checked. Scheduler heartbeat is not proof of workflow-step execution.


## 2026-12-31 — PR #131 merged; scheduler live checkpoint

- PR #131 merged as `11149b776c0aabfa55a1d673a9dd2b5bf7ebc939` from exact head `44dc4974121fe1d00c02feac8599bc7352119e7c`. Exact-head GiGo checks, TypeScript typecheck and PostgreSQL workflow lease-concurrency integration all passed. PR #130 is also merged.
- Main now contains `tasks_get` and immediate persisted-state verification after task creation/status updates. If readback fails or mismatches, the tool returns the exact task ID and `verified:false`; the Assistant must inspect rather than blindly retry.
- Production Supabase read-only snapshot at 2026-12-31 03:16:34 UTC: scheduler heartbeat success (689 ms), zero job counts for dispatched/claimed/completed/retried/failed on that tick, no error. One enabled Daily Command Briefing schedule at 07:00 Africa/Lagos (next run 06:00 UTC). All 19 durable jobs completed; zero pending, processing or failed. Four workflows and four workflow steps completed.
- Live migration ledger includes 0063–0068; migration 0069 is still unapplied. No database mutation or migration application occurred in this check.
- Cron heartbeat is proof of scheduler tick only. It does not establish current workflow-step executor flag state or completion of a workflow by the latest Worker version. Verify Cloudflare active version/traffic and current runtime flag separately before claiming the merged Assistant source is live.
- Next: continue the AI Brain plan-to-task/orchestration design without weakening safety. Durable task-write idempotency would require a schema-level design and migration; do not fake deduplication with title matching. Keep workflow-step worker read-only until an explicit safe-write design includes atomic idempotency, current owner-policy checks, audit, lease/crash recovery and persisted-effect verification.
- No external messages, email sends, publishing, collection batches, payment or financial actions. Financial execution remains prohibited.


## 2026-12-31 — Cloudflare production rollout confirmed

- Owner-provided Cloudflare Production > Deployments screenshot/text confirms active `gigo-api` Version ID `b984a1fc`, 100% traffic, 0 req/sec, 0% error rate, deployed Dec 31, 2026 03:19:09 UTC.
- Deployment history shows PR #131 task-write verification source as Ready build `282a012e` (03:16:25 UTC); later main documentation builds `6fbf8aad` and `b984a1fc` followed. The latest main deployment is active.
- Deployment status is confirmed; authenticated live UI/runtime smoke test for `tasks_create` -> persisted readback and `tasks_update_status` -> persisted readback is still outstanding. Ask owner to run a harmless test task through the GiGo Assistant and share the result panel. Do not create/delete user tasks on their behalf without approval.
- 0 req/sec is an observed traffic snapshot, not a deployment failure. No external actions or financial operations were performed.


## 2026-12-31 — Live Assistant task verification smoke test passed; PR #132 underway

- Owner completed both authenticated production UI prompts in GiGo Assistant. The create prompt returned a task ID and then used tasks_get for exact persisted readback; title, description, status, priority and timestamps matched. The status-update prompt changed the same task from todo to in_progress and a fresh tasks_get confirmed the persisted status and unchanged description/priority.
- This closes the live authenticated smoke-test gate for PRs #130/#131. The test task is intentionally left in_progress; do not mark it done, cancel it or delete it without owner instruction.
- This verifies task creation/readback and status update/readback through the deployed Assistant. It does not prove a durable multi-step workflow executor, autonomous background task completion, idempotent retry after request interruption or cross-module orchestration.
- PR #132: https://github.com/StanLeeSTT/GiGo/pull/132. Test-only branch test/assistant-autonomy-registry-parity; exact head 68ef544526f0fd586efedb2130c7379de194eead. Adds regression assertions that every available registry tool has a safe explicit autonomy class and every runtime tool remains classified as observe/analyse/draft/internal_execute. Existing registry/runtime handler parity remains covered.
- PR #132 exact-head CI has started. Workflow database concurrency run 52894219525 was observed in progress; no passing full-suite result is claimed yet. Do not merge until all required exact-head checks pass.
- No runtime behavior, schema, migration, owner policy, feature flag, provider setting, deployment, external action or financial permission changed in PR #132. Migration 0069 remains unapplied. Workflow-step executor must remain gated until a separate safe-write/idempotency design and current production flag verification are complete.
- Next engineering sequence: (1) complete PR #132 exact-head CI and merge only after required checks pass; (2) design durable idempotent internal task operations before workflow writes; (3) implement one-step-at-a-time, owner-policy-checked plan-to-task orchestration with persisted checkpoints and exact effect verification; (4) verify pause/fail-closed and recovery behavior; (5) only then revisit bounded workflow execution. Keep external messaging, publishing, collection side effects and financial execution gated; financial execution remains hard-denied.


## 2026-12-31 — PR #133 merged; production task smoke test closed

- Authenticated production UI smoke test passed: task creation followed by exact-ID tasks_get readback verified the persisted creation fields; status update from todo to in_progress followed by a fresh tasks_get verified persisted status and unchanged description/priority. The owner test task remains in_progress; do not complete/cancel/delete without owner instruction.
- This closes the live Assistant task create/readback/update/readback verification gate for PRs #130/#131. It is not evidence of autonomous workflow-step execution, durable retry idempotency, or multi-module orchestration.
- PR #133 (https://github.com/StanLeeSTT/GiGo/pull/133) merged as 2a7dd832cca1b30181e95f59f7c7437334cd15e5 from exact head 00c6a9e9f13649fb3adbd8ce8538c1c45da92353. It adds regression tests requiring every available Assistant registry tool to have a safe explicit autonomy classification and every runtime-exposed tool to stay within observe/analyse/draft/internal_execute. Existing tool-definition/registry/handler parity remains enforced.
- All exact-head checks passed: GiGo checks run 52894625133 (typecheck, build, DB bundle check, full test suite and high-severity dependency audit), TypeScript typecheck run 52894625125, and PostgreSQL workflow concurrency run 52894625128. Initial PR #132 was closed unmerged when its branch needed rebasing after docs-only main commits; PR #133 replaced it and is the merged change.
- No runtime behavior, database schema/migration, autonomy policy, workflow executor flag, provider setting or production Worker implementation changed in PR #133. Documentation commits that record this checkpoint are separate from the tested code change.
- Next AI Brain work: design durable idempotent internal task operations and a safe plan-to-task orchestration loop before any workflow-step writes. Requirements: atomic idempotency keys, owner-policy checks at execution time, pre/post audit, lease/fencing and crash recovery, persisted-effect readback, bounded retries, pause/cancel handling, and clear stop/report behavior. Keep workflow-step executor gated until that design is implemented and tested. Do not apply migration 0069. Keep external messaging, outreach, publishing and collection side effects approval-gated; financial execution remains hard-denied.


## 2026-12-31 — task-write idempotency design checkpoint

- PR #133 merged as `2a7dd832cca1b30181e95f59f7c7437334cd15e5`; exact-head GiGo checks, TypeScript typecheck and PostgreSQL workflow concurrency integration passed. The owner also passed the live authenticated Assistant create → exact readback → status update → exact readback smoke test.
- New branch: `feat/task-write-idempotency-mainline`, based on current main. Added `docs/TASK_WRITE_IDEMPOTENCY_DESIGN.md` only; no implementation, schema, migration, runtime, feature flag or production setting has changed yet.
- Source inspection: `tasks_create` uses a direct authenticated PostgREST insert followed by exact-ID readback, but no durable idempotency key. If the insert commits and its response is lost, retrying the logical operation can create a duplicate. Workflow-plan creation already has DB-enforced owner/key idempotency; task creation does not.
- Design contract: same owner/key/same normalized payload returns the same task ID; same key/different payload fails closed; keys are owner-scoped; no title matching; independent exact-ID readback remains mandatory. Proposed additive DB design is a nullable task idempotency key and payload fingerprint, unique partial index, and narrowly granted authenticated SECURITY INVOKER RPC using auth.uid() and existing RLS.
- Next implementation sequence: (1) trace durable request/tool-call identity so retries reuse the same key; (2) add forward-only migration and RPC; (3) route tasks_create through it while preserving autonomy pre-audit and exact readback; (4) add real PostgreSQL concurrent replay, payload-conflict, cross-owner/RLS/grant and runtime retry tests; (5) run exact-head full CI and review before merge.
- Migration is not applied to production and requires separate explicit owner approval. Do not apply migration 0069 or change the workflow executor flag. Keep workflow-step actions read-only; no external messaging, outreach, publishing or financial execution.
- Temporary production smoke-test task `47bf899f-c987-4619-ad4d-ca5686132646` remains `in_progress`; owner has not yet selected completion or cancellation. Do not change it without that choice.


## 2027-01-01 — PR #134 task-create idempotency implementation checkpoint

- PR #134: https://github.com/StanLeeSTT/GiGo/pull/134, branch `feat/task-write-idempotency-mainline`. At checkpoint head `e7cf2ecf61a4ca33d47edcb909a17a6b6a61bf15`; refresh PR head and CI before continuing.
- Migration `supabase/migrations/0070_task_create_idempotency.sql` adds nullable owner-scoped task idempotency key + immutable normalized payload, partial unique index, and SECURITY INVOKER `gigo_create_task` RPC. Same key/same payload returns the original task; different payload conflicts. It checks authenticated owner, validates inputs and verifies linked project belongs to owner. Function execute grants are revoked from PUBLIC/anon and granted to authenticated.
- Critical retry-identity correction: the original draft derived keys from a database-generated user-message ID, but each retried HTTP submission inserted a new message. Browser `streamAssistantChat` now creates `requestId` once outside the auth-refresh retry closure and sends `request_id` on each attempt. Migration adds unique owner/request-id index and SECURITY INVOKER `gigo_get_or_create_assistant_message` RPC, which returns the same message row on same request/payload and rejects conflicting reuse. Runtime derives task key from owner + stable request UUID + tool-call position.
- Runtime routes Assistant `tasks_create` through the atomic RPC and retains independent exact-ID readback; result reports `already_exists`. Missing stable request identity denies this task create path rather than pretending retries are safe. Legacy messages without request_id continue to be stored using the previous insert path; task create will fail closed for those turns.
- Added static regression assertions in `tests/assistant-live-workspace.test.mjs` covering client/runtime identity flow and migration safeguards.
- CI: initial PR-head GiGo checks failed in Collection engine tests (typecheck/build/DB bundle passed in that run); updated-head CI runs were queued/in progress at last inspection. Inspect fresh run results and logs. The existing workflow DB concurrency suite is not a substitute for task-specific concurrent replay tests.
- Next: run exact-head CI; inspect the SQL and add real PostgreSQL integration tests for duplicate concurrent RPC calls, replay, conflicting payload, request-id collision, cross-owner isolation, RLS and grants. Do not merge until these pass.
- Migration 0070 has NOT been applied to production; no production Supabase mutation or Cloudflare deployment. Keep workflow-step execution read-only/gated, do not apply migration 0069, and keep external messaging/publishing gated and financial execution hard-denied.
- Temporary live smoke-test task `47bf899f-c987-4619-ad4d-ca5686132646` remains `in_progress` pending owner's explicit done/cancel choice.


## 2027-01-01 — task idempotency integration coverage added

- PR #134 includes a new real-PostgreSQL integration script `tests/task-create-idempotency.integration.sh`, run in a separate fresh DB by `.github/workflows/workflow-db-concurrency.yml`. Coverage: owner-scoped same-key replay, payload mismatch rejection, cross-owner isolation, chat request UUID replay/conflict, function grants, and concurrent two-session create convergence.
- First attempt failed at CI database creation because `createdb` tried a Unix socket. Fixed workflow command to use explicit TCP host, user and password. Latest workflow run must be checked for task migration/integration pass; do not infer success from prior workflow-lease concurrency tests.
- Exact-head GiGo checks and separate typecheck workflow passed at commit `4ca7a71503eb76c36c3247091af2bfb7877d1be1` (typecheck/build/DB bundle/full npm tests/dependency audit). That head preceded the TCP fix, and the task-specific PostgreSQL test had not yet completed successfully at that point.
- Latest code/workflow head at checkpoint: `d186217b5c6d5b1016532b7af90af75beb6f2055`; PR #134 remains open/unmerged. Refresh latest PR head and all required checks before proceeding. No production migration applied and no Worker deployment.
- Next: resolve any task-specific PostgreSQL integration failures; run all required checks on exact final head; inspect migration/RPC and verify function grants, RLS, concurrent behavior. Only after passing review should PR #134 be considered for merge. Migration 0070 still requires explicit owner approval before production application.


## 2027-01-01 — PR #134 merged; production idempotency migrations applied

- PR #134 merged to main: squash commit `b671ffb784cd0d17315761744a6797155f8f7ff7`. Final PR test head: `7a9c6b4c3ffa4c3f925ae79cbf03181ce85c66ca`.
- Production Supabase project `evluebrvgleewebddhjl`: migration 0070 `task_create_idempotency` applied (version `20270101191902`); migration 0071 `restrict_task_idempotency_function_grants` applied (version `20270101192026`).
- Migration 0070 provides owner-scoped task idempotency, immutable payload snapshots, atomic task create RPC, stable request UUID persistence/recovery, and identity immutability trigger. Browser request UUID is reused across auth-refresh retry attempts. Runtime passes it through and independently reads the exact persisted task back.
- Migration 0071 revokes default-privilege direct grants: two RPCs are SECURITY INVOKER with anon=false/authenticated=true/service_role=false; trigger function is not executable by anon/authenticated/service_role. Production columns `tasks.idempotency_key` and `tasks.idempotency_payload` verified present.
- Final-head PostgreSQL integration passed for same-key replay, payload mismatch rejection, owner isolation, chat request identity replay/conflict, grants, concurrent two-session create; workflow lease concurrency also passed. Main-branch CI on merge commit passed GiGo checks and Workflow database concurrency.
- Supabase security advisors found no new warnings for the new functions. Baseline project warnings remain: 11 authenticated SECURITY DEFINER functions, six RLS-enabled tables without policies, and leaked-password protection disabled. These are separate follow-up security work.
- Worker deployment has NOT been confirmed yet. Wait for Cloudflare Workers & Pages deployment screenshot showing a new active version after main merge. Then perform authenticated live smoke tests for Assistant task create/readback and status update/readback. Do not state deployed until that evidence is supplied.
- `wrangler.toml` defaults `WORKFLOW_EXECUTOR_ENABLED=false`, but `keep_vars=true` preserves dashboard-managed overrides. Verify actual Cloudflare variable value; do not infer it from the file. Scheduler cron heartbeat is not proof that workflow-step execution is enabled.
- Assistant registry inventory: 62 tools total, 59 marked available, 3 planned (`outreach.send`, `launch.publish`, `commerce.manage_payments`). Registry availability is not the same as external provider connection/credential readiness. Continue connector audit and add integrations with least-privilege scopes and owner approvals.
- No external emails, publishing, payments or other consequential actions were triggered. Financial execution remains hard-denied.
- Next actions: verify active Cloudflare deployment; run authenticated production smoke tests; inventory each internal/external tool against actual provider status and scopes; finish only safe read-only/internal orchestration; retain approvals for external sends/publishing; review baseline Supabase warnings without indiscriminate permission changes.


## Durable internal workflow execution milestone — 2027-01-01

- Started branch `feat/durable-internal-task-workflows` from current `main` after confirming latest main GiGo checks passed.
- Expanded the scheduled workflow worker with one narrowly allow-listed internal mutation: `tasks_update_status`. It accepts exactly `task_id` and a supported status, verifies task ownership before mutation, requires the owner's unpaused state plus enabled/no-approval `observe` and `internal_execute` policies, writes the autonomy audit event before the mutation, performs an owner-scoped state assignment, then reads back the exact task and compares status/completion timestamp before lease-fenced completion.
- The status assignment is replay-safe: a retry re-reads current state, preserves an existing `completed_at` for an already-done task, and does not create duplicate records. Stale leases remain fenced; a side effect followed by a lost lease can be retried safely as a state assignment.
- Assistant workflow creation now validates this exact task-status input separately from empty-input observation actions. New migration `0072_allow_idempotent_internal_task_workflows.sql` extends the owner-authenticated atomic create RPC, validates the task UUID/status and exact JSON keys in SQL, and persists the step class as `internal_execute`.
- `wrangler.toml` now sets `WORKFLOW_EXECUTOR_ENABLED = "true"` so the minute Cron can run bounded, policy-gated workflows after deployment. This does not bypass owner pause/policy checks. With migration 0072 not yet applied, production can continue existing observation workflows but cannot create this new internal action until the migration is deliberately applied.
- Added worker tests for audit-before-write, owner-scoped mutation, exact readback and fail-closed internal policy. Added migration validation coverage. Updated workflow engine docs.
- This is a first safe internal-execution slice, not full autonomy parity: other internal actions, general proactive goal planning, provider health/credential verification, creator-course generation/editor/export/learner delivery and full production smoke tests remain.
- External sending/publishing and financial actions remain excluded; no external messages, publishing or money movement were triggered.
- Next: run full CI on this branch, inspect failures, add more internal action handlers only with per-action schemas and readback tests, review migration 0072, then obtain production migration/deployment evidence before claiming it live.


## Migration 0072 SQL correction — 2027-01-01

- First production application attempt of migration 0072 was rejected by PostgreSQL syntax validation before any schema changes were committed. The migration was not applied; the live migration ledger remains unchanged.
- Root cause: the generated SQL file contained a malformed duplicated fragment because a JavaScript string replacement interpreted a SQL regex end-anchor as a replacement token. Rebuilt the migration from the canonical 0064 function using a callback replacement and corrected the exact JSON object key-count check to a scalar count over `jsonb_object_keys`.
- Added the 0064 and 0072 migrations to the isolated PostgreSQL workflow integration script and added an end-to-end `gigo_create_workflow` assertion that the task-status step is persisted with `action_class = internal_execute`.
- Do not apply migration 0072 to production until this correction PR passes PostgreSQL integration and full CI. The failed attempt did not change production schema or migration history.


## Continuous AI Brain cycle — 2027-01-01

- PR #135 merged as `c68943b2ea4819ea9701a78694866b71d7cdcffc`; the Cloudflare Workers production build check succeeded. `wrangler.toml` enables the minute-based durable workflow executor, which still re-reads owner pause and policy state before every step.
- PR #136 merged as `51c07593d6b1cb1aa40978aa6ddb415fc270c1b8`; corrected migration 0072 passed the isolated PostgreSQL integration suite and was applied to production. The production migration ledger records `allow_idempotent_internal_task_workflows`. The owner workflow RPC remains unavailable to anon and service_role; authenticated owners can create validated plans.
- PR #137 adds a proactive scheduled AI Brain cycle using the existing durable `custom` job type. It reads owner-scoped projects, tasks, research, opportunities, products, offers, partners, leads, approvals, recent jobs and operation events. It can propose at most one small internal workflow.
- The AI cycle is constrained to owner-context task IDs, a preceding owner-scoped read dependency, and status changes only to `in_progress` or `blocked`. It cannot mark tasks done, create/delete records, contact people, send messages, publish or move money. Both `observe` and `internal_execute` must be enabled with no approval requirement and the owner must be unpaused; the workflow worker rechecks those gates again at execution time.
- The proposed plan is checkpointed on the durable job before workflow creation. Retries reuse the saved plan and a stable job-scoped idempotency key. Migration 0073 adds a service-role-only wrapper that binds the job owner to the existing authenticated atomic workflow validator.
- The recurring 30-minute schedule is deliberately not yet inserted. It must wait for PR #137 CI, migration 0073 production application, Worker deployment confirmation and an authenticated production smoke test. Once verified, create one owner schedule with `job_type='custom'` and `job_input.agent_cycle=true`.
- This is a first proactive cycle, not full autonomy parity: it does not create tasks, run research scans, ingest sources, or use external write providers. Further safe internal action handlers and provider adapters remain to be completed.


## Continuous AI Brain activation — 2027-01-01

- Created and read back owner schedule `GiGo Continuous AI Brain Cycle` (ID `959af01a-b538-42dc-b9a7-134c2571c3a4`) in production Supabase. It is enabled, interval 30 minutes, job type `custom`, input `{"agent_cycle":true}`, first due at 2027-01-01 20:19:35 UTC. This is database-scheduled work; it does not depend on an open browser or local laptop.
- Owner autonomy state is unpaused. Both `observe` and `internal_execute` policies are enabled with `require_approval=false`. Each agent cycle re-reads these live gates, and durable workflow execution independently checks policy before action.
- `wrangler.toml` declares `WORKFLOW_EXECUTOR_ENABLED="true"` and a one-minute Cloudflare cron trigger. The last production scheduler heartbeat observed was successful (2027-01-01 19:47:34 UTC). The Cloudflare deployment after commit `9603a511d07f83aa2efeae8fba00ce3f2da48e9a` still needs a fresh dashboard version confirmation before claiming the proactive code is live.
- CI on the merge commit passed: Cloudflare Workers build, typecheck and PostgreSQL workflow concurrency.
- External collection providers currently recorded in production DB: Apify, Decodo and GiGo Safe HTTP Batch are marked configured, but all have null `last_health_check_at` and null `last_error_code`; they are not yet verified healthy. Gmail is a narrow owner-only OAuth send-test integration, not a production campaign sender. Telegram is private-chat capable. Whop management remains paused pending account identity reconciliation. Brevo is listed in the outbound provider catalogue, but the production sender/adapter is not activated. External outreach send, publishing and payment actions remain planned/disabled.
- Creator-course schema and deterministic core exist (video library metadata, caption cues, course/modules/lessons/steps/video refs/assets, rights-aware draft validation and Markdown rendering). The complete user-facing ingestion, curriculum-generation orchestration, lesson editor, export package and learner progress experience are not yet production-complete; keep this marked as a remaining delivery stream rather than claiming completion.


## Creator course production implementation — rebased 2027-01-01

- Rebased the creator-course implementation onto current main so the merged proactive AI Brain and durable workflow changes are preserved; stale PR #138 is superseded by this branch.
- Creator video metadata API is owner-scoped and validates HTTPS source URLs, rights status, and evidence links for licensed/permission-granted sources.
- Caption import accepts WebVTT/SRT, validates duration and cue bounds, and stores cues via an authenticated atomic replacement RPC.
- AI course generation uses rights-aware creator captions, verifies each lesson timecode overlaps imported caption evidence, and saves a structured course draft for editorial review.
- Added structured lesson editing, Markdown download, print-to-PDF, owner-managed learner enrollments, and lesson progress/checkpoint tracking.
- Migration 0074 adds structured course JSON, learner progress tables/RLS, and caption replacement RPC. It is not yet applied to production. Migration 0069 is also still pending production application.
- The isolated PostgreSQL workflow test now applies 0069 and 0074 and exercises caption replacement and learner progress.
- DOCX export and a separate learner-facing course portal remain future work. Do not merge or apply migrations until full CI and PostgreSQL integration pass.

## Creator course merge and production schema checkpoint — 2027-01-01 20:00 UTC

- PR #139 merged to `main` as `aa955875eac03e7c16d70b6a192713c3340f172f`. It supersedes closed, unmerged PR #138 and preserves the proactive AI Brain changes.
- The merged Product Studio creator-course flow includes owner-scoped video metadata, WebVTT/SRT caption import with exact timestamps, rights-aware AI guided-course generation, structured lesson editing, Markdown export, print-to-PDF, learner enrollment and lesson progress tracking.
- Full GiGo checks on the merge commit passed. The separate PostgreSQL workflow concurrency run 266 also completed successfully, including workflow lease concurrency and task-create idempotency/owner-isolation checks.
- Production Supabase migration ledger now records `creator_video_course_factory` (0069) and `creator_course_content_and_progress` (0074), applied at 2027-01-01 19:57:53 and 19:57:58 UTC respectively. Read-only SQL confirms all ten creator-course tables exist and have RLS enabled with owner/learner policies. Caption replacement RPC is SECURITY DEFINER but executable only by authenticated (anon=false, service_role=false); it checks auth.uid() and the owner-scoped video.
- The course schema and UI/API code are merged, but the owner-provided Cloudflare screenshot still shows active Worker version `28b37182`, built before PR #139 merged at 19:57:35 UTC. Do not claim the creator-course routes/UI are live until a post-merge Cloudflare deployment is confirmed and authenticated create/list/caption/generate/edit/export smoke tests pass.
- First AI Brain schedule is enabled for 20:19:35 UTC. At the 19:59:34 UTC heartbeat check it had not yet become due; no `agent_cycle=true` job or run was recorded. Heartbeat success alone is not evidence that the first proactive cycle ran.
- Remaining creator-course gaps: DOCX export and a learner-facing course portal are not implemented. Generated courses remain drafts for editorial/commercial review; no publishing or selling is automatic.
- The user explicitly reaffirmed the intended GiGo autonomy goal: complete and verify tasks, research and contact relevant people, send messages, publish content, coordinate follow-ups and resume durable workflows continuously without an open browser/laptop. Build these capabilities with per-action validation, audit, idempotency, provider health and owner policy controls. Keep the shared outbound cap at 30 recipient attempts per Africa/Lagos day and financial execution permanently denied. External send/publish adapters remain unavailable until provider scopes, consent/suppression, approvals, signed events and delivery verification are implemented.

## Outbound quota migration application blocker — 2027-01-01 20:02 UTC

- Production audit confirms the shared outbound quota objects from migration 0060 are absent: `owner_outbound_send_policy`, `outbound_daily_usage` and `outbound_send_attempts` do not exist. Migrations 0060 and 0062 are not in the production migration ledger.
- A controlled attempt to apply `0060_shared_outbound_quota.sql` via the Supabase migration tool failed with PostgreSQL syntax error 42601 while compiling the PL/pgSQL body of `private.gigo_set_outbound_send_policy`. No successful migration result was returned; do not assume any objects were created. Re-check table existence and migration ledger before any retry.
- Do not bypass the failure by manually inserting migration ledger rows or by enabling any sender. Reproduce the migration against isolated PostgreSQL, inspect the exact function DDL/tool statement handling, correct the source migration if needed, and run the shared-quota integration tests before reapplying.
- Outbound sending remains disabled. The existing Brevo key is transactional-only; the adapter only calls `/v3/smtp/email`, and the adapter registry is empty. Partnership/marketing outreach requires a separate Brevo Marketing API integration and separate least-privilege key after implementation review. Do not create that key or configure the proposed Reply-To until the owner reviews and explicitly approves activation.


## Creator-course permissions hardening — 2027-01-01

- Production migrations 0069 and 0074 are applied and their creator tables have RLS enabled.
- Production ACL inspection found anon SELECT privileges on the creator tables despite owner-only RLS policies. Follow-up migration 0075 revokes anon table access, explicitly grants authenticated/service_role access, and converts `gigo_replace_creator_caption_cues` to SECURITY INVOKER so it operates within the caller's RLS context.
- Migration 0075 is pending CI and production application. Do not declare creator-course production ready until anonymous table grants are false, the caption RPC is SECURITY INVOKER, and authenticated caption import/readback passes.
- Existing baseline Supabase advisor warnings remain; the new caption RPC warning should disappear after migration 0075.


## Creator-course security hardening complete — 2027-01-01

- PR #142 merged as `2b2c663c02cc358a0a8b36b72a701a3c9da57ae3`; isolated PostgreSQL integration passed, including authenticated-role caption replacement and anonymous table privilege assertions.
- Production migration 0075 `harden_creator_course_permissions` applied successfully.
- Production ACL verification: all ten creator library/course/caption/enrollment/progress tables have RLS enabled; anon SELECT is false; authenticated SELECT and INSERT are true; service_role SELECT is true.
- Production caption RPC verification: `gigo_replace_creator_caption_cues` is SECURITY INVOKER; anon EXECUTE false; authenticated EXECUTE true; service_role EXECUTE false.
- Authenticated production DB smoke test successfully inserted two timestamped caption cues, read back cue_count=2, and removed the temporary test video; readback confirmed zero temporary rows remain.
- Supabase security advisor count returned to the prior baseline: 11 authenticated SECURITY DEFINER function warnings, six RLS-enabled tables without policies, and leaked-password protection disabled. No creator caption RPC warning remains.
- Remaining creator-course production gate: deploy the latest Worker code, then test the authenticated HTTP video metadata, caption import, AI course generation, Markdown export, and learner progress endpoints end-to-end.


## Continuous AI Brain schedule and creator-course production smoke tests — 2027-01-01

- Cloudflare Workers production build for creator-course + proactive AI Brain merge commit `aa955875eac03e7c16d70b6a192713c3340f172f` completed successfully. This confirms the main Worker build/deploy pipeline accepted the merged code; exact active Worker version ID still needs dashboard confirmation.
- A single enabled owner schedule named `GiGo Continuous AI Brain Cycle` exists in `operation_schedules`, type `interval`, interval 30 minutes, job type `custom`, input `{"agent_cycle":true}`. It was created at 19:49:35 UTC; first scheduled run was due at 20:19:35 UTC. Do not insert a duplicate. Verify `last_run_at`, matching jobs and any created workflow after the due time.
- Production authenticated-role DB smoke test for caption import succeeded: two timestamped cues stored and read back; temporary source row and cues cleaned up.
- Production authenticated-role DB smoke test for course content, learner enrollment and lesson progress succeeded: one progress row read back at 40%; temporary course, enrollment and progress rows were removed.
- Production table ACLs and caption RPC permissions were verified after migration 0075. Anonymous table SELECT and RPC EXECUTE are false; authenticated table access and RPC execute are true; caption RPC is SECURITY INVOKER.
- Remaining end-to-end gate: verify the active Worker version and exercise authenticated HTTP routes in the signed-in app; then inspect the first scheduled AI Brain cycle's job/workflow/readback evidence.


## Shared outbound quota migration repair — 2027-01-01 20:08 UTC

- PR #144 merged to `main` as `71a8077c73829e6fbb2bfc51ed591d88457f9b01`.
- Reproduced migration 0060's SQLSTATE 42601 in a rollback-only production SQL transaction. The root cause was the staged-ramp `CASE` expression in the PL/pgSQL IF condition; parenthesizing the CASE expression resolves the parser error.
- Migration 0060 now stores `recipient_count` on every attempt and exposes an atomic three-argument reservation RPC that reserves an exact frozen recipient count. The existing two-argument Gmail test-send call remains supported as a one-recipient wrapper. Shared quota is provider-neutral across Gmail, Brevo and Resend, Africa/Lagos-day based, staged 10 → 15 → 20 → 30, and hard-capped at 30.
- Added a real isolated PostgreSQL integration test covering the initial paused policy, staged increase enforcement, global unpause, mixed-provider shared counting, exact 30-recipient ceiling, atomic over-limit rejection, and no refund for rejected/unknown outcomes.
- PR checks passed: GiGo checks run 2990 (typecheck, build, DB bundle check, full Node tests and high-severity dependency audit) and Workflow database concurrency run 319 (durable workflow lease concurrency, task idempotency/owner isolation, and shared outbound quota PostgreSQL integration).
- The corrected migration was also executed inside an explicit BEGIN/ROLLBACK transaction against production to verify all DDL and function bodies parse. The transaction was rolled back; this did not apply migration 0060 or create persistent quota objects. Re-check production table existence and migration ledger before any application.
- Outbound sending remains disabled. No email or other external message was sent, no provider adapter was activated, no API key or Reply-To setting was changed, and financial execution remains permanently denied. The quota primitive is not a sender.
- Next: verify the first scheduled AI Brain cycle after its due time; confirm current Worker deployment and authenticated production smoke tests; then plan production application of migration 0060 in correct migration order with a fresh readback. Do not activate a sender as part of migration rollout.


## Shared outbound quota production schema application — 2027-01-01 20:09 UTC

- After PR #144 merged and its full checks passed, applied migration `0060_shared_outbound_quota.sql` to production Supabase using the migration tool. The migration ledger now contains the applied `shared_outbound_quota` entry.
- Read-only production verification: all three quota tables exist and have RLS enabled; both recipient-count and backward-compatible single-recipient reservation RPC overloads exist; the result-finalization RPC exists.
- Production ACL verification passed: anon cannot execute owner-policy, reserve or finalize functions; authenticated can change only the owner policy; service_role alone can reserve/finalize attempts. Authenticated can read only the owner policy table and cannot read the shared usage ledger.
- The production owner-policy table currently has zero rows, and the outbound attempt ledger has zero rows. No quota was initialized/unpaused, no provider attempt was reserved, and no email or other message was sent.
- This applies only the shared quota primitive. Gmail OAuth migration 0061 remains separate/unapplied; Brevo marketing delivery, suppression/consent checks, signed webhooks and provider adapters remain unimplemented or inactive. Do not enable any sender or configure the proposed Reply-To as part of this work.
- Next: verify the first scheduled AI Brain cycle due at 2027-01-01 20:19:35 UTC, then continue post-deployment authenticated smoke tests and provider readiness verification without consuming Apify/Decodo quota.


- Post-migration Supabase advisor review (2027-01-01 20:09 UTC): the two new service-only ledger tables (`outbound_daily_usage`, `outbound_send_attempts`) are included in the existing RLS-enabled/no-policy INFO group; this is intentional because neither anon nor authenticated has table access and only service_role receives table grants. The quota functions did not add a new exposed SECURITY DEFINER warning. Existing project-level findings remain (11 authenticated SECURITY DEFINER functions, leaked-password protection disabled, plus existing performance lints); do not describe the overall project as warning-free or make broad permission changes without targeted review.


## Continuation checkpoint — 2027-01-01 20:13 UTC

### Continuous AI Brain
- Production schedule `GiGo Continuous AI Brain Cycle` (`959af01a-b538-42dc-b9a7-134c2571c3a4`) is enabled. Scheduler heartbeat was `success` at 20:11:35 UTC.
- First due time is 20:19:35 UTC (21:19:35 Africa/Lagos). At 20:12:23 UTC, no agent-cycle job existed and `last_run_at` was null. This is expected before the first due time, not evidence of a failed cycle.
- The scheduled cycle code reads owner-scoped projects, tasks, research, products, offers, partners, leads, approvals, recent jobs and operation events. It checks the unpaused owner state and observe/internal_execute policies before asking the model for at most one validated, reversible internal workflow. It cannot create tasks, mark tasks done, contact people, publish, spend or perform financial actions.
- Next verification: after 20:19:35 UTC, read back schedule `last_run_at`, the exact `custom` job with `input.agent_cycle=true`, its progress/checkpoint/provider/model/result, any created internal workflow and its step execution/audit events. Heartbeat alone is insufficient.

### Creator Video Course Factory
- Production schema contains all ten creator tables: video metadata, caption cues, courses/modules/lessons/video refs/steps/assets, enrollments and learner progress. The existing handoff records migrations 0069, 0074 and 0075 applied and the authenticated-role caption/progress DB smoke tests passing.
- Latest read-only production counts are all zero: videos, caption cues, courses, enrollments and progress. No real creator course has been authored yet.
- Product Studio currently supports owner video metadata, creator-supplied WebVTT/SRT captions, AI course generation from timestamped rights-cleared caption evidence, structured JSON editing, Markdown export, browser print/Save PDF, owner-managed enrollments and progress tracking.
- Confirmed release gaps: DOCX export is not implemented; there is no learner-facing course portal/login experience; learner RLS policies exist but the current Product Studio enrollment/progress UI is owner-side management only. The Worker HTTP authenticated smoke test also remains outstanding.
- Do not mark a third-party video commercially cleared without an HTTPS licence/permission evidence link. Do not download footage or bypass platform restrictions. Keep owner editorial approval before any commercial release.

### Research-provider readiness
- Production `collection_providers` currently has three configured records. Apify and Decodo both report `owner_quota_required`; no health check has been recorded. GiGo Safe HTTP Batch is `public_web_permitted`, but its quota state is `unknown` and no health check has been recorded.
- Do not spend Apify/Decodo quota or claim a provider is verified-ready. Next safe step is a no-cost, bounded health check of GiGo Safe HTTP Batch, then update provider health metadata only if the check is actually successful.

### Verification boundaries
- The Cloudflare Worker HTTP endpoint could not be independently fetched through the available web retrieval route; this is not a confirmed outage. Cloudflare dashboard screenshot / signed-in browser smoke test is still needed to prove the active Worker version and authenticated API behaviour.
- No provider quota was consumed, no outbound message was sent, and no financial action occurred during this checkpoint.


## Analytics dashboard redesign — 2027-01-01 20:19 UTC

- PR #147 merged to `main` as `04a10566787d30e126b5acf025aff0926add8811`.
- Replaced the old count-card-first Analytics page with a responsive dark operations dashboard inspired by the owner's reference image: headline KPI cards, workspace activity bars, task-status distribution, commercial pipeline record bars, and a detailed owner-scoped module inventory table with direct module links.
- Preserved the existing Whop account verification, verified sales-event reporting, partner attribution and webhook delivery diagnostics below the dashboard.
- All charts are derived from the existing owner-authenticated module API responses. The commercial chart explicitly says it is not a conversion funnel. The page does not invent historical growth, revenue, profit, ROI or conversion figures; verified Whop event amounts remain separated and are not an accounting ledger.
- Added responsive mobile/tablet layouts, restrained panel/bar animations and reduced-motion support.
- Verification on final PR head `17283778aba4818eb3cde65579d5bc4834851c14`: GiGo checks passed, TypeScript/browser-JS validation passed, and PostgreSQL workflow concurrency/shared outbound quota integration passed. An earlier intermediate run failed only because a legacy test asserted the former page description; the original description was preserved in metadata and the final-head checks passed.
- PR merge does not deploy the Cloudflare Worker automatically in this workflow. Confirm the post-merge Worker deployment and perform a signed-in browser smoke test before calling the redesign live.

## Continuous AI Brain first scheduled cycle — verification still pending — 2027-01-01 20:20 UTC

- The enabled schedule `GiGo Continuous AI Brain Cycle` (`959af01a-b538-42dc-b9a7-134c2571c3a4`) reached its first due time at 20:19:35 UTC.
- Read-only production query at 20:20:03 UTC still showed `last_run_at=null`, no `agent_cycle=true` job, and the most recent scheduler heartbeat at 20:19:34 UTC. This is not evidence of an AI cycle; it may simply be awaiting the next scheduler tick.
- Re-check after the next heartbeat. If the due schedule remains undispatched, inspect scheduler logs and schedule-dispatch logic before changing the interval or inserting another schedule. Never create a duplicate schedule. A successful heartbeat alone is not proof that AI Brain ran.


## AI Brain service-role compatibility repair — 2027-01-01 20:27 UTC

- Production first cycle created durable job `fccbf3c5-8e87-4df6-8acf-b33c206655ff` at 20:20:34 UTC and the model prepared a validated plan (`agent_plan_prepared`) to read tasks and start the existing verification task. The workflow-creation RPC returned HTTP 403 `service role required`; the job was safely moved to `waiting_for_worker`. No workflow/steps were created and the target task `6e2348dd-6e39-41d2-a7a2-4a16719f6ba6` remained `todo`.
- Root cause: Worker `serviceRest` uses the modern Supabase `sb_secret_*` API key in the `apikey` header. Supabase maps this non-JWT key to Postgres `service_role`, but it does not populate the legacy JWT claim `request.jwt.claim.role`. Migration 0073's explicit claim check was incompatible with modern secret keys.
- PR #148 merged as `9d5ac4f2d16418810185e294d02ed5e816ebc02a`. Migration `0076_secret_key_compatible_agent_workflow.sql` was applied to production project `evluebrvgleewebddhjl`.
- The wrapper remains SECURITY DEFINER and its EXECUTE ACL is the authorization boundary: production verification confirms anon=false, authenticated=false, service_role=true; the old JWT role-claim check is absent. The wrapper continues to set the explicit owner subject transaction-locally and delegates to the existing validated owner-bound workflow creator.
- Final PR-head verification `9541ba23569b617933ad577124632429e46ff248`: GiGo checks, TypeScript/browser JS checks and isolated PostgreSQL concurrency/owner-isolation/shared-outbound-quota/creator-course integration all passed. The new PostgreSQL integration additionally proved service_role can create an owner-bound workflow through the wrapper while anon/authenticated cannot execute it.
- The existing durable job remains in `waiting_for_worker` with its validated plan checkpoint and next retry scheduled at 20:31:35 UTC (21:31:35 Africa/Lagos). Do not create a duplicate job or workflow. Re-read the exact job after retry; confirm workflow/step rows, task read/update/readback, audit and job completion. The retry should reuse the saved plan rather than call the model again.
- No outbound email, external contact, publication, spend or financial execution occurred.


## Continuous AI Brain — first end-to-end scheduled cycle verified — 2027-01-01 20:33 UTC

- After applying migration 0076, the existing durable job `fccbf3c5-8e87-4df6-8acf-b33c206655ff` retried successfully at 20:32:34 UTC. It reused its saved `agent_workflow_request` checkpoint; the saved-plan recovery path reported provider `saved-agent-plan`, model `workflow-recovery`, and did not need to generate a second plan.
- The job is `completed`; checkpoint stage is `completed`; result identifies workflow `760d1fcc-06b2-4c4d-89dd-be8e175fe2ce` (`Start verification task`). Exactly one workflow was created for the job.
- Workflow status is `completed`. Both dependency-ordered steps completed with attempt_count=1:
  1. `tasks_list` (observe): read 3 owner-scoped tasks; stored serialized result, SHA-256 evidence and audit event.
  2. `tasks_update_status` (internal_execute): moved existing task `6e2348dd-6e39-41d2-a7a2-4a16719f6ba6` (`Verify project and task tool execution`) from `todo` to `in_progress`; exact owner-scoped readback matched and evidence SHA-256 was stored.
- Two workflow audit events are recorded. The final task status is `in_progress`; the workflow and durable job are both `completed`. No task was marked done. No external contact, email, publishing, spending or financial action occurred.
- This is the first production proof of the intended chain: scheduled dispatch → AI planning → durable saved plan → service-role workflow creation → leased read step → audited internal write → exact readback → completed workflow/job. Continue monitoring repeated cycles and add more safe, bounded action types only with corresponding tests and owner policy gates.

### Analytics deployment follow-up
- Analytics redesign PR #147 is merged and its checks passed. It is implemented in `public/analytics.html`, `public/analytics.js` and `public/styles.css`.
- Cloudflare Worker deployment and signed-in browser verification have not yet been independently confirmed in this session. Run `npx wrangler deploy` from the repo root, then verify the Analytics page and its owner-scoped API requests in the deployed Worker. Do not describe the redesign as live until that check passes.


## Analytics operational activity expansion — 2027-01-01 20:38 UTC

- PR #149 merged to main as `418a8f7662f83b8e561917148330fff3c3dc1202` after checks passed.
- Extended the deployed Analytics dashboard with a seven-day operational activity chart and a recent operations feed using the authenticated owner-scoped, read-only `GET /api/v1/operations/events` audit endpoint. It reports the latest 100 records returned by that feed; empty days are explicitly described as zero recorded events, not proof of no business activity.
- New view displays event severity, title, detail and timestamp. It uses only persisted audit events; no synthetic counts, financial metrics, schema migrations, provider calls or external actions were introduced.
- Verification: PR-head `GiGo checks` passed (including typecheck, build, DB bundle check, full Node test suite and high-severity dependency audit); TypeScript typecheck passed; PostgreSQL workflow concurrency/lease, task idempotency/owner isolation and shared outbound quota integration passed.
- This Analytics enhancement is merged but still requires confirmation in the next Cloudflare production deployment and signed-in browser session. The user's earlier Cloudflare screenshot showed active Worker version `f94eec77`, which predates this PR merge; do not claim this follow-up chart/feed is live until the subsequent deployment is verified.


## Glass AI workflow console and creator DOCX export — 2027-01-01 20:52 UTC

- PR #150 merged to main as `48a1e325b5c25096e19466da9b240b0d9e8a83c0`.
- AI Assistant page now includes a translucent glass-style live workflow sequence. It consumes the existing authenticated SSE runtime events (tool_started, tool_finished, tool_skipped), shows module/tool names and timestamps, highlights currently running steps, differentiates completed/failed/skipped states, includes concise failure reasons, and labels interrupted in-flight actions as outcome unknown rather than success. Existing module map, live preview and activity stream remain. Responsive and reduced-motion CSS included.
- Creator Course Factory now has dependency-free OpenXML DOCX generation in `src/product-factory/course-docx.ts`, an authenticated owner-scoped `GET /api/v1/creator/courses/:id/export/docx` endpoint, and Word export buttons in the course editor and course cards. It reuses the validated Markdown renderer to preserve course outcomes, exact source video timecodes, learner steps, outputs, checkpoints, common mistakes and source links. No paid library or external conversion service.
- Verification at PR head `e7f33d6fcda699712678e9c3445e8e8dc6d79bc7`: GiGo checks passed (typecheck, build, DB bundle check, full Node tests and high-severity dependency audit); TypeScript/browser JS checks passed; PostgreSQL workflow lease concurrency, task idempotency/owner isolation and shared outbound quota integration passed. DOCX ZIP/OpenXML structure and content are covered by `tests/course-docx-export.test.mjs`.
- Cloudflare production deployment and signed-in browser verification are pending. User's previous Worker screenshot showed version `f94eec77`, which predates PR #150. Do not claim the glass console or DOCX endpoint is live until Cloudflare's active version is newer and a real signed-in browser export opens successfully.
- Remaining creator course work: learner-facing portal/authenticated learner route; enrollment UX currently supports owner-managed records and learner progress tables, but there is no learner course player. Plan RLS policy review first; learner must only read courses they are explicitly enrolled in. Keep owner edit/export endpoints owner-only. No invitations or emails should be sent without approval.


## Partner-led course commercialization — 2027-01-01 21:30 UTC checkpoint

- Work is in draft PR #151: https://github.com/StanLeeSTT/GiGo/pull/151 (branch `feat/partner-course-whop-pipeline`). It is intentionally still a draft; the complete Whop distribution orchestrator and learner portal are not finished.
- Production Supabase migrations 0077 and 0078 were applied to project `evluebrvgleewebddhjl`. New tables: `creator_partner_authorizations`, `creator_course_distributions`; creator videos/courses now have partner + authorization foreign-key bindings.
- Partner grants store written-evidence URL, confirmation method, identity-confirmed flag, allowed platforms/uses, restrictions, effective/expiry dates, verified owner and revocation. Partner course generation now rejects inactive/expired/revoked/mismatched authorizations and requires `derive_course`, `commercial_distribution`, `promote_course_link`; every selected partner video must be bound to the same partner and grant and carry `permission_granted` or `licensed` rights.
- Product Studio has partner authorization capture and partner/authorization selectors for videos and courses. Owner attestation is required; do not claim a URL itself verifies a partner's identity or signature.
- Distribution rows are RLS enabled, owner-readable and Worker-service-role write-only. A live SQL permission check initially showed inherited authenticated INSERT/UPDATE grants; migration 0078 explicitly revoked these and verified: anon SELECT=false, authenticated SELECT=true, authenticated INSERT/UPDATE=false, service_role INSERT=true. No authorization or distribution rows exist yet.
- Whop account lookup confirms the connected GiGo seller account is active and currently has zero products. No product, price, checkout link or public listing was created.
- Whop management now supports durable-approval-gated hidden one-time variant creation (`POST /variants`) and separate checkout configuration creation (`POST /checkout_configurations`); product creation is forced hidden and product visibility changes remain separate approvals. Tests cover approval payloads, exact endpoints, idempotency and hidden variant creation. These are backend primitives; no orchestration UI/manifest actions have yet connected the steps.
- Latest completed CI at PR head `4def8ae552549e2f06f06f926d676eb012d38387`: GiGo checks + typecheck passed. PostgreSQL concurrency workflow passed on preceding code SHA `772614f95191e9cd6dd564d52da02b90aa417abe`; rerun triggered by Whop action additions is in progress. A docs-only commit then triggered another CI run.
- Collection provider readiness remains unverified: GiGo Safe HTTP Batch is configured with quota state unknown and no health check; Apify and Decodo require owner quota. No paid quota used. Current collection actor catalog has generic permitted public-page metadata, public creator search and official YouTube creator discovery; platform-specific Instagram/TikTok scraping is not verified-ready.
- Remaining critical work before calling this complete: (1) distribution manifest API and orchestration of approved hidden product → approved one-time variant → approved checkout → approved visibility; (2) save/reconcile every Whop ID and purchase URL idempotently; (3) signed Whop purchase event → course entitlement mapping; (4) learner authentication/course player/progress with purchase verification; (5) partner-facing link handoff and promotion status; (6) test with Whop sandbox before any production publish. No automatic messages or live publishing without explicit approvals.


## Partner acceptance UX correction — 2027-01-01 22:20 Africa/Lagos

- User clarified that course-related authorization should be part of the Partners & Outreach acceptance process, not a separate Product Studio authorization form. A partner accepting the partnership should already understand the course is based on their agreed video library and that the resulting course will be sold through Whop, with the partner sharing the purchase link to followers.
- Implemented on branch `feat/partner-course-whop-pipeline` / draft PR #151. Partners page now has a "Course partnership terms" acceptance section with partner selection, written acceptance evidence URL/type, covered platforms, scope/revenue-share/cost/restriction notes, identity verification and explicit checkboxes for course derivation, commercial distribution and purchase-link promotion. Submission records the accepted terms against that partner using the existing owner-scoped authorization endpoint.
- Outreach Studio partnership guidance now explains original course creation from the partner's agreed video library, Whop sale, partner link promotion and written negotiation of revenue share, direct costs, attribution, source/video scope, restrictions and duties.
- Product Studio's separate authorization capture form was removed. When the owner selects a partner for a video or course, Product Studio automatically binds the active accepted agreement; no second authorization entry is required. Private non-partner courses remain supported.
- Important boundary: a generic "yes" to partnership is not sufficient for course commercial use. The written acceptance evidence must explicitly cover the three course uses and the platforms/scope. Owner must verify evidence; do not treat the evidence URL alone as cryptographic proof or claim the partner directly signed through GiGo.
- UI/test/docs updates committed on branch through `b52e088b079383a295835f7bd47334ce69ed8475` (docs checkpoint); partner UX and tests updated immediately before this. Latest CI runs are still in progress; inspect final run results before PR readiness. No production migration or Whop publication was performed for this UX change.
- Next: verify browser/DOM behaviour and test run; fix any failures; continue building the Whop distribution orchestrator, signed purchase-to-course entitlement mapping, learner portal and partner purchase-link handoff. Keep PR draft until the end-to-end workflow is tested.


## Whop purchase fulfilment and learner portal milestone — 2027-01-01 22:55 Africa/Lagos

- Continued on `feat/partner-course-whop-pipeline` / draft PR #151. No merge, production deploy, production migration, real Whop product/variant/checkout, partner message or live sale has been made.
- Migration 0079 adds `creator_course_entitlements` and buyer identity fields on the server-only Whop event ledger. Raw buyer email is never stored; the signed webhook hashes a valid checkout email and captures the provider buyer ID when available.
- After idempotently saving a verified signed Whop event, the webhook invokes service-role RPC `gigo_apply_whop_course_entitlement`. Only an exact match on the published distribution's Whop product ID AND variant/plan ID can grant access. Payment ID is unique per owner; duplicate delivery cannot duplicate entitlements. Refund/dispute events revoke active access. The RPC also refuses to restore access if a refund/dispute event arrived before a delayed success event. Missing buyer identity is recorded but does not grant access.
- Migration 0080 adds learner-only RLS read policies for courses/modules/lessons/video refs/steps/assets, a unique learner enrollment per course, and an authenticated claim RPC. The learner endpoint requires a confirmed Supabase email, hashes it, claims matching active purchases and creates enrollment rows. No raw email is returned or stored by the new entitlement ledger.
- Added `GET /api/v1/creator/learner/courses` and `POST /api/v1/creator/learner/progress`. The progress route first verifies the caller's active enrollment, derives owner/course IDs server-side and upserts only the requested lesson progress.
- Learning page now has a Purchased Courses section, displays entitled modules/lessons and lets learners mark lessons complete. This is a first functional UI; source-link rendering, rich checkpoints, learner-specific sign-in/onboarding polish and live test remain.
- Whop webhook route now distinguishes event-ledger storage failures from post-storage entitlement-processing failures and returns retryable 503 for either. Webhook tests cover hashed identity, idempotent event + RPC processing, and retry behavior.
- CI: completed `GiGo checks` and TypeScript typecheck passed on SHA `8f1d7e32d77630b2e070556de6e867242c9069d4`; its PostgreSQL workflow concurrency job was still running at last check. Newer code adds out-of-order refund protection, expanded tests and docs; its full checks were queued/running and must be rechecked before merge. Earlier CI failures were test fixture mismatches (incorrect expected email hash and missing customer ID), corrected in later commits.
- Critical next work: run/review migrations 0079–0080 in isolated PostgreSQL and only then apply to production after successful checks; implement distribution creation/approval orchestrator and exact Whop product→variant→checkout→visibility reconciliation; partner purchase-link handoff; verify signed webhook event and entitlement against a sandbox/test purchase; complete learner source links and progress display. Keep PR draft until end-to-end tests pass.


## Whop distribution draft UI checkpoint — 2027-01-01 23:10 Africa/Lagos

- Added owner-only `GET/POST /api/v1/creator/course-distributions`. Draft creation validates course UUID, positive bounded one-time price, currency, idempotency key, configured seller account, ready/commercial-review course state, exact partner/authorization binding, active grant, effective/expiry dates and all three required uses. Service-role writes only; authenticated owner uses creator API for read and cannot directly write distribution rows.
- Added Product Studio Whop Distribution panel: choose a ready partner course, set price/currency, save a private draft, and inspect draft state/IDs/checkout URL. UI explicitly says no Whop product or checkout is created by saving a draft.
- Latest completed CI checkpoint before these UI commits: GiGo checks, TypeScript and PostgreSQL workflow concurrency passed on SHA `3869e6591af73e580eaff77e4518fd4f830ae5e6`. TypeScript passed on subsequent SHA `9b8858743825ee43b8fdcd98aa829710f93e769d`; its full checks were still running. UI changes trigger additional checks through SHA `f9fe220401336016992fd15143df58a28a4080ba`, queued at last check. Recheck latest head runs.
- Migrations 0079–0080 remain branch-only and not applied to production. PR #151 remains draft. No product, variant, checkout, live listing, partner notification or live sale was created.
- Remaining: finish ordered durable approval orchestration for product→one-time variant→checkout→visibility, reconcile returned Whop IDs/checkout URL to distribution, partner link handoff and promotion state, validate migrations 0079–0080 with production-like PostgreSQL then apply only after green checks, test a Whop sandbox purchase/refund/dispute and verify learner claim + progress end-to-end. The Learning page now shows purchased courses and supports lesson completion, but needs polish/source links and live test.


## Whop course distribution stage planner — 2027-01-01

- Added `src/product-factory/whop-distribution.ts`, a deterministic, side-effect-free stage planner for the course commercialization pipeline.
- The planner emits exactly one next action in order: create hidden product → create hidden one-time variant → create checkout configuration → separately publish product. It returns `complete` only when a verified product ID, variant ID, HTTPS Whop checkout URL and publication timestamp are all present.
- Every stage receives a stable idempotency key derived from the distribution UUID and stage. IDs are prefix-validated; course title, price, currency and checkout host are validated before an action can be prepared.
- Added `tests/whop-course-distribution.test.mjs` covering stage ordering, hidden defaults, one-time billing, stable idempotency, provider-result parsing, invalid identifiers and invalid commercial inputs.
- This is the deterministic orchestration core only. It does not call Whop, create approvals, mutate distribution rows, publish a listing or message partners. The existing durable Whop approval/execution endpoints must be called separately for each returned action; the provider result must be reconciled into the distribution row before the next stage is planned.
- Added on branch `feat/partner-course-whop-pipeline`, draft PR #151. Latest observed head: `9b7d68abdca2fa1c4b96c1ba1c3ba8cf807245d1`. CI workflows were still running at the time of this checkpoint; recheck all three before relying on the change.
- Next engineering work: integrate the planner with owner-scoped distribution stage/execute API endpoints, persist each approval ID and provider result idempotently, then wire Products UI actions. Do not merge, deploy, create a real Whop product/variant/checkout, publish, or send partner messages until the complete chain is reviewed and tested.


## 2027-01-02 — Whop native Courses authoring + image-generation review

- Confirmed the connected Whop seller account through the Whop connection: biz_pagcSD5ID907lo. It is active, but the account currently has zero products and zero price variants. This is evidence of a connected account, not evidence that GiGo's Cloudflare Worker API key has all publishing scopes.
- Confirmed Whop's built-in Courses app in the public app directory: app_0vPZThfBpAwLo ("Courses"). Whop's currently documented course-authoring API is still exposed through supported legacy REST resources: POST /experiences, POST /courses, POST /course_chapters, POST /course_lessons, plus PATCH /courses/{id}. The key scopes to verify on GiGo's Worker API key are experience:create and courses:update; product/variant/checkout scopes are separate.
- Added src/product-factory/whop-course-content.ts, a side-effect-free manifest builder that maps a reviewed GuidedCourse into a private Whop Courses experience, hidden course, chapters and original text lessons. Lessons retain the partner video URLs and exact timestamps; GiGo does not copy/download third-party source footage. Added unit tests.
- Extended src/integrations/whop-management.ts with durable-approval-gated actions for creating a private Courses experience, hidden course, chapters and text lessons, and for separately changing course visibility. Product creation now validates experience_ids, allowing the Whop product to grant access to the course experience. These are backend primitives only: the complete distribution orchestrator, durable stage/result reconciliation, Product Studio upload button and partner link handoff are not yet implemented. No Whop mutations were executed.
- CI at code checkpoint c5f596948c2feccb6e9814135d9c791da251eaa1 had one failing test: the new test intentionally supplied is_public=true to verify the Worker forces it private, while the first implementation rejected the request. Corrected the normalizer to accept a boolean input but always force is_public=false and notifications_enabled=false on the provider request. Recheck the full CI suite on the latest PR head before continuing; do not merge or deploy while checks are missing or failing.
- Webhook status: the Worker already contains signed webhook verification and owner-only read-only diagnostics for webhook configuration/deliveries. The connected Whop connector exposes account/product reads, but this session did not obtain the authenticated Worker owner session needed to query the Worker diagnostics. Therefore the actual configured webhook endpoint, enabled state, event subscriptions and latest delivery success still need live verification.
- Gmail status from code inspection: GiGo has an owner-only Gmail OAuth flow requesting only gmail.send, encrypted refresh-token storage, a one-recipient self-test, sender identity confirmation and a shared daily quota. Campaign/partner email sending is explicitly disabled; no partner email has been sent. The Gmail connector available in ChatGPT is separate from GiGo's own Gmail OAuth credentials.
- Image generation baseline: GiGo already has a private Image Studio path using Cloudflare Workers AI @cf/black-forest-labs/flux-1-schnell, 4 steps, a conservative 400-Neuron reservation per image and an 8,000-Neuron daily owner budget (20 reserved attempts/day). It is text-to-image only today.
- Image-to-image candidate: Cloudflare Workers AI @cf/black-forest-labs/flux-2-klein-4b supports up to four reference images and a fixed 4-step workflow using multipart input. Cloudflare documents 10,000 free Workers AI Neurons/day on Workers Free. This is the strongest no-new-provider-key candidate for reference-based image work, but model access, real image quality and actual per-job neuron consumption must be tested before enabling it. Preserve originals and use explicit review; generative edits must not be represented as guaranteed property-faithful enhancement.
- Kaggle GPU is suitable only as an optional manually started batch/experiment worker: its sessions are time-limited and GPU availability may queue. It is not a dependable always-on GiGo endpoint. Comfy Cloud's current free allowance is a small trial (five runs); its production API requires a paid plan, so it is not the $0 always-on route.
- Recovered from prior project discussions: (1) GiGo Property Studio enhances authentic Airbnb/property photos, descriptions and promotions for hosts, hotels, agents and managers; it must preserve the actual property and never fabricate rooms, furniture or amenities. (2) GiGo Ad Studio analyses and improves existing business adverts for restaurants, hotels, real estate, fashion, ecommerce, beauty, schools and local services; it creates concepts, graphics, copy, variants, social formats and video ads from authorised source material. (3) GiGo Shorts Studio turns owned/authorised long videos into short-form clips for YouTubers, podcasters, businesses, educators and webinar/interview creators; it needs transcription, highlight detection, clips, captions/subtitles and thumbnails. Use one shared image-generation service: Property Studio prioritises non-generative, property-faithful enhancement; Ad Studio is the main generative creative use case; Shorts Studio uses image generation mainly for thumbnails.
- Next critical sequence: (1) rerun/verify CI; (2) verify Worker WHOP_API_KEY scopes and live GET /experiences?account_id=... diagnostics; (3) build the one-click owner-approved course upload orchestrator that creates hidden experience/course/chapters/lessons, then links a hidden Whop product and one-time variant, creates checkout, and publishes only after separate approval; (4) persist every provider ID and checkout URL idempotently; (5) connect partner email to the approved link-handoff flow; (6) implement Gmail campaign send only after sender identity, quotas, suppression, audit and approval checks; (7) test FLUX.2 Klein image-to-image under the free budget; (8) recover the three site-hustle briefs and map Property/Ads/Video use cases without assuming the names.


## 2027-01-02 Whop uploader continuation

Added `buildNextWhopCourseUploadStage` alongside the existing private course manifest builder. It returns one deterministic stage at a time: create private experience → create hidden course → create module chapter(s) → create text lesson(s). The caller supplies persisted experience/course/chapter/lesson provider IDs to resume, and each stage has a stable distribution-scoped idempotency key. Provider ID prefixes are validated. Tests cover ordering, resume behavior and malformed IDs. Important: this is currently a pure tested planner, not a live uploader; no Worker endpoint calls it yet, and provider IDs are not yet being persisted to the distribution record. Next implementation must wire it to the owner approval endpoint and `provider_result` reconciliation before product/variant/checkout stages. Latest commit 053ef85cad47d95cd7dd2b29ae2911d1170ca7eb is awaiting CI; keep PR #151 draft and do not merge or deploy until all checks and database validation pass.


## 2027-01-02 merge and next development branch

PR #151 was marked ready only after required workflows passed, then squash-merged to `main` as `c24f1ec89557e83c93f0ac24bceff060795c6fc6`. This is a source merge only; it is not a Worker deployment and does not prove migrations 0079/0080 are applied to production. New work continues on `feat/whop-course-upload-orchestration`.

The new branch adds studio classification to the existing private image generation flow and migration 0081 for creative asset studio/role/parent lineage/rights status/actual Neuron usage. Creative Studio now sends a studio classification. A pure FLUX.2 Klein 4B tile-cost estimator and tests were added. Runtime is still FLUX.1 schnell, 400 Neurons per attempt; Klein is not enabled until the multipart/reference-image path and actual account usage are tested. Apply migration 0081 before deploying these code changes.

New design spec: `docs/SIDE_HUSTLE_STUDIOS_AND_IMAGE_ENGINE.md`. It defines Property Studio (authentic property photo correction first), Ad Studio (main generative creative service), Shorts Studio (video clipping first, thumbnails second), and creator-course visual assets. It sets the shared image pipeline, rights and QA rules, private storage, job/asset lineage, client review and delivery model, and phased build order.

Next execution: (1) finish owner-authenticated resumable Whop course authoring with durable `provider_result` checkpoints and immutable approval for every provider write; (2) create hidden product, one-time plan and checkout; (3) keep course/product public visibility a separate owner approval; (4) connect partner checkout-link email to GiGo's existing Gmail OAuth only after sender identity and recipient/suppression/quota/audit checks; (5) implement actual Ad/Property/Shorts workflows, starting with Ad Studio; (6) test FLUX.2 Klein 4B reference editing with measured free-quota usage. No external Whop mutation, email send, payment, paid model, or production deployment has occurred.


## 2027-01-02 Whop course stage API implementation

PR #153 adds owner-only endpoints under `/api/v1/creator/course-distributions/:id/`: `next-stage` (preview the next action), `prepare-approval` (create the immutable Operations approval), and `execute-approved` (execute only the saved stage/approval pair). The route checks `WHOP_OWNER_USER_ID`, the configured seller account, the active partner authorisation and required uses, course status/partner binding, and source-video permission evidence. Those rights/source checks run again immediately before execution.

The flow resumes from `creator_course_distributions.provider_result`: private experience → hidden course → chapters → text lessons → hidden product linked to the Courses experience → hidden one-time plan → checkout → separately approved course visibility → separately approved product visibility. The distribution row stores `whop_experience_id`, `whop_course_id`, product/variant IDs, checkout URL and `course_published_at`/`published_at`. Migration 0082 adds the new course/experience identifiers and separate course publication timestamp. Product Studio now provides controls to prepare an approval, review it in Operations, and execute the approved stage.

Important safeguards: external writes still pass through Whop's existing immutable approval ledger; execute requires the exact saved approval ID and idempotency key; 202/ambiguous provider outcomes are not retried; paused, failed or reconciliation-required distributions fail closed. There is no live Whop test yet, so verify Worker API key scopes and actual provider ID/response shapes before first mutation. Migration 0082 is branch-only until validated and deliberately applied. No partner email, payment, public listing or production deployment has been performed.

Current PR #153 CI status at checkpoint: GiGo checks and TypeScript typecheck passed, and the PostgreSQL concurrency workflow completed its lease/idempotency/quota tests successfully. Confirm the latest PR head/checks and merge state before continuing. Next: approval rejection/expiry recovery and reconciliation UI; safe Whop provider verification; Gmail partner-link handoff behind sender verification, recipient/suppression/quota/audit and explicit send approval; then actual Ad/Property/Shorts workflows and a measured FLUX.2 Klein reference-image test.


## PR #153 merged — 2027-01-02

PR #153 was squash-merged to `main` as `c7c25f91c25709bf147f4439d4098a67622c1fbe` after all three required workflows passed on the final PR head `65885710d6ce0cdc0c85c9e7558866ed4d3b2541`: GiGo checks, TypeScript typecheck, and PostgreSQL workflow concurrency.

The merged Whop stage API provides owner-only `next-stage`, `prepare-approval`, and `execute-approved` endpoints under `/api/v1/creator/course-distributions/:id/`. Each external write passes through the existing immutable Whop approval ledger. It rechecks partner authorisation and source video rights at prepare and immediately before execution, persists provider IDs and partial upload progress, links the hidden product to the Whop Courses experience, creates a hidden one-time plan and checkout, and separates course visibility approval from product visibility approval. Product Studio includes the corresponding prepare/review/execute controls. This is code-level integration; no live Whop product/course/checkout has been created.

Migration 0082 adds `whop_experience_id`, `whop_course_id`, and `course_published_at`. Together with migration 0081, these changes are in main but have not been applied to production or independently validated against a live/isolated database. Do not deploy until migrations 0081 and 0082 are validated and applied.

Image generation update: Cloudflare's official FLUX.2 Klein 4B model guide requires each of up to four reference images to be smaller than 512×512. Workers AI binding requests use multipart FormData even for prompt-only generation. GiGo's estimator now enforces the reference dimension limit; a 1024×1024 output plus one 511×511 reference estimates 110 Neurons. The runtime remains FLUX.1 schnell; Klein is not enabled until a safe reference upload path and actual account usage are tested.

Next: (1) validate migrations 0081/0082 in an isolated Postgres/Supabase environment; (2) verify Worker Whop key scopes and provider response ID prefixes; (3) add rejected/expired approval recovery and reconciliation UI; (4) connect the published checkout link to a partner email draft/send flow, with sender verification and explicit owner send approval; (5) build real Ad Studio customer workflow first, then Property and Shorts; (6) implement and test Klein 4B multipart reference editing under the free quota. No production deployment, live Whop mutation, partner email, payment or paid image API has occurred.


## Backend execution monitor — 2027-01-02

- PR #154 merged to `main` as `0edc3f124349e63ed61ebf90571d10f58c4837a7`.
- Operations Centre now has a dedicated Backend execution monitor. It renders persisted durable jobs and workflow-step states (including active, failed, blocked and recent completed items) and refreshes the owner-authenticated Operations Centre data every 15 seconds while the page is visible.
- Exact merged head `ef27b50145ddffc301cff4c6bdd5ba6f9d0ebb39` passed GitHub Actions run 53270297180: dependency install, YAML checks, TypeScript, Worker dry-run build, DB bundle check, full tests and high-severity dependency audit gate.
- Scope boundary: this is a near-live view of persisted database state, not a raw Cloudflare Worker log/SSE trace. A future instrumentation slice is still required to persist detailed backend lifecycle events (claim, provider call, storage, verification, completion/failure) with correlation IDs and redacted metadata.
- Read-only Supabase migration ledger check for production project `evluebrvgleewebddhjl` currently lists migrations through `partner_course_whop_distribution` / `restrict_course_distribution_writes`; migrations `0081_creative_studio_asset_lineage` and `0082_whop_course_distribution_provider_ids` are not listed as applied. No Supabase development branch exists. Creating a branch may incur charges and was not attempted; no production migration was applied.
- FLUX.2 Klein 4B remains a candidate only. Current Worker generation still uses FLUX.1 schnell with fixed 400-Neuron reservation; no Klein request, private reference upload, measured usage or output review has been completed.
- No live Whop product/course/checkout write, partner email, payment, or production Worker deployment was performed.


## Backend lifecycle telemetry — 2027-01-02

- PR #155 merged to `main` as `9632a05a56921861d6999c72970088c46ff1a051` after exact-head GitHub Actions run 53270485665 passed TypeScript, Worker dry-run build, DB bundle check, full tests, YAML validation and dependency audit.
- The durable workflow Worker now emits owner-scoped `operation_events` lifecycle records for step claimed, authorized, blocked, retry scheduled, completed, failed and lease lost. Events contain workflow/step IDs, action name, attempt and a fixed source label; they deliberately exclude step inputs, result payloads, credentials and raw exception text.
- Telemetry is best-effort: a logging failure cannot weaken the existing owner policy re-check, autonomy audit-before-access, lease fencing, idempotency, or readback verification.
- Operations Centre's Backend execution monitor now includes these Worker-emitted lifecycle events alongside persisted job/workflow state and refreshes every 15 seconds while visible. This is genuine persisted Worker lifecycle telemetry, but not a general Cloudflare console-log stream or tracing for every provider/HTTP/storage operation.
- No new migration was required; events reuse the existing owner-scoped `operation_events` table.


## Live schema verification — 2027-01-02 follow-up

- Supabase read-only table inspection confirms production has `creator_course_distributions`, but it does NOT currently have `whop_experience_id`, `whop_course_id` or `course_published_at`. Migration 0082 is pending; native Whop course distribution must not be treated as production-ready.
- Production's public schema currently has no `creative_assets` table (only `creative_briefs` among creative/image-named tables). The image-generation API/storage workflow is therefore not operational in this production database. Migration 0054 (which creates the image-generation storage/usage foundation) and migration 0081 (which extends creative asset lineage/studio fields) must be validated and applied in the correct order before image generation can be enabled.
- Supabase reports no existing development branches for project `evluebrvgleewebddhjl`. Creating one may incur hourly compute/usage charges and was not attempted. No production schema mutation was performed.
- Immediate release gate: provision a genuinely isolated, no-cost PostgreSQL/Supabase test target (or obtain owner approval for any quoted branch cost), apply migrations 0054, 0081 and 0082 in dependency order, run schema/RLS/function tests, then re-check production separately. Do not enable Klein 4B or execute Whop writes before this is complete.


## Correction after live schema inspection — 2027-01-02

- The earlier Jan 1 notes describing creator migration 0069 as pending are superseded. The connected production migration ledger now includes `creator_video_course_factory`, `creator_course_content_and_progress` and `harden_creator_course_permissions`; read-only schema inspection confirms `creator_library_videos`, `creator_courses`, `creator_course_enrollments` and `creator_course_progress` exist with RLS enabled.
- The creator video library UI/API and caption-import/course-generation UI/API are present on current `main`; the old draft PR #125 is stale and its relevant code/test files are already present on main. The PR should be closed as superseded rather than merged again.
- This does not prove the entire course factory is commercially complete: caption text is currently imported through a manual caption-text field, not automatically scraped from social platforms. Provider-specific, terms-compliant transcript acquisition remains separate work and depends on each platform's available permissions/API access. The AI course-drafting endpoint, guided editor, Markdown/DOCX export, review gate and Whop distribution code exist, but the Whop provider-ID migration 0082 is still pending production.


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

- Additional post-migration smoke test: ran `gigo_reserve_creative_generation(400)` under the `authenticated` database role with a valid user JWT subject inside an explicit transaction, confirmed it returned a 400-Neuron reservation and 8,000 daily limit, then rolled the transaction back. This verifies authenticated RPC execution without consuming the owner's live daily quota.


## Creative image delivery retention — 2027-01-02

- Added migration 0083 to record owner-confirmed image delivery, an exact expiry timestamp 14 days later, and a storage-deletion tombstone timestamp.
- Added an owner-authenticated delivery-confirmation API route. The 14-day clock starts only when the owner confirms that the generated image was actually delivered; generated, draft, and undelivered images are not automatically removed.
- Added scheduled Worker cleanup (piggybacks on the existing per-minute Cron trigger). It processes up to 50 expired objects per tick, deletes the private Storage object using the server-side Supabase key, and only then records storage_deleted_at. If object deletion or metadata update fails, it retries on a later tick; a Storage 404 is treated as already deleted.
- The metadata row is retained as an audit tombstone, while image reads return 410 after storage deletion and normal asset listings exclude deleted objects.
- The new migration and Worker changes are on branch feat/creative-image-retention; not yet merged, deployed, or applied to production. CI and a production-safe verification remain required.
- The Image Generation UI now exposes a confirmation action with a clear 14-day deletion warning; delivery confirmation is owner-authenticated and starts the retention clock. The separate business creative-brief module is not yet connected to image delivery.
- Next: run exact-head typecheck/tests/build and migration checks; then proceed with FLUX.2 Klein 4B multipart reference-image runtime, server-calculated neuron reservation, private reference loading, and isolated model verification. Keep FLUX.1 as default until verified.


## Creative image retention — production database migration applied (2027-01-02)

- PR #158 merged to main at `06905eb572f5351a38c8a08a013a30d3fc5f33b7`; exact-head TypeScript typecheck, GiGo checks (including all 580 tests, Worker dry-run and Supabase bundle parity), and workflow DB concurrency checks passed.
- Production Supabase migration `20270102083632_creative_image_delivery_retention` was applied to project `evluebrvgleewebddhjl` and verified. The `creative_assets` table now has `delivery_confirmed_at`, `delete_after`, and `storage_deleted_at`; the 14-day consistency constraint and partial due-cleanup index exist. There were zero creative assets and zero delivered assets at verification, so no existing files were affected.
- Worker source includes the delivery confirmation UI/API and scheduled Storage cleanup, but the merged Worker code has not yet been deployed to Cloudflare. Therefore automatic deletion is not active in production until the new Worker version is deployed and a harmless authenticated smoke test confirms the route and cron cleanup. Do not claim production auto-deletion is active yet.
- No Cloudflare deployment connector or authenticated Wrangler deployment session was available in this session. Continue with Worker deployment via the configured Cloudflare release path, then verify `/api/v1/creative/assets` and cron execution. Never expose or request the Worker secrets in chat.
