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

# GiGo — authoritative product identity and autonomy contract (2026-12-27)

> **GiGo is a private, single-owner, autonomous personal AI assistant and business operating system — an AI operating partner, not a collection of disconnected automation tools.**

This is the controlling product direction for current and future work. If an older checkpoint describes GiGo mainly as an email sender, campaign tool, dashboard, or set of separate modules, interpret that as a partial capability description, not the product identity.

## What GiGo is being built to do

The owner should be able to give GiGo an outcome in natural language. GiGo should understand the goal and context, identify missing information, form and improve a plan, choose the appropriate internal modules and external tools, carry out permitted work, coordinate dependencies, monitor progress, recover safely from failures, verify results, and report what happened. It should be useful as both a personal assistant and an operating partner for the owner's business.

The central AI Brain is the orchestrator. Projects, Tasks, Research, Product Studio, Partner Studio, Leads & CRM, Offers, Marketing, Outreach, Launch, Commerce, Creative Studio, Customers, Analytics, Learning, Settings and Operations Centre are specialist capabilities and data domains that the central assistant can coordinate. They are not separate products the owner should have to operate manually one by one.

## Required agentic operating loop

1. **Understand:** interpret the requested outcome, relevant memory, current workspace state, owner preferences, constraints and deadline. Resolve ambiguity only when it materially affects correctness or risk.
2. **Plan:** decompose the outcome into ordered tasks, dependencies, milestones, resource/tool needs, success criteria and fallback paths. Improve the plan when evidence shows a better route.
3. **Research:** select appropriate sources and tools; gather current evidence; preserve source, timestamp, provenance and uncertainty; distinguish verified facts, estimates, hypotheses and unknowns.
4. **Decide:** compare options against the goal, evidence, cost, risk, time and owner policies. Explain important decisions and uncertainty; do not invent facts or certainty.
5. **Execute:** invoke registered GiGo tools and modules directly for permitted work. Prefer durable, idempotent, resumable jobs for long-running work; use checkpoints and bounded retries; do not repeat uncertain external side effects.
6. **Coordinate:** keep projects, tasks, CRM, partner records, schedules, notices and relevant modules consistent. Delegate work to logical specialist roles through the shared runtime/provider pool rather than requiring separate always-on paid agents.
7. **Verify:** inspect authoritative tool/provider results and persisted state before reporting completion. A generated draft, queued job, accepted HTTP request or CI pass is not proof of the final business outcome.
8. **Learn and improve:** compare intended versus actual outcomes, record durable decisions and useful lessons, update plans, and recommend next actions without silently rewriting owner-approved facts or policies.
9. **Communicate proactively:** deliver concise briefings, alerts, blockers, decisions and next steps through configured channels, with quiet-hours and notification preferences respected.

## Autonomy and permission model

- **Observe and analyse:** autonomous within owner-private data and approved sources.
- **Plan and draft:** autonomous; may create and revise internal plans, research, drafts and recommendations.
- **Internal execution:** may create/update owner-private workspace records and run approved internal workflows when the corresponding durable owner policy permits it; every meaningful action must be audited and owner-scoped.
- **External execution:** only through a registered, policy-compliant tool with a verified identity, scoped credentials, final pre-side-effect checks, idempotency, suppression/opt-out handling, quota limits and durable audit. Use owner approval when policy, risk or the specific action requires it. Enabling a broad policy switch does not make an unimplemented or unverified sender operational.
- **High-impact and financial actions:** no autonomous money movement, payments, purchases, refunds, transfers, investments, contract acceptance/signature or binding commercial commitments. Financial execution remains permanently denied. GiGo can research, calculate, prepare and explain; the owner performs monetary actions and approves binding terms.
- **Honesty:** never claim a tool ran, a message delivered, a provider is healthy, a migration applied, or production is live without authoritative confirmation.

## Email and partnership outreach are tools, not the product

Email is one capability GiGo may invoke when it helps achieve an approved business goal. The AI Brain should decide whether email is appropriate, research and qualify a potential partner, retain evidence and provenance, select an eligible provider, create a genuinely relevant and gentle message, manage replies and follow-ups, update CRM/Partner Studio, and assess whether the partnership progresses. The owner should not need to operate a separate email product.

Provider rules remain binding. Brevo must not be used to send to contacts prohibited by Brevo's acceptable-use policy, including addresses harvested from public websites or social networks. A different provider may be considered only after its current acceptable-use policy, applicable law, API, price, sending limits, sender authentication and suppression features are checked. Do not evade one provider's restrictions by relabelling a campaign or routing the same prohibited list elsewhere.

The requested shared outbound ceiling is **30 recipient attempts per Africa/Lagos day across all providers**, never 30 per provider. The merged quota design starts at 10 and permits staged increases (10 → 15 → 20 → 30); 30 is a hard ceiling, not an immediate daily target. Rejected and uncertain attempts count. Sending remains paused until the required migrations, provider policy, sender identity, suppression, webhook, audit and activation gates are verified. No campaign should be sent merely to demonstrate autonomy.

## Engineering principles

- One central AI Brain and one coherent tool/permission runtime; specialist roles are logical responsibilities, not a swarm of independent paid agents.
- Cloud-first and mobile-first; do not require the owner's personal computer to stay online. Use event-driven Cloudflare execution plus durable scheduled/queued jobs, leases and checkpoints rather than pretending a Worker is an always-on daemon.
- Zero-budget-first. Prefer free/open-source tiers and existing provider capacity; never incur a charge or widen a credential scope without explicit owner approval.
- Evidence-led, private, single-owner, least-privilege, owner-scoped and auditable by default.
- Tool discovery and selection should be capability-based. The AI should know what each tool can do, when it is appropriate, its cost/quota, permission scope, freshness, failure modes and whether it is currently healthy.
- Use shared memory/context retrieval, task state and durable outcome records so work can continue across sessions and scheduled runs.
- Distinguish implemented, tested, configured, healthy, deployed and production-verified states. Never collapse these into a single "done" label.

## Near-term release objective

The owner's target is to have GiGo up and running before **2027-01-01**. Treat this as a focused readiness deadline, not permission to bypass safety or claim completeness. Prioritise a dependable useful core: central assistant and tool orchestration; durable task/scheduler execution; context/memory retrieval; evidence-backed research; internal project/partner/CRM workflows; briefings/notifications; Settings and autonomy/audit visibility; and verified production deployment. External outreach, Gmail OAuth, Brevo campaigns and any provider-dependent action remain separate gated capabilities until their prerequisites are met.

**Definition of useful launch:** the owner can give GiGo a multi-step goal; GiGo makes and executes an internal plan using real tools; persists progress; verifies the resulting records; resumes or reports blockers safely; and provides a clear briefing. The release must document every unverified integration and outstanding owner action.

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

# Creator UI and quota checkpoint — 2026-12-16

- Partner Studio now has a draft UI panel to review verified public YouTube channel collection items and import selected records into Partner Studio. It filters to `source_platform=youtube`, `source_type=creator_channel`, and `access_method=youtube_data_api_v3`; search results are excluded. Import requires owner action and does not contact creators.
- Creator scoring mapper bug fixed: numeric subscriber counts were rejected due to an over-escaped regex. CI passed at code head `2c347d752f9edac70909e8c735bad3fc2b5cf93c`.
- Settings already includes Decodo and Apify quota controls. Migration 0048 enforces disabled-by-default monthly request limits; Decodo reserves one request per URL scrape; Apify reserves one Actor-run request and passes a required per-run USD ceiling to Apify's `maxTotalChargeUsd`. This is not an aggregate monthly USD budget; Decodo currently has no dollar cap and Apify has no aggregate monthly dollar ledger.
- New UI regression tests added to `tests/collection-ui.test.mjs`. Latest PR #64 head `8e64e67314c132a2d0c69af863c26bc5737ff71b` includes the handoff update; exact-head CI pending. PR remains draft/open/unmerged.
- No quota values have been set/enabled, no provider credentials verified, no live API request/health check, no paid usage, no production migration, merge, deployment, or outreach. Do not imply provider activation.
- Next: exact-head CI; then ask owner for Decodo monthly request ceiling and Apify monthly Actor-run ceiling plus per-run USD cap. Confirm secret presence safely, then separately request approval for minimal live tests. Consider aggregate monthly USD guard only after confirming provider usage/billing metrics. SearXNG private HTTPS base URL remains outstanding.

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
- Latest PR-head CI passed on `a4ff2db3d0d3105ea421643a6127cc0dc70f66f9`: GiGo checks run `48225777470` (npm test, build, SQL bundle check and audit gate all passed) and TypeScript typecheck run `48225777276` (typecheck and browser syntax checks passed).
- Resolver supports envelope `account_id` / `company_id`, nested `data.account_id` / `data.company_id`, and legacy `data.company.id`. All supplied non-empty identifiers must agree; missing or conflicting identifiers fail closed. Owner confirmed Cloudflare Production `WHOP_ACCOUNT_ID` is correct.
- PR changed webhook handler/adapter, resolver tests, legacy source-inspection test, `docs/WHOP_SETUP.md`, `memory.md`, and `docs/NEXT_SESSION_HANDOFF.md`.
- No Cloudflare variables/secrets, Supabase schema/data, Whop account settings, or financial operations were changed. PR preview was building at last captured status; no Production deployment was performed in this task.
- Next: verify main's merged commit and Cloudflare Production deployment. Do not claim the fix is live until deployment is confirmed. Then run Whop's test delivery and verify 2xx plus exactly-once persistence and Analytics visibility; no real charge.

---

# Latest authoritative checkpoint — 2026-12-09 (PR #32 CI correction pending)

- PR #32 `fix(whop): resolve account IDs across webhook envelopes` is open on `fix/whop-webhook-account-id-envelope`; head initially `8be0ffc674e8170f9c4539c4514f0a7e79a31190`, Cloudflare PR Preview deployed successfully (preview only, not Production).
- Exact-head CI initially failed both workflows because one existing source-inspection test still asserted the old inline `eventData.company` / `company.id` implementation. The new resolver tests passed; typecheck, Worker build and SQL bundle parity passed; 307/308 tests passed.
- Corrected `tests/whop-sales-report.test.mjs` to assert the resolver call in the route and all supported ID paths in the adapter. Commit: `cda44b15ca7e2f202aced558fff7285dadf95f1a`.
- New-head GitHub Actions had not appeared at the time of this checkpoint. Do not merge until both PR workflows pass on the latest head. Re-check PR head and CI before acting.
- The resolver supports envelope `account_id` / `company_id`, nested `data.account_id` / `data.company_id`, and `data.company.id`; all supplied non-empty identifiers must agree. Missing/conflicting IDs remain rejected. The configured `WHOP_ACCOUNT_ID` is owner-confirmed correct.
- No Cloudflare variables/secrets, Supabase schema/data, Whop account settings, or financial operations were changed. No production deployment or real payment was performed.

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

# Latest authoritative checkpoint — 2026-12-09 (Whop webhook payload fix merged; production deployment and delivery verification pending)

- Owner explicitly authorized both merge and production deployment of PR #31. PR #31 `fix(whop): normalize current webhook money payloads` was squash-merged to `main` at commit `09464bb4392bed24011c633d8f144cb1d0b42f6f`; PR is closed/merged: https://github.com/StanLeeSTT/GiGo/pull/31.
- Final PR-head CI for `2c1b219f64e452c597251fb23b49ebe9b2ed70f0` passed: GiGo checks run `48219172993` and TypeScript typecheck run `48219172891`, both completed successfully.
- Change set: parse current Whop v1 nested money fields (`total.amount`, `amount_charged.amount`) and nested currency; use `variant_id` as plan fallback; verify `ws_` webhook secrets using the exact literal secret bytes only; add regression tests and update `docs/WHOP_SETUP.md`. Five files changed.
- Merge is verified. Cloudflare Workers Builds may deploy automatically from `main`, but no Cloudflare control-plane connector is available in this session and the Worker hostname could not be reached from this runtime. Therefore the deployment of commit `09464bb4392bed24011c633d8f144cb1d0b42f6f` is NOT independently verified. Do not claim it is live until Cloudflare Production shows the new source commit/version and a health check succeeds.
- Before PR #31, owner-provided Cloudflare snapshot showed Worker `gigo-api` active version `d7693763`, source commit `b3b9ed8105aa6ba842dfbd1bc2e419c0a421aae0`, 100% traffic and 0% reported errors. This is the last confirmed production deployment, not proof that PR #31 is deployed.
- Owner-provided GiGo Analytics previously confirmed Whop management API authenticated and business account reachable, with read capabilities for products, plans, memberships, payments, transfers and withdrawals. That does not prove webhook registration or event delivery. Supabase `public.whop_payment_events` was verified to exist with 0 rows; RLS is enabled, service_role can insert/select, authenticated cannot select.
- Next: verify Cloudflare Production now points to the merged main commit; then verify a Whop webhook is registered at the correct GiGo endpoint with reporting subscriptions (`payment.succeeded`, `payment.failed`, `refund.created`, `dispute.created`). Use Whop test delivery where supported, not a real charge. Confirm a valid signed event returns 2xx and persists exactly once in Supabase and appears in Analytics. If the dashboard/API cannot list webhooks, ask the owner for a redacted screenshot of Whop Developer → Webhooks and its delivery result.
- No Supabase migration/DDL, Whop account mutation, real payment/refund/dispute, payout, transfer or other financial action was performed. Preserve approval safeguards and do not activate financial actions.

---

# Latest authoritative checkpoint — 2026-12-09 (Whop verification fix PR #30 merged; production deployment not yet authorized)

- Owner explicitly authorized merging PR #30. PR #30 (`fix(whop): use account_id for API verification`) was squash-merged successfully at 2026-12-09T02:54:04Z.
- Merge commit and current main HEAD: `d08077cf78e9f869172b69a4c5f7d48f3c049dd4`. PR: https://github.com/StanLeeSTT/GiGo/pull/30.
- Exact final PR head `ec0dee30a35fc0b3838225d2c808a9fabc90e9ff` passed all checks: GiGo checks run `48216484852`, TypeScript checks run `48216484616`, plus Cloudflare Workers preview build `df719e15-c8cf-4ae2-89aa-af6a110d11f7`; all concluded success. Typecheck, build, DB bundle validation, full npm test, dependency audit gate, browser JS syntax, and collection-engine tests passed.
- Fix changes the read-only Whop Products verification request to use `account_id` rather than `company_id`; regression assertions and `docs/WHOP_SETUP.md` were updated. The user's existing Cloudflare `WHOP_ACCOUNT_ID` value (`biz_...`) remains unchanged; no variables/secrets need to be re-added or renamed.
- Merge is complete, but production deployment has NOT been performed. User authorized “merge it” only; do not infer deployment authorization from that. The Cloudflare check was a preview build, not production deployment.
- No Supabase SQL/migrations, Whop account mutations, payments/refunds/payouts/transfers, or Cloudflare secret/variable changes were performed.
- Next: obtain explicit authorization to deploy the merged main commit `d08077cf78e9f869172b69a4c5f7d48f3c049dd4` to the production Worker. After deployment, have the owner repeat the read-only Analytics → Verify Whop API connection action and share only redacted output. Keep webhook readiness / zero payment events separate from API verification.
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

# Authoritative continuation checkpoint — 2026-12-06 (Whop / next-session state)

> This section supersedes contradictory older Whop status entries below. Older entries are retained as historical audit notes; use this checkpoint and the current source files as the operational truth.

- Repository: `StanLeeSTT/GiGo`; default branch: `main`.
- Latest main commit observed before this documentation update: `02b5c954e569d848cb1a5cc8ae39466c5951ce29` (`docs(memory): record Whop post-merge verification`). The latest code-bearing main commit recorded in the repo is `8e07871317c26bf4225be518cbcf7ba1bd1bc4cb`. Re-fetch main HEAD before any further edits; do not assume these SHAs remain current.
- Merged PRs: #16 (Whop management/approval bridge), #17 (0055 corrective SQL), #19 (execution-configuration readiness fix), and #22 (Whop documentation alignment). The current main documentation states these are merged; verify PR state if needed rather than relying on old PR #16 open-state notes.
- Supabase project `evluebrvgleewebddhjl`: migration `20261205213913 whop_durable_action_approvals` (migration 0055) is applied and registered. Live schema checks recorded in the latest audit confirm `whop_action_executions`, `approval_requests.whop_consumed_at`, consume/finalize RPCs, audit trigger and RLS. Permission checks recorded: anon/authenticated cannot execute privileged consume/finalize RPCs; service_role can; anonymous ledger reads are denied and authenticated reads remain RLS-limited. Do not rerun 0055 or the historical one-file bundle on the existing database.
- Merged Whop management capabilities in source: owner-authenticated reads for products, plans, memberships and payment history; read-only transfer/withdrawal details with sensitive payout/bank fields redacted; approval-bound product create/update/delete and membership cancel/pause/resume/uncancel. Writes require owner session, exact request binding, idempotency key, time-limited Operations Centre approval, atomic single-use consumption and durable execution/audit. Provider timeout/5xx outcomes are treated as unknown/reconciliation-required; never blindly retry.
- Still disabled/not implemented: refunds/payment retries/voids/captures, charges, payout execution, transfers/balance/ledger mutation, full affiliate/partner administration, disputes, webhook/API-key administration and other unsupported money-moving actions. Product direction authorizes building broader Whop management, but does not bypass per-action approvals, API scopes, Whop eligibility or transaction-level confirmation.
- Main code CI: latest recorded code-bearing main commit `8e07871317c26bf4225be518cbcf7ba1bd1bc4cb` passed GiGo CI run `47572966224`. PR #22 was docs-only and its merge did not create a new workflow run. Recheck CI for the current exact main SHA before changing code or declaring release readiness.
- Production gate remains OPEN: Cloudflare production Worker deployment/revision and owner-authenticated `GET /api/v1/integrations/whop/verify` have NOT been independently confirmed from this environment. A configured secret is not proof of a deployed/working connection. Do not describe Whop as production-ready until the owner runs the non-destructive verify route while signed into GiGo and confirms success (including `authenticated: true` and `account_id_matches: true`). Ask only for HTTP status and redacted response/error; never request secrets.
- No live Whop product/member mutation, payment/refund, payout, transfer or other financial action was executed in the latest recorded verification. Do not use destructive or financial operations as smoke tests.
- Existing release-review items still require triage: npm install reported high-severity dependency advisories; Supabase Security Advisor previously reported SECURITY DEFINER grants/search_path and leaked-password-protection findings. Review individually; do not apply blanket policy/grant changes without tracing intended service/API access.
- User constraints: free-first/no-card where possible; private single-owner; cloud-first/mobile-first; keep provider keys out of chat and browser code; preserve approval and audit safeguards; no unapproved live external actions or spending. User expects pushback where a proposed path is unsafe or unnecessarily costly.
- Whop owner setup documented in `docs/WHOP_SETUP.md`. Current required configuration names are `WHOP_API_KEY`, `WHOP_WEBHOOK_SECRET`, `WHOP_ACCOUNT_ID`, `WHOP_OWNER_USER_ID`, alongside existing Supabase server credentials and allowed origins. Never ask the owner to paste secret values into chat.
- Next task: first re-fetch current main HEAD and read `memory.md`, `docs/NEXT_SESSION_HANDOFF.md`, `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md`, `README.md`, `docs/WHOP_SETUP.md`, then inspect the actual Whop adapter, routes, tests and current official Whop API docs. Resolve the production verification gate (deployment + owner-authenticated non-destructive verify) before expanding the integration. Then triage dependency/security findings and plan remaining Whop capabilities one API surface at a time, each with official endpoint/scope verification, strict owner authorization, idempotency, audit, risk limits, reconciliation and tests. Do not deploy, apply new SQL, or enable financial operations without explicit authorization for that specific consequential action.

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

# GiGo Project Memory

## Current checkpoint — 2026-12-05 Whop PR #16 (supersedes stale state below)

- Active feature branch: `feat/whop-full-management-api`; latest HEAD: `56ff4ab2dcaace5725e2da4ea512959540007dcf`.
- Current `main` HEAD: `593f112e9630b10646e8e288052bf24841dd746c`. PR #16 remains open and unmerged: https://github.com/StanLeeSTT/GiGo/pull/16.
- Read and verified current `memory.md`, `docs/NEXT_SESSION_HANDOFF.md`, `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md`, `README.md`, Whop adapter, relevant governance migrations and tests before this checkpoint. Older metadata below is historical and not the current branch state.
- Latest Whop implementation is read-only: products/plans/memberships/payments list and item reads; transfer/withdrawal item reads; connection verification; sensitive provider credentials and payout/bank/tax fields redacted. All POST/PATCH/DELETE are blocked before provider calls with 423; resource actions are blocked. Do not claim refunds, disputes, payouts, withdrawals, transfers, membership actions or product changes are executable.
- TypeScript issue fixed by removing unreachable mutation branches after the fail-closed guard. Setup guide now explicitly says future writes require an idempotency key bound to the exact approved request, in addition to owner-bound approval.
- Commits in this increment: `725141d7053a004c8a21c965426b62714d050a23` (remove unreachable write branches); `56ff4ab2dcaace5725e2da4ea512959540007dcf` (clarify future idempotency requirement). Earlier read-only checkpoint commits: `a2a992b9b26337b388c948f277c34d12bef4c056`, `ee2486741969a89b3e245ee2d16167c8c7a3eda7`, `422f7feb2d1a21648f310aa4e6f8ef1941b92b5c`, `230dcac06065290bfbcc1739205a9a9dee990343`, `350aa8133740577e88ee27620dfc5b2328bb793d`, `cea5b75ae5e74355c0a3d6ddf0edafd5ed197301`, `cf61d4c06f8fc2a32bf9aad01182a9a62006782f`.
- Exact latest-head CI on `56ff4ab2dcaace5725e2da4ea512959540007dcf`: three GitHub Actions typecheck workflows passed (runs `47558768334`, `47558772858`, `47558772884`); each completed TypeScript typecheck, Wrangler dry-run build, SQL bundle parity and `npm test`. Cloudflare Workers Builds check `145795053362` also reports success. Earlier failed checks were traced to TypeScript unreachable-branch errors and one stale docs assertion; both corrected. npm install logged three high-severity dependency advisories; these have not yet been triaged and remain a release-readiness item.
- CI test suite passed on final checked head; the main workflow test run reported 285 tests (all passed). Do not treat a successful Wrangler dry-run as proof of production deployment. Cloudflare build check environment/production deployment has not been independently verified; no live Whop verification or provider account operation was run.
- No Supabase migration was added or applied. No Whop secret was read or changed. No live Whop API request, financial mutation, payout, transfer, refund, or account change was performed. No merge to main or production deployment was performed.
- PR #16 description was corrected to accurately state read-only status and remaining approval/audit work.
- Next task: inspect the existing Operations Centre approval/consumption and audit lifecycle end-to-end (migrations 0037, 0039, 0049–0054 and API handlers) and design an owner-bound, exact-parameter Whop approval bridge before writing any forward-only migration. Verify current official Whop endpoint/scope contracts for disputes, affiliates and ledger before adding routes. Do not re-enable mutations or merge until the full authorization path, security tests, dependency advisories and deployment plan are reviewed.

## Current checkpoint — 2026-12-05 Whop approval foundation (supersedes older state below)

- Active branch `feat/whop-full-management-api`; verified latest HEAD before this memory update: `a20217b8a315caecfbe97b8c93f8173d124085c2`. `main` remains `593f112e9630b10646e8e288052bf24841dd746c`. PR #16 is open/unmerged and mergeable; no merge or production deployment performed.
- Current Whop adapter is read-only. Product/plan/membership/payment list and item reads plus transfer/withdrawal detail reads are implemented. Sensitive payout/bank/tax/provider credential fields are redacted. All POST/PATCH/DELETE and resource action routes fail closed before contacting Whop.
- Removed unreachable mutation branches that caused TS2367. Setup docs and PR body now accurately describe read-only scope and the write lock.
- Added forward-only draft migration `supabase/migrations/0055_whop_durable_action_approvals.sql`: owner-bound approval lookup against `approval_requests`; exact resource/action/target/hash/idempotency/amount/currency binding; atomic row lock and single-use consumption timestamp; dedicated `whop_action_executions` ledger with owner/idempotency uniqueness and completion-state constraints; service-role-only consume/finalize RPCs; approval/decision/start/final outcome audit entries in `operation_events`. This is only a database foundation: Worker routes are NOT wired to these RPCs and writes remain disabled. Do not apply migration 0055 yet.
- Updated `scripts/build-supabase-bundle.mjs`, `tests/supabase-one-file-bundle.test.mjs`, `supabase/GIGO_ONE_FILE_SETUP.sql`, and added `tests/whop-approval-governance.test.mjs` for migration 0055. The bundle parity check passes.
- Important commits in this increment: `725141d7053a004c8a21c965426b62714d050a23` (remove unreachable write branches); `56ff4ab2dcaace5725e2da4ea512959540007dcf` (idempotency docs); `4079197c486e97b2a3d2e5b4cf0c4d8098e0ec78` (initial migration 0055); `f86821733834dc91e4e3f9f3aeaa4ecbcc37d888` / `9ccf49920a88742c5becccb9ba8551ed22925799` (bundle builder); `fb1b7c88cbb423a66a24b3de0d9874d976482d4d` / `c95cca49f130b3710a901ae1c35d320f600e1484` / `0d1c971b78e8dcba94192b96830c9688e3c4d219` (bundle tests); `4f12868981dbe73934f16a1c0c022f3bc925d8d2`, `f819cf64f84651e268c248fd4eaca187f619d74e`, `136ca168cf3a485b247c59aac4c90f62e8a412ab`, `feb14840fff82b2390a6ce34ddcc231e1eb41c2a`, `a20217b8a315caecfbe97b8c93f8173d124085c2` (bundle embedding/synchronization); `f5ab8dbf0f9eb33c820899feb84d0e6f47ffcfdd`, `c37c3d41b003d10f48dc819d57fef7ded3fbdad1`, `01277706014a89d2f03a92b239ab69a8751e3acd` (migration hardening); `1b0dc7b7b48e7d66525b19720599d7d8d7d72049`, `3b291ae34f7119604825094c56875a96b6d44241`, `ac241dadaa3f81f77e39b9fd0012ab13a8230749`, `fe37153a6421fdcf617e7f5052e12ac5a44befe8`, `1c22023024ec80067ba68788fd9e4ac5e4bed302` (approval governance tests).
- CI on exact head `a20217b8a315caecfbe97b8c93f8173d124085c2`: three GitHub Actions runs passed TypeScript typecheck, Wrangler dry-run build, SQL bundle parity and `npm test`; final suite reported 290/290 passing, 0 failing. This is not proof of production deployment or a live Whop connection. Earlier intermediate failures were fixed (bundle marker truncation and stale assertion); do not carry them forward as current CI state.
- Read-only Supabase introspection verified `approval_requests`, `operation_events`, `autonomy_approvals` and `whop_payment_events` exist; `whop_action_executions` is absent, confirming migration 0055 is not applied. Supabase `list_migrations` returned an empty list despite existing tables, so do not infer applied state from that endpoint; retain owner-reported migration history and direct schema checks. No DDL was applied.
- Supabase Security Advisor snapshot (2026-12-05): 5 RLS-enabled tables with no policies (`telegram_connections`, `telegram_delivery_receipts`, `telegram_pairing_tokens`, `telegram_update_receipts`, `whop_payment_events`); one mutable search-path warning on `public.set_updated_at`; SECURITY DEFINER exposure warnings for 6 anon and 15 authenticated function grants (includes owner-guarded existing RPCs and requires object-by-object review); leaked-password protection disabled. These are release-review items; do not blanket-add RLS policies or revoke existing functions without tracing intended service-only/API behavior.
- CI `npm install` reported three high-severity dependency advisories; exact packages/advisories not yet triaged. Must investigate before claiming production-ready.
- No live Whop API request, no key read/rotation, no Whop account mutation, no refund/payout/transfer, no Supabase migration apply, no merge, and no verified production deployment occurred.
- Next task: wire Worker approval-request creation and service-role consume/finalize calls to migration 0055 with canonical JSON hashing, exact approval ID, strict write-action allowlists and ambiguous-outcome handling; add concurrency/replay/expiry/parameter-mismatch tests. Verify Whop official endpoint/scope contracts for each write resource first. Then address dependency advisories and Supabase advisor findings. Keep all provider writes disabled until route integration and tests are complete.

> **Living project handover.** Update this file after every meaningful repository task. Record exact paths, commits, verification, live/unapplied/deployment state and next task. Never rely on conversation history alone.

**Last updated:** 2026-12-04  
**Repository:** `StanLeeSTT/GiGo`  
**Default branch:** `main`  
**Verified main HEAD at audit:** `73dc8813244cca947d74d21a0822a4eb03f3ef65`  
**Merged PRs:** #1 (main platform/collection/Whop work) and #6 (research document upload controls). No open PRs were returned by the GitHub API at audit time.  
**Latest inspected main CI:** run `46710194100` passed typecheck, Wrangler dry-run build, SQL bundle parity and 264/264 tests.  
**Database:** owner confirmed migrations `0052` and `0053` applied; owner previously reported `0049`–`0051` applied. This is owner-reported, not independently introspected. Never rerun `0052` or `0053`.  
**Deployment:** Cloudflare production deployment and live authenticated upload/download/delete remain unverified.  
**Current research file behavior:** private arbitrary-format upload, 5 MiB cap; automatic extraction supports TXT/HTML/CSV only. PDF/binary extraction and OCR remain unimplemented.  
**Current next task:** verify exact Cloudflare production deployment, then owner smoke test Android upload/download/delete. After that, resume image-generation side-hustle workflow.

---

## 1. Product purpose and operating rules

GiGo is a private, single-user, cloud-first, mobile-first AI assistant and business operating system, inspired by a Jarvis-style assistant. It is intended to support both personal assistance and business discovery, creation, outreach, customer/partner management, marketing, research, analytics, reminders, and eventually voice conversations and proactive work.

The current priority is to build a zero-budget foundation that can help discover business opportunities and generate income before expanding. The user works from Android and prefers direct implementation with simple, actionable instructions only when their action is actually required.

### Non-negotiable constraints

1. **Zero budget:** prefer free/open-source tools and free tiers. Never silently introduce paid dependencies or paid fallbacks.
2. **Private and single-user for now:** all user data, jobs, leads, campaigns, events and evidence must be owner-scoped.
3. **Security:** never commit secrets, ask the user to paste secrets into chat, expose service keys to the browser, or log credentials.
4. **No false completion claims:** distinguish committed, tested, applied, deployed, connected and live states.
5. **No external side effects without authorization:** sending messages, publishing, spending, contacting prospects, modifying external accounts or starting campaigns requires explicit approval. Campaign-level approval must bound sender, approved templates, recipients cap, schedule, follow-up policy and stop conditions.
6. **Durable automation:** jobs must be owner-scoped, idempotent, resumable, observable, rate-limited, cancellable and safe after worker restarts.
7. **Evidence before conclusions:** preserve source provenance and exact evidence. Do not fabricate follower counts, engagement, audience details, business claims or personalisation.
8. **Platform compliance:** do not bypass login barriers, CAPTCHAs, access controls, platform rate limits, robots restrictions or terms through proxies, cookies, account rotation or other evasion.
9. **Update this file after every meaningful GitHub task.** Include the exact commit and CI outcome, and leave the next task clear. If a task is still in progress, record that honestly.
10. The user has repeatedly said “continue/go on” and asked not to be stopped with routine questions. Continue implementation autonomously where safe; ask only for essential decisions or explicit authorization for external side effects.

---

## 2. Infrastructure and current Git state

- GitHub repository: `StanLeeSTT/GiGo`
- Active branch: `feat/universal-collection-engine`
- Branch URL: https://github.com/StanLeeSTT/GiGo/tree/feat/universal-collection-engine
- Cloudflare Worker: `gigo-api`
- Worker URL: https://gigo-api.thegreatmind601.workers.dev
- Supabase project URL: https://evluebrvgleewebddhjl.supabase.co
- A Supabase secret key with `sb_secret_` prefix is configured in Cloudflare server environment (never expose it).
- Owner reports adding the Apify API credential to GiGo repository Actions secrets on 2026-11-30. The secret name cannot be inspected through this session; the workflow requires the exact name `APIFY_API_TOKEN`. Do not claim it is connected/verified until the provider health check succeeds. `DECODO_API_KEY` is separate and has not been reported as added.
- Do not apply Supabase migrations, deploy, merge, create a PR, add secrets, or manually dispatch secret-dependent workflows unless the user explicitly asks.

### Latest verified commit at this update

`8bf7cee2678bceb5218e941c1aaaff4b25ba3875` — initial GiGo autonomy policy enforcement and financial hard-deny.

Latest verified Actions run on that commit:
- Typecheck: PASS
- Collection engine tests: PASS
- Run ID: `45103961661`
- The test suite reported 75 tests, 75 passed, 0 failed.

Earlier verification:
- Commit `9138f95dff150942066be0491368618b25445bb5`: typecheck and collection engine tests PASS.
- Commit `0b111333c665e1e028c33c93934bd738ff8ea189`: typecheck and collection engine tests PASS.
- Some intermediate commits failed only in collection-engine test assertions; subsequent correction commits passed. Do not treat intermediate failures as current branch status.

Always fetch latest branch HEAD and relevant file SHA before editing. Always specify `branch: "feat/universal-collection-engine"` when creating/updating files. A create-file call without branch may write to `main`.

---

## 3. GiGo architecture and long-term modules

### Core platform
- Authenticated API on Cloudflare Workers.
- Supabase Postgres as durable data layer with RLS and owner scoping.
- Durable scheduler and resumable worker jobs.
- Multi-provider AI router.
- Research and evidence store.
- Collection/discovery engine.
- CRM, offers, partner/product studio.
- Outreach and inbox workflow.
- Future marketing, business operations, voice, notifications and proactive assistant.

### Master blueprint
- `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md`
- Commit: `8b896f828bcc6cf16d09897b2a7c87c2fc59375a`
- Includes full product scope, Monetise comparison, business modules, Iman Gadzhi-inspired creator qualification research, candidate collection tools, free/cloud-first constraints, provider router, memory, background jobs, approvals and future voice/proactive assistance.

### Previously applied migrations (known)
- `0001` initial schema.
- `0004` AI usage ledger.
- `0005` Research Engine.
- `0006` Product/Partner Studio.
- `0007` Leads/Offers.
- `0008` Autonomous Operations.
- `0009` Durable Job Scheduler.
- `0002`/`0003` status uncertain.

Migrations `0010` onward in this development stream are **not applied** unless separately verified. In particular, migrations `0010–0035` must be treated as committed code only, not live database state.

---

## 4. Research, business and scheduling foundation

### Research Engine — migration 0005
Tables:
- `research_runs`
- `research_sources`
- `research_opportunities`

Current capability includes Crossref/OpenAlex discovery and GDELT recent-news metadata. Still missing/unfinished: full-text evidence verification, PDF/HTML/CSV ingestion, vector search, citations, embeddings and exports. Research should consume accepted collection insights with provenance; do not convert every collected item automatically into an opportunity.

### Product/Partner Studio — migration 0006
- Products and partner candidates.
- 100-point scoring with hard stops.
- Manual evidence; no autonomous scraping/outreach by default.

### Leads/Offers — migration 0007
- CRM and do-not-contact foundation.
- Offer/unit-economics support.

### Autonomous Operations — migration 0008
- Schedules, approvals, notifications and operation events.

### Durable Scheduler — migration 0009
- `gigo_dispatch_due_schedules`, `gigo_claim_due_jobs`.
- Scheduled Cloudflare handler claims at most one job per minute.
- Generic job types include `research_scan`, `business_review`, `daily_briefing`, `lead_review`, `custom`.
- A custom job was tested successfully; do not assume research_scan has been tested.

---

## 5. Universal Collection Engine

Migrations `0010–0019` build the collection foundation:

- `0010`: owner-scoped provider/actor/run/dataset/item tables, RLS, cancel-run RPC.
- `0011`: generic scheduler recovery and allowlist; excludes collection_run.
- `0012`: collection-run creation RPC; currently only `public_page_metadata v1`.
- `0013`: service-role collection-specific claim RPC.
- `0014`: worker progress/item/finish/retry RPCs.
- `0015`: worker health and provider-promotion RPC.
- `0016`: heartbeat lease.
- `0017`: cooperative cancellation.
- `0018`: cumulative progress.
- `0019`: evidence-backed `collection_insights` and `collection_insight_evidence`, confidence and review status. Insights default to `needs_review`; no automatic acceptance. Review status transitions still need implementation.

### Collection TypeScript and worker
- `src/collection/registry.ts`: static provider catalogue; typed capabilities/execution modes/verification status; disabled by default; free tiers unknown.
- `src/collection/actors.ts`: `public_page_metadata` v1. Accepts 1–10 HTTPS URLs; validates domains/ports and rejects credentials, localhost/internal hosts, IP literals, malformed/duplicate URLs. Public-web-only policy; robots/terms required. URL validation alone is not full SSRF protection.
- `src/collection/adapters.ts`: explicit adapter registry, initially empty.
- `src/collection/planner.ts`: capability-based provider selection; only configured, healthy, granted and sufficiently verified providers can run. Blocks unverified/scaffold providers and disabled/quota-exhausted/permission-required/error states.
- `scripts/collection-batch-worker.mjs`: native Node HTTPS collector. Resolves and pins checked IPv4, preserves TLS hostname/SNI, HTTPS 443 GET only, no cookies/auth, bounded bytes/time, validates redirects (max 3), checks robots for each destination, fails closed on unsupported robots syntax. Network/DNS/timeouts/429/5xx retry; permanent HTTP/policy blocks skip. One durable job maximum per invocation.
- `--health-check` checks env/adapter/RPC/provider config and promotes provider using service_role, claims zero jobs.
- `.github/workflows/collection-batch.yml` and `collection-provider-health.yml`: manual only, trusted feature branch only, Node 22, require GitHub secrets `SUPABASE_URL`, `SUPABASE_SECRET_KEY`; not triggered.

### Social profiles and lead evidence — migration 0021
- Owner-scoped social profile identities and lead qualification evidence linked to collection provenance.
- Supported platforms: YouTube, Instagram, TikTok, Facebook, X, LinkedIn.
- Metrics are nullable; never invent followers/views/engagement.
- APIs:
  - `GET/POST /api/v1/leads/{lead_id}/social-profiles`
  - `GET/POST /api/v1/leads/{lead_id}/evidence`
- URLs must be HTTPS.

### Cross-platform limitations
Do not claim universal scraping is ready. Current collector has only one public-page metadata actor. Platform APIs are restricted differently:
- TikTok Research API is restricted.
- Instagram API access is primarily for Professional Business/Creator accounts and permitted use cases.
- YouTube public metadata is quota-limited.
- Facebook public Page data requires permissions/feature approval.
- LinkedIn is permission-based; scraping is prohibited.
- X API access and pricing must be verified against current official policy before implementation.

Build authorized platform-specific adapters and permissions. Never evade access controls.

---

## 6. Creator and partnership prospecting strategy

The user wants an Iman Gadzhi-inspired creator/business prospecting and partnership model. This is a strategy reference, not an official relationship or permission to copy private methods.

GiGo should eventually:
- Find suitable creators, businesses and potential partners across relevant social platforms.
- Evaluate niche, audience alignment, audience size/growth where authorized, typical views/engagement, credibility, consistency, offer/partnership fit, evidence quality/confidence, and red flags.
- Score prospects using explainable, evidence-backed criteria.
- Keep follower count from dominating the score.
- Preserve URLs, timestamps, collection provenance and source excerpts.
- Identify email/contact routes only where legitimately public/authorized.
- Draft individually relevant partnership proposals from verified observations.
- Use CRM pipeline stages and manage responses/follow-ups.
- Stop immediately on reply, opt-out, hard bounce, complaint or suppression.
- Never invent personalisation, claim relationships that do not exist, or send without authorization.

---

## 7. Outreach campaign system — migrations 0022–0035

### Campaign foundations
- `0022_outreach_campaigns.sql`: owner-scoped campaigns, recipients, messages, events, suppressions; RLS and statuses.
- `0023_outreach_campaign_approval.sql`: `gigo_approve_outreach_campaign(...)`, explicit approval and validation of sender, recipient/message caps, follow-up settings, timezone, quiet hours and send windows. API approval endpoint.
- `0024_outreach_recipient_guard.sql`: owner context, active campaign, suppression and recipient cap trigger.
- `0025_outreach_templates.sql`: owner-scoped templates; initial sequence 0 and follow-ups 1–5; allowed personalization fields: `first_name`, `organisation`, `niche`, `specific_observation`, `offer_summary`.
- `0026_outreach_template_approval_guard.sql`: campaign approval requires complete contiguous template sequence; sets template `approved_at`.
- `0027_outreach_template_immutability.sql`: protects approved template content from insert/update/delete. Possible cascade-delete issue remains unreviewed; no delete API currently.
- `0028_outreach_outbox_worker.sql`: message template ID, lease token/expiry, service-only claim/finish RPCs; uncertain outcomes fail closed; only confirmed safe pre-send failures retry.
- `0029_outreach_campaign_window_guard.sql`: timezone, quiet-hour and send-window/follow-up validation.
- `0030_outreach_sequence_preparation.sql`: prepares approved-template message snapshots into durable outbox. API route `POST /api/v1/outreach/campaigns/{campaign_id}/prepare`. Up to 25 recipients per request. Uses verified lead data; missing personalization causes skip, never fabrication. Preparation does not send.
- `0031_outreach_inbound_event_safety.sql`: service-only event RPC for reply, bounce, unsubscribe, complaint. Stops queued follow-ups; hard bounce/unsubscribe/complaint create suppression. Original provider webhook signature verification was future work.
- `0032_outreach_followup_clock.sql`: follow-up clock starts after previous message is provider-accepted (`sent_at`), not when sequence is prepared. Claim requires predecessor sent. Expired leases fail closed as uncertain; no blind retry. Service-role only.
- `0033_outreach_contact_eligibility.sql`: recipient contact authorization status/basis/evidence/review time and marketing-contact registration. Sending gate requires approved contact basis, evidence and provider registration. Existing recipients remain unreviewed. API endpoint `POST /api/v1/outreach/recipients/{recipient_id}/eligibility`.
- `0034_outreach_outbox_privilege_hardening.sql`: removes authenticated direct writes to `outreach_messages`; owners retain read-only access. Removes the authenticated preparation RPC and replaces it with service-role-only RPC. API verifies caller identity and performs owner-scoped reads with user's bearer token, then invokes RPC with server-side Supabase secret key and verified owner ID. Modern `sb_secret_` is sent as `apikey`; only legacy JWT-style service-role keys get bearer header. SQL rechecks ownership, approval, recipient eligibility, suppression, template sequence and idempotency.
- `0035_outreach_inbound_event_idempotency.sql`: dedicated provider, provider-account and provider-event ID columns on events; unique index on that triple; service-only inbound RPC reserves unique event identity before applying effects, making concurrent duplicate delivery race-safe.

### Outreach APIs and tests
Current routes are in `src/index.ts` for campaigns, recipients, templates, approval, preparation and eligibility.
Test suite: `tests/outreach-api.test.mjs` includes API and SQL safety assertions for preparation, inbound events, follow-up timing, provider policy, eligibility and migrations 0034/0035.

### Critical remaining outreach risks before any sending
1. **Approved-template rendering integrity is now implemented in migration 0036.** The API can no longer submit message copy; the service-only SQL function renders from approved immutable templates and owner-scoped stored data/evidence. This migration is committed but unapplied. The future sender must still perform a separate immediate pre-network-send recheck to close the claim-to-send suppression race.
2. Review RLS and all status-transition paths for `outreach_messages`, not only direct authenticated message table writes.
3. Provider adapters are empty. No provider API key, sender, verified domain, webhook or sender integration is configured.
4. Inbound webhook must verify raw-body signature, expected provider account and message/recipient correlation before service-role RPC call.
5. Re-check suppressions and eligibility immediately before provider send, including events arriving while a message is in-flight.
6. Add safe unsubscribe links/footer and opt-out processing.
7. Provider acceptable-use terms, local law, lawful basis, sender authentication and provider audience rules must be assessed before any outreach. This is not legal advice.
8. Do not use transactional email endpoints to disguise marketing or partnership outreach.

---

## 8. Email provider research and policy

Research checked 2026-11-22:

### Resend
- Free tier researched: 3,000 emails/month, 100/day.
- Marketing broadcasts separate from transactional API and limited to existing contacts.
- Official pages:
  - https://resend.com/pricing
  - https://resend.com/features/email-api
  - https://www.resend.com/blog/engineering-idempotency-keys
  - https://resend.com/features/webhooks

### Brevo
- Free tier researched: 300 sends/day, up to 100k contacts, branding footer; marketing and transactional are distinct.
- Official pages:
  - https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan
  - https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans
  - https://developers.brevo.com/reference/create-email-campaign
  - https://developers.brevo.com/docs/send-a-transactional-email
  - https://developers.brevo.com/docs/transactional-webhooks
  - https://developers.brevo.com/docs/secured-webhooks

### Other
- Gmail API/account quotas were checked; do not assume Gmail is an appropriate marketing sender.
- Marketing/relationship outreach must use an approved marketing channel and current provider rules; both researched providers require registered contacts for their marketing channels.
- `src/outreach/providers.ts` defines provider-neutral contract, provider catalogue, channel selection, stable idempotency key and conservative retry logic. `OUTBOUND_PROVIDER_ADAPTERS` is empty.
- Resend idempotency key window researched as 24 hours; same key must be reused with same payload. Unknown/ambiguous outcomes are never automatically retried.

---

## 9. AI provider router

`src/assistant/providers.ts` includes Gemini, Groq, OpenRouter, GLM, NVIDIA NIM and Cloudflare Workers AI.
- User has API keys for Gemini, Groq, OpenRouter, GLM and NVIDIA; do not assume every provider is configured or tested.
- Groq successfully tested once; others unconfirmed.
- Cloudflare default Workers AI model: `@cf/zai-org/glm-4.7-flash`; free allocation researched at 10k Neurons/day, excess fails on Free.
- No paid fallback.

---

## 10. Immediate next tasks (continue in order)

### Task A — outreach security audit before any send path — COMPLETED IN CODE (migration 0036)
- Audited migrations 0022–0035, outreach RLS, grants, triggers, APIs and message status transitions.
- Replaced caller-supplied message content with database-side rendering from approved templates and owner-scoped recipient/profile/evidence records.
- Revoked authenticated/PUBLIC direct outbox writes and reset message privileges to read-only for authenticated owners.
- Closed direct campaign-row approval forgery: direct campaign UPDATE is revoked; inserts must be draft/unapproved; approval uses a SECURITY DEFINER RPC with explicit auth.uid() ownership check.
- Final queued-to-sending trigger rechecks campaign approval/revocation, recipient authorization, provider registration, suppression, approved template identity, recipient sequence state, schedule and quiet hours.
- Added tests for API identifier-only preparation, SQL-bound rendering, client read-only access, final guard and campaign approval bypass.
- CI PASS on commit 029c4f656a6f18913600d016df0261a1e528a94b: typecheck PASS; 68/68 tests PASS; Actions run 45103534399.
- Migration 0036 is committed but NOT applied. SQL was not executed against Supabase/Postgres in this task; CI tests are source-level/static tests plus TypeScript/unit checks, not a live migration validation.
- No provider adapter, webhook endpoint, send worker, sender credential or live send is enabled.
- Remaining send-specific gap: future worker must call a separate service-only just-in-time authorization/suppression check immediately before the provider network request, since a new suppression can arrive after claim but before send.

### Task A2 — central GiGo autonomy and permission engine — INITIAL V1 COMPLETED IN CODE
- Added src/assistant/autonomy.ts with action classification, default observe/analyse/draft/internal_execute scopes, approval-gated external execution, unknown-tool fail-closed behavior and a non-overridable financial hard deny.
- Integrated authorizeToolAction into src/assistant/runtime.ts before every model-requested tool execution.
- Exposed current policy summary through src/assistant/registry.ts capability reporting.
- Added tests/autonomy-policy.test.mjs for internal scopes, external approval, financial hard deny, unknown tools and runtime enforcement.
- Updated docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md.
- CI PASS on commit 8bf7cee2678bceb5218e941c1aaaff4b25ba3875: typecheck PASS; 75/75 tests PASS; Actions run 45103961661.
- Limitations: policy scopes are currently code-defaults, not yet stored as owner-configurable settings. External approval is represented by a policy evaluator input but no durable approval workflow is wired to it. No action audit table, pause/stop UI, or financial-data connections exist.

### Task A3 — durable owner-configurable autonomy policies and action audit — NEXT
- Add owner-scoped policy records and audit events with migration(s), RLS and service/API access.
- Preserve non-overridable financial hard deny in code and SQL; never make financial execution a configurable scope.
- Persist explicit approval records with bounded action, target, schedule, expiry, limits and revocation.
- Add pause/stop controls and audit every decision/result; unknown tools remain denied.
- No money-moving integration or external action activation.

### Task B — provider-neutral inbox correlation
- Map provider account, provider message ID, GiGo message ID, recipient and campaign.
- Inbound event mapping must verify account and provider signature before processing.
- Store only necessary metadata; avoid unnecessary full email bodies.
- Reply stops follow-ups; bounce/unsubscribe/complaint suppresses as applicable.
- Add tests for spoofed account, mismatched recipient, duplicate and concurrent duplicate webhook events.

### Task C — provider adapter dry-run only
- Build a provider-neutral adapter with mock/dry-run implementation first.
- Evaluate Brevo marketing campaign path against registered-contact and unsubscribe rules. Resend is another possible option; verify current official policy before implementing.
- No live sending until explicit user approval and sender/legal/provider prerequisites are complete.

### Task D — cross-platform prospect discovery
- Implement capability/permission model first; do not pretend all platforms are available.
- Build one authorized adapter at a time, based on official API/permission routes.
- Add evidence-backed creator qualification and explainable score.
- Preserve platform limits, quotas, user authorization and provenance.

### Task E — business operations
- CRM pipeline, offer/product workflows, campaign analytics, reply management, customer onboarding/support, scheduled business reviews, content operations, proactive reports and voice assistant.
- All external actions remain bounded by explicit approvals.

---

## 11. File and change ledger

| Date | Change | Files / migrations | Verification / state |
|---|---|---|---|
| 2026-11-22 | Message preparation engine | migration 0030; API route; tests/docs | Prepared only; no send |
| 2026-11-22 | Inbound event handling and follow-up cancellation | migration 0031; tests/docs | Service-role RPC; webhook not active |
| 2026-11-22 | Follow-up timing correction | migration 0032; tests/docs | Delay starts after provider acceptance |
| 2026-11-22 | Provider policy contract and research | `src/outreach/providers.ts`; tests/docs | No adapters or credentials |
| 2026-11-22 | Contact authorization and marketing registration gate | migration 0033; API route; tests/docs | Existing recipients unreviewed |
| 2026-11-23 | Outbox privilege hardening | migration 0034; `src/index.ts`; `tests/outreach-api.test.mjs`; `docs/UNIVERSAL_COLLECTION_ENGINE.md` | Commit chain culminated in 9138f95; typecheck/tests PASS |
| 2026-11-23 | Atomic inbound webhook deduplication | migration 0035; tests; docs | Commit 9f91d26; typecheck/tests PASS |
| 2026-11-23 | Outreach security audit and database-side rendering | migration 0036; src/index.ts; tests/outreach-api.test.mjs; docs/UNIVERSAL_COLLECTION_ENGINE.md | Commits 4c6fecb, 51d7881, 3563e31, 1ec5b2e, c5c34bc, 2b4caf7, 5ebe257, 802ec66, fb863f0, 029c4f6; final CI PASS run 45103534399; migration unapplied |
| 2026-11-23 | Central autonomy policy V1 | src/assistant/autonomy.ts; src/assistant/runtime.ts; src/assistant/registry.ts; tests/autonomy-policy.test.mjs; docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md | Commits 01c4c75, 5a1b170, 0b92f49, 36d47b9, dc218be, 16b5c33, 8bf7cee; typecheck PASS and 75/75 tests PASS; Actions run 45103961661 |
| 2026-11-23 | Create living project memory | `memory.md` | Commit `0524db569ad0e90d23b919360f5930aa5cd3af3d`; documentation-only commit; no new Actions run was triggered. Earlier code verification on `9f91d26` remains PASS. |

**Important:** this ledger records code committed to the feature branch. Migrations 0030–0035 are not applied to Supabase, and none of the email provider/webhook/send functionality is live.

---

## 12. How to continue this project in a fresh conversation

1. Read this `memory.md` first.
2. Fetch current branch HEAD from GitHub; do not assume the last recorded commit is still latest.
3. Inspect the exact current file(s) and SHA before edits.
4. Continue from **Task A: outreach security audit and approved-template rendering integrity**.
5. After each task, update this file in the same branch with:
   - date and purpose;
   - exact files and migrations changed;
   - security/architecture decisions;
   - commit SHA(s);
   - tests run and exact outcomes;
   - unapplied/deployment status;
   - remaining risks and next task.
6. If any test fails, record it, diagnose and fix it before describing the work as complete.
7. Never say a migration was applied, a worker deployed, an email sent, or an integration connected unless directly verified.

This file is the durable project handover, but it is not a substitute for checking live GitHub state, CI, Cloudflare or Supabase before making operational claims.


---

## 13. Product direction update — broad GiGo autonomy, human retains monetary authority (2026-11-23)

The user is considering giving GiGo broad capabilities across the personal-assistant and business-operating-system vision, with the monetary part remaining under the user's personal control. Treat this as a core product direction for future architecture.

### Design interpretation
- GiGo should be designed as a capable operating agent, not merely a chatbot or a dashboard of manual tools.
- It should be able to research, reason, plan, create and maintain work, coordinate workflows, monitor progress, manage internal records, prepare business operations, and report outcomes across the approved modules.
- The user retains control of money and financial commitments. GiGo must not independently initiate or approve money movement, purchases, paid subscriptions, paid API/service upgrades, investments/trades, loans, payouts, transfers, or other actions that create a financial obligation.
- GiGo may prepare financial information (budgets, forecasts, comparisons, cost estimates, invoices, payment instructions and decision briefs) for the user, but preparation is not authorization to pay or commit funds.
- Do not give GiGo bank/payment credentials or payment execution capability as part of the default architecture. Any future read-only financial-data connection would require a separate explicit decision and least-privilege design.
- Preserve an auditable approval boundary for all external side effects. The user has expressed a broad autonomy goal, but has not yet explicitly defined which non-financial external actions GiGo may execute without per-action approval. Until a configurable permission model is implemented and approved, keep existing approval gates for sending, publishing, contacting people, changing external accounts and other consequential external actions.
- Implement autonomy as explicit capability scopes and policies: observe/read, analyse, draft/prepare, execute, and spend. Spending/financial execution remains disabled and human-controlled.
- Record each delegated action, policy basis, result, timestamps and any approval. Provide pause/stop controls and a clear activity log.

### Architecture implications
- Add a central autonomy/permission policy layer rather than scattering ad hoc confirmation checks across modules.
- Separate financial data preparation from payment execution; no money-moving tool should be exposed to the general agent tool registry.
- Add a hard-deny financial action category that cannot be overridden by ordinary task instructions or a general autonomy toggle.
- Add configurable per-module scopes for non-financial actions, with least privilege, bounded limits, revocation, audit logging and safe failure.
- Future agent planning must identify actions that incur cost or financial liability before attempting them. Free-tier quota exhaustion must stop safely rather than silently falling back to paid services.

### Status
This is a product/architecture decision recorded from the user's stated direction; no new autonomy code, financial integration, payment permission or external-action authorization has been implemented by this note.

### Next implementation sequence
1. Outreach security audit is complete in code (Task A); do not activate any sender or apply migration 0036 without separate approval.
2. Initial central autonomy policy V1 is implemented and tested (Task A2), including the non-overridable financial hard-deny.
3. Next build durable owner-configurable scopes, approval records, audit events and pause/stop controls (Task A3).
4. Then continue provider-neutral inbox/webhook work and dry-run adapters.


---

## 14. Outreach security audit completion — migration 0036 (2026-11-23)

### Exact changes
- supabase/migrations/0036_outreach_database_rendering_and_final_guard.sql
- src/index.ts
- tests/outreach-api.test.mjs
- docs/UNIVERSAL_COLLECTION_ENGINE.md

### Security changes
1. Database-side template rendering: API preparation accepts only optional recipient_id; subject/body/template/evidence cannot be supplied by the client or API caller. A service-role-only RPC receives verified owner, campaign and recipient IDs and renders from approved template rows inside Postgres.
2. Trusted personalization provenance: rendering reads recipient name/organisation, campaign offer summary, the selected owner's social profile niche and selected lead-evidence excerpt. It permits only first_name, organisation, niche, specific_observation, offer_summary; requires each placeholder to be declared in the approved template's personalization fields and rejects missing, undeclared, unknown or unresolved placeholders. Evidence references for niche and specific observation are stored with the message.
3. Outbox privileges: direct PUBLIC, anon and authenticated privileges on outreach_messages are revoked; authenticated owners receive SELECT only. The service-only preparation RPC is the only queue insertion path.
4. Campaign approval boundary: direct campaign UPDATE privileges are revoked from PUBLIC/anon/authenticated. Owners can read/create/delete their campaigns; insert policy only accepts draft/unapproved records with no sender/approval caps enabled. Campaign approval is performed by the authenticated owner RPC, now SECURITY DEFINER with explicit auth.uid() owner verification and bounded input validation.
5. Final claim-time guard: the queued-to-sending trigger rechecks campaign active/approved/not revoked, recipient contact authorization and review evidence, provider marketing registration, matching email, suppression list, approved template identity, sequence state, send window, quiet hours and due time.

### Commit chain
- 4c6fecbb399c3d2558a1634d0eb5187b748629f8 — initial migration 0036.
- 51d78813ff6fe862f5581105cba18f31b64f63c7 — API now delegates rendering to trusted SQL.
- 3563e31c7b50d04f7ba6d2557d3099d6ad642a06 — rendering and guard tests.
- 1ec5b2e2396f57c7c1cc65b96f27563fd9e79555 — SQL regex escaping and independent row-found checks.
- c5c34bc6b06e21cc3beb042d8f0a37348ffaf0fb — prevent direct campaign approval mutation; secure approval RPC.
- 2b4caf78445043ca22044a518622d17bd89f181d — campaign approval bypass test.
- 5ebe257d5bf0681c2c3acaddab0aa3540bb9b653 — constrain direct campaign creation to draft/unapproved.
- 802ec6666641cc1784fd4842c744b16f161062ba — corrected suppression test assertion; 68/68 tests PASS and typecheck PASS.
- fb863f024b88cd4be27c0e190b17bd81d4a60024 — documentation update; CI PASS.
- 029c4f656a6f18913600d016df0261a1e528a94b — explicit SQL expression grouping; typecheck PASS and 68/68 tests PASS; Actions run 45103534399.

### Verification and deployment state
- Latest branch HEAD when recorded: 029c4f656a6f18913600d016df0261a1e528a94b.
- Actions run 45103534399: TypeScript typecheck PASS; test suite 68 passed, 0 failed.
- SQL migration has not been applied or executed against Supabase/Postgres. Static SQL-source assertions are not a substitute for live migration validation.
- No worker deployed, provider connected, webhook activated, or email sent.
- Future sender still requires a service-only just-in-time eligibility/suppression recheck immediately before network send to close the in-flight suppression race.

### Next task
Implement Task A3 — durable owner-configurable autonomy policies and action audit. Preserve the non-overridable financial hard deny and keep consequential external actions gated until bounded permissions are explicitly designed.


---

## 15. Central GiGo autonomy policy V1 (2026-11-23)

### Implemented files
- src/assistant/autonomy.ts — central action classification, default scopes, policy evaluation and financial hard deny.
- src/assistant/runtime.ts — every model-requested tool call is authorized before executeTool is called.
- src/assistant/registry.ts — current autonomy policy summary is exposed in capability reporting.
- tests/autonomy-policy.test.mjs — policy and runtime enforcement tests.
- docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md — architecture and owner financial-control boundary.

### Current V1 rules
- Default allowed scopes: observe, analyse, draft and internal_execute.
- External execution is disabled by default. Even if the external scope is enabled, explicit approval is required by the default policy.
- Financial execution is a hard deny and is not an available policy scope. It cannot be overridden by an ordinary approval boolean or broader non-financial scope list.
- Unknown tool names fail closed.
- Current registered internal tools are explicitly classified; any new tool must be classified before it can run.

### Verification
- Commit 8bf7cee2678bceb5218e941c1aaaff4b25ba3875.
- GitHub Actions run 45103961661: TypeScript typecheck PASS; 75 tests PASS; 0 failures.
- Current feature branch head at the time of this memory update is being advanced by documentation-only commits; the latest code-verified commit remains 8bf7cee.
- No deployment or database migration was performed.

### Not yet implemented
- Durable owner-configurable permission settings.
- Persisted approval records and bounded approval scopes.
- Owner-scoped autonomy audit event table and API.
- Global pause/stop controls or UI.
- Any payment, bank, wallet or money-moving integration.

### Next task
Task A3: implement durable owner-configurable autonomy policies and action audit, preserving the hard financial deny in both runtime and database policy design.


## 16. User clarification — concise automatic messaging policy (2026-11-23)

The user explicitly permits GiGo to send messages automatically, provided outbound messages are very short, structured, simple and direct. This is a narrow messaging permission, not blanket permission for all external actions.

### Product requirements
- GiGo may automatically send eligible messages after the relevant campaign/template and recipient scope have been explicitly approved and all runtime safety checks pass.
- Message format should be compact and predictable: brief greeting (when appropriate), one verified reason for contact, one concise value proposition or useful point, and at most one clear next step.
- Default content limits for the first implementation: subject up to 80 characters; plain-text body up to 500 characters. No attachments, long introductions, multiple topics, excessive claims, pressure tactics or invented personalization.
- Use approved, immutable templates and evidence-backed personalization only. If required facts are missing, do not send.
- Automatic send remains bounded by campaign approval, recipient cap, contact authorization/registered-contact requirements, suppression and opt-out checks, quiet hours/send windows, provider rules, rate limits, idempotency and audit logging.
- A reply, unsubscribe, complaint, hard bounce, revoked campaign approval or global pause must stop subsequent sends/follow-ups.
- This permission does not authorize arbitrary cold messaging, bulk unsolicited messages, social DMs or bypassing platform restrictions. Each channel requires its own lawful/authorized eligibility checks.
- External publishing, account changes, commitments and other external actions remain separately gated.
- Financial actions remain permanently hard-denied.

### Implementation impact
- Task A3 durable autonomy policy must model a narrowly scoped message_send permission separately from generic external_execute; it may support auto-send only for a pre-approved campaign and bounded recipients/templates/window/caps.
- The database and runtime must reject any attempt to broaden message permission beyond that campaign's immutable approval.
- Add tests for message length/structure, approval binding, opt-out/suppression, campaign revocation, pause, quotas and no arbitrary external-send bypass.
- No provider adapter, webhook or live sender is configured. No messages have been sent by this code.


## 2026-11-23 — concise automatic messaging and mandatory sender signature

User clarified outbound messaging behavior:
- GiGo may automatically send messages within an explicitly authorized, bounded campaign; it does not need per-message approval once the campaign-level authorization and all policy checks are satisfied.
- Outbound messages must be short, structured and direct. Default structure: brief greeting (when appropriate), one specific reason for contact, one concise value proposition, and one simple next step.
- Default limits: subject at most 80 characters; body at most 500 characters, including the sender signature. Avoid long introductions, unnecessary explanations, multiple topics and attachments by default.
- **Every outbound message must end with the owner's confirmed name as the writer/sender**, especially partnership messages, and this applies to other message types too. The signature is mandatory and must be appended by the trusted message-rendering layer, not left to the language model to remember. The actual signature name has not been confirmed by the owner; do not infer it from an account/profile name or hardcode a guess. Store the owner's confirmed display/signature name in owner-controlled profile settings. Until configured, external message rendering/sending must fail closed rather than omit or invent the signature. The signature counts toward the body character limit.
- These rules do not weaken recipient authorization, consent/contact eligibility, suppression/opt-out, provider/platform compliance, approved-template, schedule, rate-limit, audit, campaign-boundary or pause controls. Do not send arbitrary unsolicited messages or bypass restrictions.
- Financial execution remains permanently hard-denied.

Implementation status: requirement recorded in project handover and product blueprint; not yet implemented in the message-rendering code. The next outreach implementation must make the signature deterministic and test that every rendered message ends with the configured owner signature, including partnership templates and short-message length enforcement. No database migration was applied and no deployment or live sending occurred.


## 17. Task A3 — durable autonomy governance schema (2026-11-23)

### Committed
- `supabase/migrations/0037_durable_autonomy_governance.sql`
- `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md`

### Database structures
- `autonomy_control_state`: one owner-scoped global pause state. A missing row must be interpreted as paused/fail-closed by the runtime integration.
- `autonomy_policies`: owner-scoped non-financial scopes only: observe, analyse, draft, internal_execute, external_execute. Financial is absent from the SQL allowlist. Generic external execution must always require approval.
- `autonomy_approvals`: expiring approval bound to exact tool name, target reference, SHA-256 canonical-parameter hash and max action count; includes owner revocation RPC.
- `autonomy_audit_events`: owner-readable, service-written audit log with a per-owner idempotency-key unique index.

### Security
- RLS enabled on all four tables.
- Authenticated owners have read-only table access. Policy/pause/approval changes use SECURITY DEFINER RPCs deriving the owner from `auth.uid()`.
- Authenticated clients cannot directly write pause, policy, approval or audit rows.
- Audit events are not updateable/deletable by authenticated users; service role receives only SELECT/INSERT.
- SQL rejects financial scope configuration and rejects financial-looking tool names when creating an approval. This is defense in depth; the TypeScript financial hard deny must remain first and non-overridable.
- No generic message_send scope was added. The user's automatic short-message permission must remain tied to separately approved outreach campaigns, exact eligible recipients/templates and provider checks—not a broad external-execution toggle.

### Commits
- `184ed3537f232abb261472089054bf8762f6ddfa` — initial migration 0037.
- `3b39983655f5bf880adfb8ba919d7ae07897f74b` — harden audit grants, add approval revocation and tighten financial tool-name boundary.
- Blueprint documentation commit is the immediately preceding commit in this branch sequence; fetch branch HEAD to obtain its SHA before future edits.

### Verification and status
- Migration is committed only; it has NOT been applied to Supabase.
- No runtime policy lookup, pause enforcement, approval consumption, audit event emission, API endpoints or UI are wired yet.
- No deployment or live test.
- This schema milestone is not permission to send messages. Outreach still has no provider adapter or live sender.
- Automated CI for the latest commits has not yet been checked in this task.

### Sender signature requirement (pending owner display-name confirmation)
- Every outbound message must end with the owner's name on a separate final line, particularly partnership messages.
- Signature must be appended by trusted rendering code and included within the 500-character body limit.
- Do not hardcode a guessed account/profile name. Store the owner's confirmed signature/display name in owner-controlled profile settings. Until configured, external message rendering/sending must fail closed rather than omit or invent the signature.
- Short message defaults remain subject <=80 characters and plain-text body <=500 characters including signature.
- No message has been sent.

### Next implementation slice
1. Add owner signature/display-name setting with a safe update path and test validation.
2. Wire policy and pause reads into runtime; fail closed on missing/unavailable policy storage.
3. Add service-only approval consumption and audit RPCs with atomic quota/idempotency enforcement.
4. Add owner API endpoints for policy, pause, approval and audit reads.
5. Add integration tests for owner isolation, forged rows, pause, expiry, revocation, quotas, fail-closed DB outage and immutable financial hard deny.
6. Keep the message_send grant campaign-bound and do not enable any sender until provider/webhook/pre-send suppression controls are implemented.


## 18. Partnership commercial offer requirement (2026-11-23)

The user requires every partnership message/proposal generated by GiGo to include a **50/50 deal offer**, so the partner and the owner's side can both earn from the partnership.

### Default offer definition
- Default wording: propose that each party receives 50% of **net revenue attributable to the agreed partnership, after only direct costs that both parties agreed and documented in advance**.
- Do not leave "50/50" ambiguous: before a deal is finalized, specify included revenue, attribution/tracking, agreed deductible direct costs, each party's responsibilities, payment timing/records, duration, refunds/chargebacks and exit terms.
- This is a proposal, not accepted terms, guaranteed income, a claim of prospect agreement or a promise of results.
- GiGo must not invent projected earnings or claim that either party will definitely make money.
- GiGo may present the standard offer in an owner-approved partnership campaign. It must not accept counteroffers, negotiate binding terms, sign contracts, grant exclusivity or make financial commitments for the owner. Final agreement and material changes require explicit owner approval.
- Keep partnership messages concise and within existing limits: subject <=80 characters, body <=500 characters including the mandatory owner signature.
- All partnership messages end with the owner's confirmed signature, appended by trusted rendering code. Until the owner confirms/configures the signature name, external sending fails closed.
- Existing contact authorization, provider marketing registration, opt-out/suppression, approved campaign/template, schedule, rate limits, pause and audit safeguards remain mandatory.

### Files and commit
- Updated `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md` with the partnership revenue-share standard.
- Blueprint commit: `1ec1e6f9cbede3024f07784a58e35f6b87f4c091`.
- Updated `memory.md` in the following commit to preserve this requirement.
- This is a product requirement/documentation milestone; it does not activate a sender or create a legally binding offer. No migration applied, no deployment and no message sent.


## 2026-11-23 — Task: deterministic outbound signature and partnership terms

- Added `supabase/migrations/0038_outreach_signature_and_partnership_terms.sql` (migration commit `2e3cdc9d71fc15a6e06852640c7bab2c764bc219`).
- Added `tests/outreach-signature-partnership.test.mjs` (test commit `0401d2036f62492bf3240c3ff69095aee10eb4d0`).
- The migration creates owner-scoped `owner_message_settings`; the owner sets the exact signature through `gigo_set_owner_message_signature(text)`. No signature is assumed or prefilled. Queued/sending/sent message persistence fails closed until a valid signature exists.
- Adds `campaign_kind` (general/partnership) and owner-only `gigo_set_outreach_campaign_kind(uuid,text)`, editable only while the campaign remains draft and not approved.
- Trusted database trigger appends the signature as the final line; enforces subject <=80 chars and body <=500 chars including signature; partnership campaigns receive deterministic 50/50 language over net revenue attributable to that partnership, less only direct costs agreed in writing in advance. Unsupported earnings guarantees/projections are rejected.
- Trigger runs on insert and relevant updates, so later status transitions cannot bypass the rule. This is a content guard, not a provider sender; it does not send or enable messages.
- **Not applied/deployed:** migration 0038 is committed only. No provider adapter, webhook, send worker or live campaign is enabled. Signature remains unset pending the owner's exact chosen display name. CI has not yet been checked for these two commits.
- Important remaining partnership terms for a binding agreement: define included revenue, attribution/tracking, mutually approved direct costs, responsibilities, payment timing/records, refunds/chargebacks, duration and exit. GiGo must not accept counteroffers, sign or bind the owner; material changes/final agreements require explicit owner approval.
- Next: verify CI and static SQL tests; inspect and wire campaign-kind and signature settings into the owner UI/API; implement bounded automatic campaign sending only after contact/provider compliance, campaign approval, stop controls, pause/audit and final owner policy checks are complete. Continue durable autonomy runtime integration. Financial actions remain hard-denied.


## 2026-11-23 — Signature confirmed and authenticated settings API

- Owner explicitly confirmed the outbound sender signature as `STANLEE`.
- Added authenticated `GET/POST /api/v1/settings/message-signature` in `src/index.ts` (commit `6d8d1e1e4cc5c2cb252614bbb6c307c9da36adaa`). GET reads only the verified owner's setting; POST accepts only a plain-text signature name and calls the owner-authenticated `gigo_set_owner_message_signature` RPC. It never trusts a caller-supplied owner ID.
- Added API assertions in `tests/outreach-api.test.mjs` (commit `367a56dbc2df712c086743964a1abd6982b998e9`).
- The owner's exact confirmed value is `STANLEE`. The API endpoint is ready in source, but it has not been called against production because migration 0038 is not applied and deployment was not authorized. Do not claim the database profile is populated yet.
- Migration 0038 remains unapplied; no provider sender or live campaign is enabled. The existing database trigger remains the final fail-closed signature/length/partnership guard.
- Next: expose campaign-kind selection via authenticated API; inspect and wire UI; then verify CI. Continue durable autonomy persistence/runtime and the remaining GiGo workflows. Keep financial hard deny and campaign-level external-action boundaries intact.


## 2026-11-23 — CI investigation and autonomy test correction

- The earlier CI run `45107401543` failed in one pre-existing governance test, not the new partnership tests. The assertion incorrectly prohibited every `INSERT INTO autonomy_control_state`, although the migration correctly uses an owner-authenticated pause RPC upsert; it did not distinguish a dangerous global seed from a user-triggered pause update.
- Corrected `tests/autonomy-governance-sql.test.mjs` to reject a global seed before the owner RPC definitions while explicitly requiring the owner RPC upsert (commit `21f3dcb18bb3b372544c23b61790b3f38510f655`).
- Signature settings API and test commits: `6d8d1e1e4cc5c2cb252614bbb6c307c9da36adaa`, `367a56dbc2df712c086743964a1abd6982b998e9`. CI on the latter was still in progress at the time of this note.
- Signature value confirmed as `STANLEE`; API not yet invoked and migration 0038 not applied. No deployment or live sending.
- Next: verify latest CI; continue campaign-kind API/UI and durable autonomy runtime integration. Do not treat the corrected test as proof that the SQL migration is deployed or runtime governance is integrated.

## 2026-11-23 — Campaign-kind API integration

- Added authenticated POST /api/v1/outreach/campaigns/{campaign_id}/kind in src/index.ts (commit 49b9d58c3a9de86e34997beec42e4646cecabf06).
- The route verifies the bearer session with Supabase, accepts only campaign_kind: general or partnership, rejects extra fields, and invokes gigo_set_outreach_campaign_kind using the caller's authenticated JWT. It does not accept an owner ID or use service-role credentials.
- The database RPC in migration 0038 remains the authority: it only changes campaigns owned by the caller while draft and not approved/rejected as allowed by the migration.
- Added source-level API tests in tests/outreach-api.test.mjs (commit 6f94aaa66596aadb70979795f1ee44745b1522cf).
- CI for these commits has not yet been checked. Migration 0038 remains committed but unapplied; no API deployment or campaign change has occurred.
- Next: check CI; inspect the actual UI structure and wire signature/campaign kind controls where a secure authenticated UI exists. Continue durable autonomy enforcement: fail-closed pause/policy reads before every tool execution, exact-bound approval consumption, audit logging and owner endpoints. Then continue remaining research/lead/business workflows. No paid services, live sending, payment execution or deployment without explicit owner authorization.

## 2026-11-23 — Campaign settings, SQL repair and signature UI

- Added authenticated POST /api/v1/outreach/campaigns/{campaign_id}/kind (commit 49b9d58c3a9de86e34997beec42e4646cecabf06) and source-level tests (6f94aaa66596aadb70979795f1ee44745b1522cf). The route verifies the owner session and calls the owner-authenticated migration 0038 RPC; only general/partnership values are accepted. No owner ID is trusted from the request.
- CI exposed an invalid regular-expression literal in the new route. Fixed it in commit 1f500b4ebb3dad170944a474ca2fd2053478fa0b. The earlier CI failures on commits 49b9d58 and 6f94aaa are therefore known syntax failures, not successful verification; check the post-fix run.
- Audited migration 0037 and found its final function/grant section contained literal escaped newline text and an invalid dollar-quote delimiter. Rewrote that tail with actual SQL line breaks and a valid $$ function body in commit 7b673cb7d84ae0ed14dd03be21ca0ffcc5ec6687. Added a regression test in commit 15e157e5459a1dd5f64d506667e22279f6299500. The earlier run on 7b673cb was checked out before the route regex fix and failed on the same index.ts parse error; the SQL regression test is awaiting CI.
- Added owner signature controls to public/settings.html and connected public/settings.js to GET/POST /api/v1/settings/message-signature (commits cab5a50944c9b715607083088c5aa3875bc39fc7 and 5628a284940a6da121515037ad6a4403054ab77c). The field defaults to the user-confirmed STANLEE value, but the UI reports database state accurately and only confirms saved after the API succeeds. This is not yet live because migration 0038 remains unapplied and no deployment occurred.
- Current latest commits include 15e157e5459a1dd5f64d506667e22279f6299500; CI runs for the regex fix and later UI/test commits were queued or in progress at last check. Do not claim pass until confirmed.
- Remaining major work is substantial: durable autonomy runtime must read pause and policy state before every tool, fail closed on missing/unavailable state, atomically consume exact target/parameter approvals, and write audit events; add owner APIs/UI; complete research ingestion/evidence verification; authorized platform discovery; CRM/offers/marketing/launch/customer/analytics/learning workflows; and production operations. Existing module placeholder pages are not complete implementations.
- No migrations applied, no Worker deployment, no live outreach, no external campaigns and no payment execution. Financial actions remain permanently hard-denied. Preserve zero-budget constraints and update this memory after each meaningful implementation task.
## 2026-11-23 — Durable autonomy runtime and owner controls

- Added migration 0039_autonomy_initialization_and_approval_consumption.sql (commit 4f4f326a1a3056f3ef84ab9fe8f663898c28814d). Owner initialization creates safe default scopes but starts the global pause enabled and external execution disabled. A service-role-only RPC atomically consumes one approval only when owner, tool, target, parameter SHA-256, expiry, revocation state and remaining quota all match.
- Repaired the malformed SQL tail in migration 0037 (commit 7b673cb7d84ae0ed14dd03be21ca0ffcc5ec6687). Its prior generated tail contained literal backslash-n text and an invalid dollar-quote delimiter. A regression test was added and its assertion corrected in commit d2eb8a78bf5b6b63591e833beaee68e34b861266. CI for d2eb8a78 is still in progress at this note.
- Runtime now classifies financial/unknown actions before database access; for known tools it reads owner-scoped global pause and scope policy before execution, treats missing/unavailable state as denied, and records a service-role audit decision before allowing execution. It records a result event afterward. If the required pre-execution audit cannot be written, the tool is not executed. Runtime commits: 3d26931d793ddf642220beb6986fee24a1ab4b2d and 543ce7bc8c9598ecc8e043df3464c357d98222cb.
- Added owner APIs GET /api/v1/autonomy, POST /api/v1/autonomy/initialize, POST /api/v1/autonomy/pause and POST /api/v1/autonomy/policies in commit bddb97bd13340398e04e61bb4082217d6fee0a3e. These use the verified owner's JWT and owner-authenticated RPCs; no caller-supplied owner ID.
- Added settings UI for global pause, safe initialization and toggling only the four internal scopes; external execution is explicitly shown as blocked. Commits f75c518ec1a84605ce9e9e170e26769dcd73aa2b and a6b6a48eddd5b2045125f122d246d33047dd65cf. Added API/UI tests in 26505c061b34d7c381ed36b21f2f2cd27faa619d.
- The previous CI failures were due to: (1) the campaign-kind route regex escaping, now corrected in 1f500b4ebb3dad170944a474ca2fd2053478fa0b; (2) the new SQL regression test using over-escaped regex assertions, now corrected in d2eb8a78bf5b6b63591e833beaee68e34b861266. Do not report success until the latest run is green.
- Security boundary: external execution still has no approval consumption wired into the runtime and remains denied regardless of policy settings. Financial execution remains permanently hard-denied. Global pause row missing means paused. Missing policy or audit credentials means tool execution fails closed. This means after deployment, migration 0037/0039 and the Worker secret must be present before assistant tools can execute; do not apply/deploy without explicit owner authorization.
- Signature UI is also in place (commits cab5a50944c9b715607083088c5aa3875bc39fc7 and 5628a284940a6da121515037ad6a4403054ab77c), using the confirmed STANLEE signature, but migration 0038 and deployment remain pending.
- Next: verify latest CI; add owner audit-log and approval management endpoints/UI; add runtime integration tests and DB-failure tests; then build actual outreach campaign UI/provider-safe dry-run/webhook path. Broader incomplete modules remain research full-text/evidence, authorized cross-platform discovery, business launch, commerce (financial execution prohibited), creative, customer, analytics, learning, scheduler operations and voice. No migrations applied, no Worker deployment, no live sends.

## 2026-11-23 — CI repair and current continuation checkpoint

- Re-checked the branch rather than relying on the previous handover: the authenticated campaign-kind endpoint already exists in `src/index.ts` at `POST /api/v1/outreach/campaigns/{id}/kind`, wrapping the owner-authenticated `gigo_set_outreach_campaign_kind` RPC. It validates the verified session, accepts only `general` or `partnership`, and relies on the database RPC to restrict changes to an editable owner draft. Do not duplicate this endpoint.
- Durable autonomy work is also further along than the earlier checkpoint: migration 0039 initializes safe scopes with global pause enabled and external execution disabled; it adds service-role-only atomic exact-approval consumption. Runtime reads pause and scope policy before each known internal tool, writes a service-role audit decision before execution and a result event afterward, and denies when policy/pause/audit is unavailable. External execution remains blocked in runtime; financial and unknown actions are hard-denied.
- Verified CI run `45108569479` on commit `4a56827ba99cdd6667e213b02c2a9ca7ec6c52c5`: TypeScript typecheck passed; tests failed 1/94. The sole failure was a bad test expectation in `tests/autonomy-governance-sql.test.mjs`: it expected the SQL function terminator `$;` although migration 0037 correctly uses PostgreSQL `$$;`. This was a test assertion defect, not a typecheck or SQL runtime verification.
- Corrected the assertion to expect the complete `end;\\n$$;` delimiter in commit `ce02007f954675dcbb24d55995dc26d61aa72360`. The preceding attempt `720e14d` did not change the file because JavaScript replacement-string escaping collapsed `$$`; the successful correction uses a replacement callback. Await and inspect CI for `ce02007f...` before declaring green.
- The current `public/outreach.html` is still a placeholder and does not expose campaign creation, campaign kind, recipient review, template management, approval, or outbox state. The API and database layers exist, but the owner-facing Outreach Studio remains unfinished. Do not represent it as a complete UI.
- Signature settings UI and autonomy pause/policy settings UI already exist in `public/settings.html` / `public/settings.js`; the owner-confirmed signature is `STANLEE`. Database migration 0038 is still not applied, so the setting is not yet live.
- No migrations have been applied, no Worker deployment has been performed, and no live messages have been sent. Do not apply migrations or deploy without explicit owner authorization. Financial execution remains permanently denied.
- Next sequence: (1) verify CI after commit `ce02007f...`; (2) implement actual owner-facing Outreach Studio against the existing authenticated campaign/recipient/template/eligibility/prepare/approve APIs, including campaign-kind selection and clear status; (3) add owner audit/approval visibility and runtime failure tests; (4) complete provider-neutral dry-run sender and signed webhook only after verifying provider compliance and never enable live sending without explicit approval; (5) audit Research Engine, Universal Collection Engine, CRM, offers, product/partner workflows, scheduler, and module pages against real end-to-end capability; remove misleading placeholders or implement them; (6) document all remaining external prerequisites, then ask for explicit authorization before applying migrations or deploying.

## 2026-11-23 — Autonomy approvals and audit visibility

- Fixed the SQL regression test to assert complete PostgreSQL dollar-quote delimiters. The previous failure at migration test line 56 was a test expectation bug: the migration correctly ends the function with `$$;`, while the test expected `$;`. Fix commit: 64f89aec47dfec0672bd6edfb1ac707081967635. CI for that commit is queued/in progress and must be checked.
- Added owner-scoped GET /api/v1/autonomy/audit, GET/POST /api/v1/autonomy/approvals and POST /api/v1/autonomy/approvals/{id}/revoke in src/index.ts (commit 2a66cc8ba80792ec4513b1c50a9b3ee89d5ca14a). Every route verifies the Supabase session; approval creation is exact-tool/target/parameter-hash bound, limited to 1–1000 actions and expires within 30 days; the database RPC rejects financial-looking tools. Revocation uses the owner-authenticated RPC.
- Added a recent audit history panel to Settings (commits d0a5e27014839d798b17a4334c81689c2b855e93 and 9d295dda4b46da9b3da72d89dcedfcf2643b1ba4) and API/UI tests (commit 41963442f36ba2e68b0b2e28a089b0d0404f3b58).
- Durable runtime remains fail-closed: it does not yet consume approvals for external tools; all external execution is denied even if a row is approved. The atomic service-only consumption RPC exists in migration 0039 but is not wired to any external sender. Financial actions remain hard-denied.
- The latest successful CI has not yet been established for the new commits. No migrations applied or Worker deployed. Migration 0037/0038/0039 remain code only. Settings UI can only become functional after the corresponding migrations are applied and Worker deployment occurs.
## 2026-11-23 — Blueprint synchronization

- Updated docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md with the durable autonomy runtime, owner API/UI, safe initialization, exact approval consumption, audit history, campaign-kind API and current unapplied/deployment status (commit ce310f72caf010b5719a2e34ca8ea9bf9ae4a1e2).
- Confirmed CI run 45108697698 on commit 41963442f36ba2e68b0b2e28a089b0d0404f3b58 passed typecheck and the complete collection-engine test workflow. Subsequent audit/approval and blueprint commits are awaiting their own run completion.
- Current implementation is materially safer but not production-live: migrations 0037–0039 are not applied, Worker not deployed, and no external sender exists. Do not claim the app is complete. External execution stays blocked; financial execution is permanently denied.

## 2026-11-23 — Outreach Studio owner workflow implementation

- Replaced placeholder `public/outreach.html` with a working owner-facing campaign workspace (commit `876d15f050f8551566bd1f25202962d114cb0d02`). It includes campaign creation/listing, general vs partnership type, recipient entry and eligibility review, template authoring, bounded campaign-policy approval and queue preparation. It prominently states that no message is sent from this interface.
- Added `public/outreach.js` (commit `741c8390178d8d160dc60d83f8be1ff93a94b03a`) using the existing authenticated `GIGO_API` client. It connects to the existing owner-authenticated campaign, recipient, eligibility, template, approval, prepare and campaign-kind APIs. Eligibility approval requires the owner to enter a documented basis and HTTPS evidence URL and explicitly confirm provider marketing-audience registration. Blocking a contact remains available.
- Updated the campaign list query in `src/index.ts` to return `campaign_kind` (commit `d3e27a709b953b1c444146402444b26331e62f82`).
- Added a regression test for the Outreach Studio UI and its no-live-delivery boundary in `tests/outreach-api.test.mjs` (commit `ee88db5ba23944cf0e47cf9ae7640e9404ab66eb`).
- Important: the page only prepares database-rendered messages. No outbound provider adapter, live sender or delivery confirmation is connected. The UI's policy approval is not a legal determination that the contact is lawful; owner must independently verify consent/lawful basis, local law, provider terms and sender authentication. Migration 0038 signature enforcement remains unapplied, and migrations 0022–0039 are still code only unless separately verified.
- CI after these commits must be checked before claiming tests pass. No deployment, migration application or live send occurred.

## 2026-11-23 — Outreach Studio UI completion checkpoint

- Outreach Studio is no longer a placeholder: commit 876d15f050f8551566bd1f25202962d114cb0d02 created the campaign workspace; commit 741c8390178d8d160dc60d83f8be1ff93a94b03 connected forms to the authenticated APIs; commit d3e27a709b953b1c444146402444b26331e62f82 added campaign kind to the list query.
- The page supports draft campaigns, recipient entry, manual eligibility review with documented basis/evidence and provider registration attestation, template authoring (initial + follow-up sequence), campaign policy approval, campaign type selection (general/partnership) and database-only queue preparation. It explicitly states no messages are sent. No sender adapter or webhook is connected.
- Tightened template UI constraints to subject <=80 and body template <=340 before placeholder expansion/signature/partnership terms (commit 1ba8e465a1b026f612123dc5516ca4086aa077a5). The database remains the final 500-character rendered-body guard.
- Added tests/outreach-ui.test.mjs (commit 4bebb63c8795054079ad0077d5920360384986bd). CI for that commit failed only because a separate existing outreach-api assertion used lowercase text while the UI correctly used capitalized 'Provider send performed: no'. Fixed the assertion in commit 0470f18a85c9b78929b875a4845155e4d75d510e; its CI run is still in progress.
- The UI's owner confirmation for provider marketing registration is an attestation, not an automatic provider-side verification. The owner must independently verify contact eligibility, lawful basis, provider marketing registration, sender authentication and applicable rules.
- No migration application, deployment, external send or financial execution occurred. Migrations 0022–0039 remain code-only unless separately verified. External execution remains disabled.
- Synchronized the master blueprint with the actual Outreach Studio workflow and the no-live-delivery boundary (commit e9658368ad20262c9513a86cdbe6192c7598b2fb).

## 2026-11-23 — Research evidence assessment controls

- Added owner-facing evidence assessment controls in public/research.js (commit 011cfbe325bceb4be9fe6d7e060be1bc0afac548). For each saved source the owner can label it unreviewed, supports, contradicts, context or rejected through the existing owner-authenticated PATCH API. The UI explicitly explains that this is a human review label, not automatic fact-checking.
- Added tests/research-evidence-ui.test.mjs (commit 489c33e6bd557c83f1a9b1e4f137caf280f87b0a) to assert the accepted evidence states, PATCH path and non-verification wording.
- Research Engine still stores source metadata/excerpts and manually reviewed evidence. It does not yet ingest PDFs/HTML/CSV, extract page/line citations, perform robust full-text claim verification, index semantic/vector embeddings or export complete research reports. Do not claim those features exist.
- Outreach Studio workflow test initially failed only because the expected phrase capitalization differed from the UI string; corrected in commit 0470f18a85c9b78929b875a4845155e4d75d510e, whose CI run completed successfully. The UI build, JS wiring and campaign kind API had their own successful runs. The newer research evidence UI/test run is still pending and must be checked.
- No migrations applied, no Worker deployment, no sender adapter, no live delivery. Financial execution remains permanently denied. Continue with provider-safe dry-run design, platform-authorized collection and module-by-module audit; never claim a placeholder page is a completed workflow.

## 2026-11-23 — Research evidence regression-test correction

- Research evidence UI commit 011cfbe passed CI (run 45108915723). The follow-up test file initially failed because its static regex omitted the actual `resource === "research_sources"` qualifier in the API guard. Corrected the test to match the implementation in commit 901685f082358e3ef46c5c39e302632ea413fd18.
- The latest run for 901685f is in progress at this note. Previous failed runs 45108928175, 45108963144 and 45108967275 all trace to that same assertion failure; the UI code and typecheck were successful on run 45108915723. Verify the new run before reporting all tests green.

## 2026-11-23 — Evidence-based Analytics dashboard

- Replaced the Analytics placeholder with a live read-only workspace snapshot in public/analytics.html and public/analytics.js (commits 315e7ed616fffd3977eeda5660bc4b4125e6463b and e57970f640136ca2000d6ee1b69b6430bc930a6f). It queries saved projects, tasks, research briefs, partner candidates, leads, offers and outreach campaigns through the authenticated API client, then derives simple counts and links back to each module.
- The dashboard explicitly does not invent revenue, profit, conversion rates or ROI because transaction data is not connected. It reports incomplete module queries rather than fabricating counts.
- Added tests/analytics-ui.test.mjs (commit 671c887249df4ebead8c3c12d595d2aec175bfca). CI for these changes is pending.
- Other current branch work also added owner evidence-status assessment controls in Research Studio (commit 011cfbe...; its CI passed) and Outreach Studio UI is now connected to existing campaign APIs. No migrations or deployment occurred.
- Updated docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md with the read-only Analytics snapshot and its no-invented-financial-metrics boundary (commit db6410aa5c0e9e1a1d57a9a906ab36f8930ec34b).

## 2026-11-23 — Launch Planner implementation

- Replaced the Launch Planner placeholder with a functional internal project/milestone workspace (public/launch.html commit 785d9ebcfb1fa6537fbde23df6605b2d968afabe; public/launch.js commit 0400d9b9fae938264d1b7596f740b33b0ee19713). It creates launch projects, selects existing projects, adds a standard launch checklist, adds custom milestones and updates task statuses through the existing owner-scoped Projects/Tasks APIs.
- The standard checklist covers customer problem validation, offer/economics review, product completion, sales assets, launch content, authorized distribution/partner planning, customer support and post-launch measurement. It creates internal tasks only; it does not publish, send, purchase or pay.
- Added tests/launch-ui.test.mjs (commit d66a3defa61d171c94f532fc5bfbea617c7d6888). CI pending.
- Analytics dashboard has also been implemented as a read-only count snapshot (commits 315e7ed..., e57970f..., test 671c887...). It deliberately does not invent revenue/ROI.
- Updated the master blueprint with the Launch Planner checklist and its internal-only execution boundary (commit 214d6f84ecd9425385bf04fe7d5bd095ad567e2c).

## 2026-11-23 — Analytics, Launch Planner and Marketing Studio

- Analytics dashboard is implemented in public/analytics.html and public/analytics.js. It reads owner-scoped project, task, research, partner, lead, offer and outreach records and shows record counts/status only. It does not invent revenue/profit/ROI. Tests: tests/analytics.test.mjs. CI run 45109041932 for commit 147662c5ac61d46b3e1f2a774b43af1a2b89efe2 passed.
- Launch Planner now uses existing owner-scoped Projects and Tasks APIs for launch project creation, standard checklist generation, custom milestones and task status tracking. UI/JS commits: 0400d9b9fae938264d1b7596f740b33b0ee19713 and tests/launch.test.mjs commit d66a3defa61d171c94f532fc5bfbea617c7d6888. Blueprint synchronization commit 216a532312390f99e5094ae64edcfe64a21fd700. These are internal tasks only; no publishing, outreach, purchases or payments.
- Marketing Studio draft storage added with migration 0040_marketing_assets.sql (commit 729e84783f9b7ad05a4caf6daeaa85923ff38bc0). It creates an owner-scoped RLS table for content drafts and status. API resource /api/v1/marketing/assets added to src/index.ts (commit 398564bca241fc54632241f61d1b94ca94ea65c0).
- Replaced public/marketing.html placeholder with a content draft form/list (commit d9c1a0a92d6841eddd0f4568a1e5853d5873c097); added public/marketing.js to create, list and update internal review status (commit d6f6ca7f337d045c855b5cc3979d4bced72a36c8); added tests/marketing-assets.test.mjs (commit 1c455659709149838cc30a4232ef6ff1d35d8af7). UI and API commit CI runs passed; test commit run 45109173405 is still in progress at this note.
- Marketing asset approval is internal review status only. No social publishing, ad purchasing, email sending or external distribution is connected. Migration 0040 is committed only and has not been applied.
- Research evidence review test fix 901685f082358e3ef46c5c39e302632ea413fd18 passed CI (run 45108993026).
- No Worker deployment or database migration application occurred. Financial execution remains hard-denied. Continue with Customer Success, Creative Studio and Learning modules, then collection/research full-text and external provider integration only within documented platform rules.

## 2026-11-23 — Marketing Studio draft workflow

- Added migration 0040_marketing_assets.sql (commit 729e847...) for owner-private marketing asset drafts with types social post, email copy, landing page, advertisement, video script, blog article and other; status is draft/review/approved/archived. The table stores copy and metadata only; it does not publish or send.
- Added /api/v1/marketing/assets through the owner-scoped business-resource handler (commit 398564b...). Hardened validation in src/index.ts to require title, supported asset type and content on create, bound optional text fields, validate metadata as an object and restrict statuses (commit b455b33b616478ecc1a0cea900a270482bc5c8b6).
- Replaced Marketing Studio placeholder with a draft editor and saved-asset review/status UI in public/marketing.html and public/marketing.js (commits d9c1a0a... and d6f6ca7...). It clearly states draft storage only; internal approval does not publish.
- Added/extended tests/marketing-assets.test.mjs (commit 9cf95aaa54e81c743576c0319accb818ec4e68f9) for owner scope, draft-only boundary and field validation. CI is pending.
- Migration 0040 remains unapplied. No social publisher, email delivery, ad-buying or external campaign execution is connected.
- Synchronized the master blueprint with Marketing Studio draft storage and its no-publishing boundary (commit 794acb443055c201030d0788d05f84403558b66c).

## 2026-11-23 — Customer Success support-case workflow

- The branch now contains migration 0041_customer_support_cases.sql and a Customer Success UI/API workflow using the customer_support_cases table. It stores owner-private support cases, priority/status, internal notes and response drafts; no customer messages are sent and no refunds/payments/account changes are executed.
- public/customers.html and public/customers.js provide case creation, queue listing, status updates, response-draft editing and internal notes. src/index.ts exposes /api/v1/customers/cases through the owner-scoped business resource handler. tests/customer-support.test.mjs covers owner scope and the no-delivery boundary.
- I initially created a separate customer_feedback migration with the same 0041 version prefix while another task was creating customer_support_cases. To avoid duplicate Supabase migration versions, I deleted my redundant customer_feedback migration (deletion commit 8636d17690343e42d4054e75b4dff36de2f158da) and removed its unused API validation branch. Corrected customer support email validation in commit c9a7e2117b56f60de57ad766ac98a83a3f2ffc26.
- Migration 0041_customer_support_cases.sql remains the single 0041 migration. It is not applied; no deployment or customer contact occurred. CI for the latest integration is pending.
- Synchronized the master blueprint with Customer Success support-case tracking and its no-send/no-payment boundary (commit c6e9bafeff46e498ab23ee8128a2c30c8097108f).

- Follow-up compile check found one stale defaulting line for the discarded customer_feedback table. Removed it from src/index.ts in commit 1cc0bf8270b5623ea38fddb9c6882a4922b8d215. Customer Success now uses only customer_support_cases; re-check CI on the corrected head.

## 2026-11-23 — Creative Studio brief and output tracking

- Added migration 0042_creative_briefs.sql (commit b2870ad2d3b3b8616fcd2d7d848d90a2b849fa6f) for owner-private image/video/audio/brand/presentation briefs, prompts, HTTPS references, status, output URL and notes.
- Added /api/v1/creative/briefs through the owner-scoped business resource handler in src/index.ts (commits f550fb3416a5b32fa32fdad1634dbf508449c878 and c4820e08336906cc59be4c1858ef9c2cbc079273). Validation restricts asset type, status, text lengths and HTTPS reference/output URLs.
- Replaced the Creative Studio placeholder with a brief editor and production board in public/creative.html (the page was updated by the parallel branch workflow) and public/creative.js (commit ce693770543ad49543792f3e171aece6efd02149). Owners can save briefs and prompts, manage production status, add output links and notes. The UI explicitly says it does not generate or publish media.
- Added tests/creative-studio.test.mjs (commit 4bf0df5308e2d8bfdcb0176e30eb134061a2e953). CI pending. Migration 0042 remains unapplied; no paid media generation or external publishing is connected.
- Synchronized the master blueprint with Creative Studio brief storage and its no-generation/no-publishing boundary (commit 75dca425842211661438f3889be732c229bac1af).

## 2026-11-23 — Learning Planner and Commerce Planning

- Replaced Learning & Accountability placeholder with a usable Learning Planner using existing owner-scoped Projects and Tasks APIs. Owners can create Learning: projects, generate an eight-step study path, add custom milestones and track task status. UI: public/learning.html and public/learning.js. Tests: tests/learning.test.mjs; CI run 45109516981 passed. Automatic reminders, course enrollment and adaptive learning integrations are not connected.
- Replaced Commerce & Fulfilment placeholder with a financial planning view over saved products and offers (public/commerce.html and public/commerce.js). It shows saved price/cost assumptions and indicative net-before-tax estimates only. It explicitly preserves the permanent financial hard deny: no payments, refunds, transfers, purchases, subscriptions, investments or other financial execution. Commerce UI test commit 6c79796cd93fe21b0b43db66c8b85cc1df45c2b9 is still running CI.
- Customer Success code and UI are in place, with migration 0041 and API/UI/tests. The earlier failures were due to an invalid email-validation escape and a stale customer_feedback branch/default. The stale branch was removed in commit 1cc0bf8270b5623ea38fddb9c6882a4922b8d215; Customer Success uses only customer_support_cases. Re-check the latest CI head before reporting it green.
- Creative Studio migration 0042, owner API, brief UI, production status, HTTPS output URL and notes are implemented. Tests 4bf0df5308e2d8bfdcb0176e30eb134061a2e953 and a7a181162af89dc5e1d12f3e61efabd2383bea44 passed their runs. It does not generate media or publish assets.
- No migrations 0040–0042 have been applied. No Worker deployment, external publishing, customer messages or financial actions occurred.

## 2026-11-23 — Workspace module verification update

- Commerce Planning dashboard test passed CI run 45109704229. It reads existing product and offer assumptions only and keeps all money movement/financial commitments hard-denied.
- Creative Studio output tracking test passed CI run 45109682373; the UI now records HTTPS output URLs and production notes alongside owner-private briefs.
- Customer Success stale feedback-schema default was removed in commit 1cc0bf8270b5623ea38fddb9c6882a4922b8d215; CI run 45109491884 passed. Customer Success uses only migration 0041_customer_support_cases.sql and the customer_support_cases API resource.
- Learning Planner UI/test passed CI run 45109516981. Marketing draft UI/test passed CI run 45109173405. Research evidence UI test passed CI run 45108993026. Analytics dashboard test passed CI run 45109041932. Launch Planner test passed CI run 45109122940.
- The latest memory/blueprint synchronization commits are 33defa86f4593d371c85c41e1651e9b53d3c9692 and 7e6ad8ef9ddc4dfcf8f4edc1faf06cde74e22c03; their CI runs are in progress at this checkpoint.
- No migrations 0040–0042 were applied and no Worker deployment occurred. No external send/publish or money movement occurred.

## 2026-11-23 — Autonomy approval-consumption hardening

- Hardened migration 0039 so the atomic service-role approval consumption RPC also refuses to consume any approval if the owner's global pause row is missing/paused, if external_execute policy is missing/disabled/not approval-required, or if the tool name matches the permanent financial deny patterns. Tool/target lengths are bounded.
- The initializer now returns the actual persisted pause state on repeated calls rather than always claiming paused=true. It still never unpauses or enables external execution.
- Added regression assertions in tests/autonomy-governance-sql.test.mjs (commit 81ac42f3e95507753bc5a73be314b73cf1a45427); SQL hardening commit 85a5abd764ee763cfb822ebeae22af25ebe57ea3. CI pending.
- Runtime continues to block external tools entirely until a sender-specific path consumes an exact approval and performs immediate pre-side-effect policy, recipient, suppression, provider and pause rechecks.
- Updated the master blueprint with the approval-consumption pause/policy/financial hard-deny checks (commit 2e4f216e036570071a3faee119dc58324f977be8).

## 2026-11-23 — Assistant Marketing Studio tools

- Added assistant tools marketing_list_assets and marketing_create_asset in src/assistant/runtime.ts (commit eaf07b4cebf555b4268e972daf42417da45199e3). The assistant can read owner-private marketing drafts and save new draft copy with bounded type/field validation. The create result explicitly returns published=false and sent=false.
- Registered the tools as observe/draft in src/assistant/autonomy.ts (commit 256e4be7401f8d415635af7d0b5929a4f88c4d49) and marked Marketing Studio tools available in src/assistant/registry.ts (commit 54d6c92a88c4a6aeb9c598abc379a6901d9e4e04). Added autonomy/runtime regression coverage in tests/autonomy-policy.test.mjs (commit 041caf4ce6e56ba47a1b12a55f826d14f6163091).
- This adds internal draft creation only; no publishing, email sending, ad buying or external side effects are exposed. Migration 0040 remains unapplied. CI pending.
- Updated the master blueprint with the new Assistant Marketing draft tools and no-publishing boundary (commit 76e696ca916ae3aba364ff35d861e7cb763fbe2a).

## 2026-11-23 — Assistant Customer Success tools

- Added assistant tools customers_list_cases, customers_create_case and customers_update_case in src/assistant/runtime.ts (commit 3cfc1bda137057bec8c7626865b1470be0d55ba8). They read owner-private support cases, create internal cases and update status/response drafts/notes. Results explicitly state customer_contacted=false and response_sent=false.
- Registered the tools as observe/draft/internal_execute in src/assistant/autonomy.ts (commit 7adbc996b1736cdd30ae11e2b6c6fd6fbf02df9b) and marked Customer Success tools available in src/assistant/registry.ts (commit b5333bcfde980a0f6891f0f67365dba8e572f004). Added tests in tests/autonomy-policy.test.mjs (commit df913cb1e664396c67006f754aa9e8d89065bc6b).
- This enables internal support workflow only. No outbound customer messages, refunds, account changes or payments are possible. Migration 0041 remains unapplied; CI pending.
- Updated the master blueprint with Assistant Customer Success case tools and the no-contact/no-payment boundary (commit 3408d0dbddaad6a3723bb0dc83b15817cd9a32a0).

## 2026-11-23 — Assistant Creative Studio tools

- Added creative_list_briefs, creative_create_brief and creative_update_brief to src/assistant/runtime.ts (commit e946e6fafc3453f186dab5c61f82baafa145c76e). GiGo can read owner-private briefs, save a new brief/prompt with up to 20 HTTPS references, and update production status/output URL/notes.
- Registered observe/draft/internal_execute scope classifications in src/assistant/autonomy.ts (commit abd555b53a99f2af64aa093164d1ec35c59369cc) and marked the tools available in src/assistant/registry.ts (commit 7e3e34ea853923fe9515ea386b42f2dc5cd39dc0). Added tests in tests/autonomy-policy.test.mjs (commit 66658a05da127fdb1c30f4d71eb3ddf01ccf479a).
- Tools explicitly report media_generated=false and published=false. This is brief/prompt/output tracking only, not an image/video generation integration. Migration 0042 remains unapplied; CI pending.
- Updated the master blueprint with Assistant Creative Studio brief tools and the no-generation/no-publishing boundary (commit 6b4eec3f6a5822646bb012af6858dbbdecc5ab1a).

## 2026-11-23 — Research URL hardening and Customer Success assistant tools

- Research source creation and edits now require valid HTTPS URLs without embedded credentials in src/index.ts (commit 59ca3d378f058d7f930573b84eb340e7775443fb). public/research.js also validates stored source links before rendering; unsafe legacy URLs fall back to a non-navigating placeholder (commit 7127a795470f624675523f0a099434f9e4051eb9). The source-security test was corrected to inspect the HTML form rather than JS in commit d1fd983ca437dc252d20f2b33cdcd1632d5eef33; latest security test run is pending.
- Migration 0039 had become malformed during a previous patch (an unterminated regex and duplicated SQL tail). Replaced it with a single valid gigo_consume_autonomy_approval definition, complete parameter validation, global-pause and external-policy checks, exact target/hash/quota matching, and permanent financial-action rejection (commit 8832d2e0d8829c913e14e3dc716f0787e2955a7e). Expanded financial deny patterns (commit 5c5f23c7a89898a1d086581ccc120303c47fd30c). CI for the repaired SQL passed run 45109951260; a later function-count test needed regex escaping correction (commit 4e61eb75e863fc2b42657f1e12bb63aee1296473), and its CI is pending.
- Added GiGo Assistant internal Customer Success tools to list, create and update support cases/response drafts. They use the authenticated owner database context, restrict update fields/statuses, and explicitly return customer_contacted=false / response_sent=false. Runtime tool handlers, registry and autonomy mapping are in src/assistant/runtime.ts, src/assistant/registry.ts and src/assistant/autonomy.ts. Removed duplicate handler/definition/autonomy entries created during parallel edits. Regression test tests/assistant-customer-support.test.mjs was added in commit 286b61becb1b802b67153f66bca557516848fee0; CI is pending.
- No support response is sent, no refund/payment/account change is made. Migration 0041 remains unapplied. Runtime external execution remains blocked.

## 2026-11-23 — Assistant module integration and CI reconciliation

- The assistant now has registered Marketing draft tools and Customer Success case tools. Creative Studio tools were added in src/assistant/runtime.ts, autonomy.ts and registry.ts; they list, save and update owner-private creative briefs without generating or publishing media.
- Concurrent branch work briefly duplicated Customer Success tool names/classifications, causing TypeScript duplicate-property failures. The current source has unique tool definitions and one autonomy classification per tool. The registry now exposes customers.list_cases, customers.create_case and customers.update_case. The test assertion was aligned to those split IDs in commit f9ea22d49c17d04edb82d3590fac9a5541f7d675.
- Creative Studio and Customer Success assistant tool test runs before duplicate cleanup failed due those transient duplicate classifications/definitions. The corrected current head's CI is still in progress; do not report green until verified.
- Research source URLs are now restricted to valid HTTPS links without embedded credentials; safe rendering of stored source links and tests were added by concurrent work. The earlier URL test expected the wrong page source and was corrected in a later commit; check the latest run.
## 2026-11-23 — Assistant Learning and Analytics capabilities

- Added Assistant tools to list/create Learning: projects, list/add/update study milestones, and read an Analytics snapshot from owner-scoped projects, tasks, research, partner, lead, offer, outreach, marketing, creative and support records. Tool definitions, runtime handlers, registry entries and autonomy classifications are in src/assistant/runtime.ts, src/assistant/registry.ts and src/assistant/autonomy.ts.
- Learning tools use observe/draft/internal_execute scopes only. They create internal project/task records; no course enrollment, paid subscriptions or reminders are executed. Analytics is read-only and explicitly does not infer revenue/profit without transaction data.
- Added tests/assistant-learning-analytics.test.mjs (commit ad7989c5985c96972a3ae86850e5f275399b977c); full CI run 45110368203 passed. Subsequent refinement discloses that each table count is capped at 1,000 and may be truncated (runtime commit 39661aa4590fc2d7b5d510733f4d65faee86370b; test commit 6edc0117d04d55b4f856cb31f262340cd11cea30, CI pending).
- Research HTTPS source URL security test passed run 45109904453. Autonomy SQL repair/function-count test passed run 45109988281. Customer Success Assistant split-registry test passed run 45110281627. The complete suite passed on commit ad7989c; newer count-limit test is pending.
- No external actions enabled. Migration 0039 remains code-only; no database migration was applied and no deployment occurred.

## 2026-11-23 — Assistant Outreach preparation tools

- Added outreach_list_campaigns, outreach_create_campaign, outreach_add_recipient, outreach_add_template and outreach_prepare_campaign in src/assistant/runtime.ts (commits 325ba7ea559275e3c7d5007f0d759f4412acc7e6 and 0e2ae0a03928f251c5d883e7f39edc00e47d045d). The assistant can create draft campaigns, add unreviewed recipients, save unapproved templates and prepare database-rendered message drafts for an already owner-approved active campaign.
- Partnership campaign creation calls the owner-authenticated gigo_set_outreach_campaign_kind RPC; if migration 0038 is not applied, the tool reports campaign_kind_set=false rather than pretending the deal type was saved.
- Preparation is capped at 25 eligible recipients per call and requires campaign active/approved plus recipient contact_authorization_status=approved and marketing_contact_registered=true. It uses the service-only sequence-rendering RPC. Every result explicitly says provider_send_performed=false.
- Registered tool scopes in src/assistant/autonomy.ts (commit 3c08668c50d140bfa4e4d4ec288303a451c2064f), updated src/assistant/registry.ts (commit f81129136767274185b4dd2d731b719bac8e7a13), and added tests/autonomy-policy.test.mjs coverage (commit 5322e1eb76a71605a6e8ed78a734ac8674551b0a).
- No tool exists for approving a campaign, marking contact eligibility, sending messages, accepting deals or signing agreements. Owner must perform campaign and contact approvals in Outreach Studio. No provider sender/webhook is connected; nothing was sent. CI pending.
- Updated the master blueprint with Assistant Outreach draft/preparation tools and mandatory owner approval/no-send boundaries (commit b3708495183f6b0c2e1543fe3e645092c7337412).

- Tightened Assistant outreach template creation to subject <=80 and body <=340 characters before trusted signature/partnership additions, with a regression assertion (runtime commit 7c4c05189f44823c4be39c4fab85f7c082300e6b; test commit 5390b632849070e1f9a7817b4b616eced0768238). This aligns the assistant tool with the owner's concise-message requirement and DB final <=500-character guard.

- Synchronized the master blueprint with Assistant outreach subject/body length limits (commit df16a2804e1e54d856b9a13a5fe4aa4e05fd0449).

## 2026-11-23 — Assistant tool integration CI verified

- CI run 45110626222 on commit 3b890a2 passed all workflow steps: TypeScript typecheck, browser JavaScript syntax check and collection-engine tests. This run includes the current Assistant Marketing, Customer Success, Creative Studio, Learning/Analytics and Outreach preparation tool integrations up to that commit.
- The Outreach Assistant registry test was corrected to use the actual singular ID outreach.prepare_campaign. The current Assistant tool definitions and autonomy classifications have no duplicate names; the app-wide browser syntax check passes.
- Subsequent commits df16a28 and c760223 update the blueprint and memory only; the verified code commit remains 3b890a2. Re-run CI after any further source changes.
- Major remaining production gates: apply outstanding migrations in a verified order; deploy the Cloudflare Worker; configure and test provider sender/webhook only after owner authorization and provider policy checks; finish authorized platform-specific collection adapters; expand full-text/PDF/HTML evidence ingestion and claim verification; verify scheduler and resumability in the deployed environment; validate all owner workflows end-to-end; add onboarding and final operational runbooks.
- Do not call the project fully live or production-ready. No outstanding migrations have been applied in this task, no Worker deployment occurred, no external messages were sent, and no money movement is enabled. Financial actions remain permanently hard-denied.
## Browser runtime and CI hardening — 2026-11-23

- Found and fixed a duplicate top-level `const authTabs` declaration in `public/app.js` that prevented the browser application script from parsing. Fix commit: `7c19473924f1906e54f8909b4d37d24f41019465`.
- Expanded `.github/workflows/typecheck.yml` to syntax-check every `public/*.js` file with Node after TypeScript typecheck and the existing Node test suite. Workflow commit: `1f648d2d194f0f09767adef39dbbbddadcda2022`.
- Verified workflow run `45110662642` completed successfully on commit `1f648d2d194f0f09767adef39dbbbddadcda2022`; typecheck, full tests and all browser JavaScript syntax checks passed.
- An earlier outreach assistant test failure was caused by a stale plural registry ID in the assertion; the current test now matches the actual singular `outreach.prepare_campaign` registry ID (commit `3b890a25c0c12d281d6a67fe289cbca05a8715b2`; CI run `45110626222` succeeded).
- This verifies source-level checks only. No migration has been applied, no Worker deployment occurred, and no outbound message was sent.

- Synchronized the master blueprint with the verified Assistant integration milestone and outstanding production gates (commit 0c4b17c82eaebc20924400f63e4a32fecb757202).


## 2026-11-23 — Assistant Outreach Studio integration and CI cleanup

- The Assistant now has registered, autonomy-classified tools to list outreach campaigns, create draft campaigns (including partnership campaign kind), add recipients, save unapproved templates and prepare message drafts only for owner-approved active campaigns. Runtime handlers require eligible, owner-reviewed contacts and provider marketing registration before database queue preparation; they explicitly report that no provider send was performed. There is no outreach-send tool.
- Updated registry entries from planned to available for these preparation-only capabilities in src/assistant/registry.ts (commit 06c4eb43ebd3a2247d7e82d7b3aeda7c4aa2b96f); added regression coverage in tests/assistant-outreach.test.mjs (commit f184bf84857c191a0e93aeb24467df0bc3c2ded0). Other branch commits updated template length limits and blueprint documentation.
- Reconciled a stale test expecting old plural registry ID outreach.prepare_campaigns; current registered ID is outreach.prepare_campaign. Test updated in tests/autonomy-policy.test.mjs (commit 3b890a25c0c12d281d6a67fe289cbca05a8715b2), and CI run 45110626222 passed.
- Previous outreach integration CI runs failed on that stale test assertion; do not treat those as current code failures. Latest browser JavaScript syntax workflow run 45110662642 was still in progress at last check. Recheck newest full CI before declaring green.
- Outreach Studio UI exposes campaign creation, campaign type (general/partnership), recipient eligibility review, template drafting and owner campaign approval. It clearly states no message delivery is connected. No external message has been sent.
- Universal Collection Engine has actor validation, provider planning, a bounded/cancellable runner, durable worker/store interfaces and SQL worker RPCs, but no adapter is registered in src/collection/adapters.ts. The collection worker intentionally skips rather than crawling. Do not claim cross-platform collection is live; only approved official APIs or a verified public-web adapter with DNS/IP and redirect protections may be enabled.
- Signature STANLEE and durable autonomy controls remain not live until required migrations are applied and owner endpoints successfully exercised. Migrations 0038–0042 remain code-only; do not apply or deploy without explicit instruction.

## 2026-11-23 — Outreach assistant and browser syntax verification

- Assistant outreach tools create/list campaign drafts, add unreviewed recipients, save unapproved templates and prepare DB-rendered message drafts only for owner-approved active campaigns and approved/registered recipients. No tool approves campaigns, overrides contact eligibility or sends messages. Partnership kind setting uses the owner-authenticated RPC; migration 0038 must be applied for persistence.
- Assistant template creation enforces subject <=80 and body <=340 before DB signature/partnership additions. Database remains the final guard at <=500 characters including signature.
- CI now syntax-checks every browser JavaScript module. Latest run 45110662642 on commit 1f648d2d194f0f09767adef39dbbbddadcda2022 passed, including the full test suite and browser JS syntax checks. Earlier outreach tests failed only due plural/singular registry ID assertion and were corrected in commit 3b890a25c0c12d281d6a67fe289cbca05a8715b2.
- Outreach still has no provider sender adapter or verified webhook. Assistant preparation never transmits messages. Owner remains responsible for explicit campaign approval and contact eligibility review.
- No migrations applied and no Worker deployment occurred. STANLEE signature is not live until migration 0038 is applied and the authenticated signature settings API is called.

## 2026-11-23 — Expanded Analytics dashboard

- Expanded `public/analytics.js` to include Marketing assets, Creative Studio briefs and Customer Success cases alongside projects, tasks, research, partners, leads, offers and outreach campaigns (commit `c594a923315ffd78a38dee53918e2dfc3602fdfb`).
- Corrected the Analytics page intro and disclaimer in `public/analytics.html`: it reports saved workspace activity only, not unsupported revenue, profit, conversion, cost or ROI metrics; financial execution remains unavailable (commit `1259bbd38ccba3837dab37c199d7f9f38f406293`).
- Added `tests/analytics-dashboard.test.mjs` to verify all 10 source modules, the new cards and the no-fabricated-financial-reporting language (commit `666306523498c4674688074d7091b2f1a34841d3`).
- API route checks confirmed the three added endpoints exist in `src/index.ts`. CI for the Analytics expansion is queued/in progress at the time of this note; verify before calling it passed.
- No database migration was applied and no deployment occurred. Counts are based on records returned by each module and may be capped by API pagination.

## Project-wide implementation status review — 2026-11-23

- Re-audited the current Assistant registry. The only remaining registry entries explicitly marked planned are external outreach sending, external launch publishing, and commerce/payment integration. The commerce/payment entry must remain unavailable because the owner has reserved all monetary actions for themselves and GiGo's financial hard deny is permanent.
- Internal owner-facing workflows now exist for research briefs/evidence review, Product/Partner Studio, Leads/Offers, Marketing drafts, Outreach campaign preparation, Launch planning, Commerce planning (non-transactional estimates only), Creative briefs, Customer Support cases, Learning plans, Analytics snapshots, Operations, and Settings.
- Research Engine currently discovers/stores Crossref/OpenAlex and best-effort GDELT metadata/abstracts as unreviewed sources; owner evidence labels are available. Full PDF/HTML/CSV ingestion, line/page citations, vector search, claim-level verification and broad exports remain unimplemented and must not be represented as complete.
- Universal Collection Engine has a bounded public HTTPS metadata actor, DNS/IP pinning, redirect revalidation, robots checks, byte/time/page caps, resumable worker leases, database persistence RPCs, and a manual GitHub Actions batch workflow. It is not enabled by default; it needs the collection schema/provider record and GitHub Actions secrets, then a deliberate health check and manual batch dispatch. Do not enable authenticated scraping or bypass access controls.
- Latest source-level verification: CI run 45110662642 succeeded on 1f648d2d194f0f09767adef39dbbbddadcda2022, including TypeScript typecheck, all Node tests and syntax checks for all public JavaScript modules. Browser duplicate declaration fixed in public/app.js.
- No migration beyond the previously confirmed baseline has been applied. Migrations 0010–0042 remain code-only (0002/0003 status remains uncertain). No deployment, no external message sending, no social publishing and no money movement occurred.
- Before any production claim: reconcile migration history, apply migrations in order with owner-controlled Supabase access, save STANLEE through Settings after migration 0038, initialize autonomy with its default global pause, configure only free provider keys in Cloudflare Worker secrets, deploy the trusted branch deliberately, verify health and UI flows, and keep external sending/publishing blocked until a lawful provider integration and explicit owner approval are completed.

- Follow-up CI found one pre-existing Analytics UI test still asserted the previous disclaimer wording after the dashboard copy was corrected. Updated `tests/analytics-ui.test.mjs` to match the current accurate statement and expanded it to cover all 10 dashboard data routes (commit `24942ed2da6ccfbcc55aa571ef90883391acb9cf`; concurrent test synchronization commit `1bb5948483da6aed0c3e635eab1d1da695019b93`). The latest full workflow is run `45110832295` on commit `0d1722eba56f65e5d8ec878ca784bfc658fa9166`, still in progress at the time of this note; do not report it green until completion.

- CI follow-up verified: run `45110832295` completed successfully on commit `0d1722eba56f65e5d8ec878ca784bfc658fa9166`. TypeScript typecheck, browser JavaScript syntax checks and the full collection/Node test suite all passed. This includes the Analytics dashboard expansion and corrected Analytics regression tests. The earlier pending status above is superseded by this successful result.

- Analytics dashboard regression assertions were reconciled with the current UI wording (pagination caveat and no revenue/profit/conversion/cost/ROI claims). The stale assertion failure on an earlier intermediate commit was corrected; the follow-up full CI run 45110832295 passed.
- A newer run for the consolidated project-status memory update is still in progress; retain the last confirmed green code verification (run 45110662642) until the newer run completes.


## 2026-11-23 — Production handover documentation and setup guide refresh

- Replaced the obsolete initialization-only README with a current architecture/module overview, local setup, migration cautions, CI description and production-readiness gates (commit 1a1b4a5f0629118b83f408a4c6f5046c9dad14e3). Added required `OWNER_EMAIL` to its local configuration sample (commit 913b7c194b755159ac2d62ceb46b7e3f85539174).
- Updated `.env.example` with `SUPABASE_SECRET_KEY`, owner-only `OWNER_EMAIL`, exact allowed-origin guidance and optional provider-secret names (commit b48e74dbe4ee4bf7ef231f1fd01302a5b277288e).
- Added `docs/PRODUCTION_READINESS.md` covering migration reconciliation (0001–0042), owner isolation, Worker configuration, autonomy initialization, STANLEE signature, workflow smoke tests, collection health/batch dispatch, outreach constraints, deployment and rollback (commit a0cbb5778883829aa8c69ef2e7fbb385a7cc90f2).
- Rewrote `docs/ACCOUNT_SETUP.md` and `docs/LOCAL_DEVELOPMENT.md` because they still described the repository as an initial shell and contradicted current implementation (commits 451b3884bafa63d2877b396909fedddf8d517e30 and 791892c7992353d2f1646ad220ed7e2bde6e3e79).
- CI run 45110911522 passed on commit 30d9042c80871bb60a7a8c81fead7fe6bbcd5113, including corrected Analytics tests. Docs/setup changes trigger their own CI; latest observed runs 45111023333 and 45111027530 were still in progress at last check. The latest README owner-email commit's workflow run was not yet visible.
- Clarification to the earlier collection note: `src/collection/adapters.ts` is an explicit runtime registry, but the reviewed `gigo_safe_http_batch` adapter is registered by `scripts/collection-batch-worker.mjs` for the manual GitHub Actions runner. The script implements pinned public IPv4 DNS, private/reserved IPv4 rejection, redirect revalidation, robots checks and byte/time/page/redirect bounds. The provider remains disabled until the correct owner provider row, collection migrations and GitHub Actions secrets are present and the manual health check passes. It is a public HTTPS metadata collector, not a general social scraper.
- Migrations beyond the confirmed baseline remain unapplied/unverified; no latest Worker deployment, provider health promotion, live outbound delivery, social publishing or money movement has been performed.


## CI follow-up — 2026-11-23

- Production handover runbook CI passed: run 45110982686 (commit a0cbb5778883829aa8c69ef2e7fbb385a7cc90f2).
- Owner environment template CI passed: run 45110978827 (commit b48e74dbe4ee4bf7ef231f1fd01302a5b277288e).
- Updated account setup CI passed: run 45111023333 (commit 451b3884bafa63d2877b396909fedddf8d517e30).
- Updated local development guide CI passed: run 45111027530 (commit 791892c7992353d2f1646ad220ed7e2bde6e3e79).
- README owner email configuration CI passed: run 45111042378 (commit 913b7c194b755159ac2d62ceb46b7e3f85539174).
- Memory/blueprint synchronization commits c87f8483e1361359ea5f5294d709696abef3b83f and ab36530f1e104b09c2c33c96f5ac9659eae8e323 were queued/in progress at last check. The last full source suite was green on run 45110911522; documentation-only commits above also passed their own CI.


## Research evidence traceability — 2026-11-23

- Added migration `0043_research_evidence_traceability.sql` (commit `a11e37ffd4b76da41367567844f0e24c78b32ae7`). It adds owner-scoped exact evidence passages with page/paragraph/section/timestamp/row/cell locators, optional SHA-256 source-content hash, extraction method and explicit review state.
- Added atomic research claims with default `unverified` status, plus claim-to-passage relationships marked supports/contradicts/context. Database triggers enforce that source passages, claims and linked evidence belong to the same owner and research run. RLS is enabled on all three tables.
- Added `tests/research-evidence-traceability.test.mjs` (commit `d32f034885b71500228327d9ebecdb93ad348325`) to assert locator/hash constraints, unverified defaults, owner/run matching and RLS.
- This is the database foundation only. No PDF/HTML/CSV upload, extraction worker, API/UI route, OCR, semantic index or automatic claim verification has been implemented by this task. A stored excerpt is not proof that a claim is true; review remains explicit.
- CI run `45113531641` was queued for migration commit `a11e37f` at the time of writing; the separate test commit also needs its own CI result checked. Migration 0043 is committed and unapplied.

- Documentation updated in commits `c8a098f42b42d7062d7c63e5fe627de3acd1e73b` (master blueprint) and `72c3f70010df06f0a5b17e52a014b4e68c16e349` (production runbook). No migration applied or deployment performed.

- First test run for the new traceability test (`45113533938`, commit `d32f034`) found one test-regex bug: the SHA-256 SQL assertion did not escape regex metacharacters. Typecheck and browser syntax checks passed; 136/137 tests passed. Corrected the assertion in commit `8a795d5ff53c8da6f44151595cfc38f712af1c30`. New CI must be checked before marking this milestone green.
- Blueprint and production runbook updates: `c8a098f42b42d7062d7c63e5fe627de3acd1e73b` and `72c3f70010df06f0a5b17e52a014b4e68c16e349`. Memory updated in this commit. No migration applied, no worker deployed, and no live integration enabled.


## 2026-11-23 — Research evidence traceability test correction

- The new migration 0043 itself passed CI on run 45113531641, but the initial traceability test assertion used an over-escaped regular expression and failed on the SQL SHA-256 constraint text. This was a test bug, not a migration or typecheck failure.
- Corrected `tests/research-evidence-traceability.test.mjs` so the regex matches the literal SQL pattern `^[0-9a-f]{64}$` (commit `e05beff54c75897631cc229e078adab0f82c9810`).
- Verified GitHub Actions run `45122170974` on that commit completed successfully. The workflow's typecheck job includes TypeScript checking, browser JavaScript syntax checks and the complete Node test suite; job conclusion: success.
- Current feature branch HEAD at this note: `e05beff54c75897631cc229e078adab0f82c9810`.
- Migration 0043 remains committed but unapplied. No extraction worker, file upload, claim CRUD API or claim-review UI was delivered by this correction. No deployment or live integration occurred.
- Next implementation priority: complete research evidence ingestion and claim workflows in small, tested increments, then reconcile the full production migration chain. Do not describe GiGo as production-finished while migrations, Worker deployment, owner setup and integration checks remain outstanding.


## 2026-11-23 — Bounded research text extraction foundation

- Added `src/research/extract.ts` with bounded plain-text, HTML and CSV extraction into exact reviewable passage drafts. HTML extraction removes script/style/noscript/svg/template content and markup; CSV parsing preserves quoted commas and row locators. Input is capped at 500,000 characters, passage size at 12,000 characters and output at 50 passages.
- Binary PDF extraction is explicitly rejected with a clear `PDF_TEXT_EXTRACTION_UNAVAILABLE` error; no fake PDF parsing or OCR claim is made. Unsupported MIME types and malformed CSV fail closed. Extracted passages are evidence candidates only and never auto-verify claims.
- Added `tests/research-extraction.test.mjs` for text, HTML, CSV, PDF/unsupported-type rejection, oversized input and malformed CSV.
- Commits: source `96ab264f21a5e84e5e7a1353a114cd719a781df6`; tests `bd6f7dabd53b6d437c58a7a52336dcf3e72100c6`.
- CI runs `45122270722` (source commit) and `45122273645` (test commit) were still in progress at this note. Do not mark this task verified until both are complete; fix any failures before proceeding.
- This is an extraction utility only: no file upload endpoint/storage, PDF parser/OCR, passage persistence API, claim CRUD/review API or claim UI has been completed. Migration 0043 remains unapplied. No Worker deploy or production change occurred.


### Research extraction CI result

- Source commit `96ab264f21a5e84e5e7a1353a114cd719a781df6`: Actions run `45122270722` passed.
- Test commit `bd6f7dabd53b6d437c58a7a52336dcf3e72100c6`: Actions run `45122273645` passed; 142 tests passed, 0 failed. TypeScript typecheck and browser JavaScript syntax checks also passed.
- The memory update commit `177586d54dae198bca73fac2f01ff611c1b4b54a` is a documentation-only follow-up; verify its own run before treating the branch's very latest commit as green.


## 2026-11-23 — Research claims and evidence API/UI milestone

### Implemented
- Extended `ResearchResource` in `src/index.ts` with owner-authenticated, RLS-backed resources for `research_evidence_passages`, `research_claims` and `research_claim_evidence`.
- Added routes: `GET/POST/PATCH /api/v1/research/evidence-passages`, `GET/POST/PATCH /api/v1/research/claims`, and `GET/POST/PATCH /api/v1/research/claim-evidence`. Writes set `user_id` from the verified session, not request input. Resource fields are allowlisted; linked IDs are UUID-validated; passage and claim lengths and all review/verification/relationship enums are bounded. The database migration 0043 triggers/RLS enforce same-owner and same-run relationships.
- Extended `public/research.html` and `public/research.js` with exact passage entry/review display, atomic claim creation, manual verification/confidence review, and claim-to-passage links. New claims are explicitly created as `unverified`; no automatic truth-verification is implied.
- Added `tests/research-evidence-api.test.mjs` and extended `tests/research-evidence-ui.test.mjs`.

### Commits and CI
- API resource definitions and validation: `567a89a89b989cd48978f0337f987d4f2d0defd5` and `7d1122b04cb5104d8b3118146c7e8d7d6bbefe1b`.
- API routes: `6624a3d3e4a30d1a8379b543a5c7980b0e9ac94c`.
- API tests: `d4566427dc71ca1e3605a4572152cf33beb633ca`. Its first CI run `45122430327` failed because the test commit landed before the route-registration commit; this was a commit-order race, not a failing final implementation. Subsequent full CI passed.
- UI: `475f3ea0873fc8e18c44cf20e6216c9050c0f040`, `fc722cc26db3fb27295a9fd3163117a9255e50ad`, `779c1e094ece8e1338a561abc05c4c7307857353`.
- Full CI run `45122507415` (API routes + UI implementation) passed. Final UI/test commit run `45122521775` passed with 146 tests, 0 failures; TypeScript typecheck and browser JavaScript syntax checks passed.

### Limits and next tasks
- Migration 0043 is still committed but unapplied; endpoints will return storage errors until schema is applied. No production database or Worker was changed.
- Research upload/storage is not implemented. Current extractor accepts already-decoded text only; PDF binary parsing/OCR is deliberately unsupported. Next: a safe, owner-scoped file ingestion/storage design (strict MIME/size limits, malware/untrusted document handling, signed private storage URLs, cleanup/retention) and then PDF text extraction worker if a free compatible runtime is available.
- Add server-side extraction-to-passage persistence orchestration and richer claim/evidence report rendering/export. Claims remain owner-reviewed; no AI model should be able to mark them verified without an explicit review workflow.
- Current feature branch HEAD at this note is `779c1e094ece8e1338a561abc05c4c7307857353`; this memory update itself will create a newer commit and must have its CI checked.
- No migration applied, no Cloudflare Worker deployed, no email provider configured, no messages sent, no social posts published and no money movement performed.


## 2026-11-23 — Research reports and private document storage

### Evidence-backed report export
- Added authenticated `GET /api/v1/research/report?research_run_id=<uuid>` in `src/index.ts`. It verifies the session, uses the user's JWT/RLS for all six data sets, requires the owner-scoped research run, and returns run metadata, sources, opportunities, exact passages, claims, claim/evidence relationships and an explicit verification disclaimer.
- Added Markdown report export in `public/research.html` and `public/research.js`, including claim review labels, evidence relationships, source URLs, exact passages and opportunity notes.
- Added `tests/research-report.test.mjs`. Endpoint and UI implementation CI runs `45123429754`, `45123457260`, `45123462551` and `45123477953` passed. The report test suite passed on run `45123477953` (full workflow green).

### Private research document storage
- Added migration `0044_private_research_documents.sql` (commit `5f8631c18b3f1c0544ff9073c200f7ec7bbd2090`) for private owner/run-scoped document metadata, SHA-256, size/type checks, RLS and ownership trigger.
- Added Cloudflare R2 binding `RESEARCH_FILES` for bucket `gigo-research-private` in `wrangler.toml` (commit `43c46b3aab45e327275d247e83f2d8e1a289a6dd`). The bucket must be created manually in Cloudflare and must remain private.
- Added authenticated `GET/POST /api/v1/research/documents` for listing/upload and `GET /api/v1/research/documents?id=<uuid>` for private authenticated download. Upload verifies owner and research-run access, limits files to 5 MiB, permits only matching TXT/HTML/CSV/PDF extension+MIME pairs, checks PDF signature, hashes bytes with SHA-256, stores in owner/run/document-scoped R2 key, and compensates by attempting R2 deletion if metadata insert fails. It never returns the object key or a public URL.
- Added private upload/list UI and multipart support in `public/shared.js`; JSON content type is no longer incorrectly applied to FormData. Added `tests/research-documents.test.mjs`.
- CI runs `45123561257` (migration), `45123598461` (storage API), `45123613269` (R2 binding), `45123617731` (upload UI), `45123647925` (multipart helper), `45123665783` (document UI wiring), `45123679606` (document tests), `45123703474` (production guide), and `45123707309` (.env guide) passed. Run `45123765106` is still in progress after adding MIME/extension and PDF signature validation; its outcome must be checked. Test assertion was extended in commit `4451b597d96425b646d64eef57bcebf671689c16`; its CI run is not yet verified.
- Updated README research capability statement (commit `992ad5af843b9e4497728daa621ec62dec74ac92`, CI passed) and production migration inventory through 0044 (commit `8ab286239645728c968555eb197b4311717a28e7`, CI pending).

### Important remaining limitations
- Migration 0044 and all migrations after the previously confirmed applied baseline remain committed but unapplied/unverified. No Supabase schema was modified.
- R2 bucket `gigo-research-private` has not been created or bound in the live Cloudflare account. No live uploads/downloads have been run. PDF is stored and signature-checked, but no PDF text extraction/OCR is implemented. TXT/HTML/CSV uploads are stored; the separate extraction helper still accepts decoded text only and is not yet wired to upload processing or passage persistence.
- Research report export is a Markdown artifact; no PDF renderer or public share link is provided.
- No live Worker deploy, migration application, email provider activation, social publishing, external messaging or financial actions occurred.
- Latest code changes before this note: MIME/extension and PDF signature guard commit `e3006787024a5709650c39de90f413b7474580b3`; test coverage commit `4451b597d96425b646d64eef57bcebf671689c16`. Check CI for both and for this memory/documentation update.


### Final CI verification for the 2026-11-23 research/storage batch

- Upload MIME/extension and PDF magic-byte validation commit `e3006787024a5709650c39de90f413b7474580b3`: workflow run `45123765106` passed.
- Research document tests commit `4451b597d96425b646d64eef57bcebf671689c16`: workflow run `45123774311` passed.
- Production migration inventory update commit `8ab286239645728c968555eb197b4311717a28e7`: workflow run `45123796075` passed.
- README commit `992ad5af843b9e4497728daa621ec62dec74ac92`, environment guide commit `342bae2dd0ccbb39d33f96332b4ecc5b60f6b4b4`, production guide commit `d2d90b80f6564affc242e3d7cebc3382c8bae798`, upload UI tests commit `d9ef03b03abbd208df0c759493a308488153e8c4`, and preceding API/UI changes also passed their individual workflows.
- Latest confirmed feature code and docs are green through commit `8ab286239645728c968555eb197b4311717a28e7`. This memory update is the next commit and must also be checked.
- Current source tree includes migrations through 0044. None of 0010–0044 has been confirmed applied to the live Supabase project; no R2 bucket has been created in the Cloudflare account, and no Worker deployment has been performed.


### Integration handoff — draft pull request opened

- Opened draft PR #1: `Complete GiGo research evidence and private document workflows`, from `feat/universal-collection-engine` into `main`: https://github.com/StanLeeSTT/GiGo/pull/1.
- PR head `04c6a4b97fe5d64a0060de8f48bf0ad263936f03`; base at creation `1301083a3aad27868305ae938f93b646cc611757`. GitHub later reported mergeable=true, but PR is deliberately draft and not merged. It contains 534 commits / 122 changed files, so review the accumulated branch carefully before merge.
- Latest feature-branch CI run `45123863116` on PR head completed successfully. No deployment or database migration was run. The PR's main-branch pull_request workflow checks should be reviewed before any merge.
- User request "finish everything" has been fulfilled for additional repository implementation work, but production activation remains blocked on live Supabase migration reconciliation/application, private R2 bucket creation, Cloudflare Worker binding/secrets, deployment and authenticated end-to-end smoke tests. These cannot be truthfully marked complete from GitHub-only access.

- Final handover-memory commit `f71748a3bd14f646becb5757665faf1c7ec8e57f` passed feature-branch CI run `45123974008` (typecheck, browser JavaScript syntax, full Node test suite). PR workflow run `45123943301` passed and run `45123943305` passed. Draft PR #1 remains open, mergeable and unmerged.


## 2026-11-23 — Private research document extraction pipeline

### Implemented
- Added `src/research/ingest.ts` to turn already-authorized UTF-8 TXT/HTML/CSV document text into a provenance-bearing research source plus exact passage records. It preserves the original document SHA-256, document ID, extraction method, passage count and truncation status. Passages and source are explicitly unreviewed; claims are never automatically verified.
- Added authenticated `POST /api/v1/research/documents/extract` in `src/index.ts`. It verifies the owner session, loads document metadata through the user's JWT/RLS, reads only the private R2 object, rechecks byte size and SHA-256 against stored metadata, strictly decodes UTF-8, and rejects unsupported formats. It creates/upserts a `gigo://research-document/<id>` source, upserts passages by document/locator, and updates ingestion status. It does not use a service-role key.
- Added `research_document_id` to evidence passage API fields/columns and Markdown report exports.
- Added migration `0045_research_document_passage_provenance.sql`: document foreign key, owner/run/source URL integrity trigger, RLS policy extension, unique document/locator index for idempotent retries, and a column-level update grant limited to `ingestion_status`.
- Stable paragraph chunk locators now distinguish chunks of long paragraphs. CSV rows already have stable row locators.
- Added a one-click **Extract evidence** control to private document cards in `public/research.js`. Unsupported PDF extraction remains disabled in the UI. No unauthenticated direct-download link is exposed.
- Updated `README.md` and `docs/PRODUCTION_READINESS.md` for migration 0045 and supported extraction behavior.

### Files
- `src/research/ingest.ts`
- `src/research/extract.ts`
- `src/index.ts`
- `public/research.js`
- `public/research.html`
- `supabase/migrations/0045_research_document_passage_provenance.sql`
- `tests/research-document-ingestion.test.mjs`
- `tests/research-document-provenance.test.mjs`
- `tests/research-documents.test.mjs`
- `docs/PRODUCTION_READINESS.md`
- `README.md`

### Commits
- `e9f748951c2851791f7bd4f4d5fb109e1df8f122` — ingestion planner.
- `dfd5e5b1f187f5f3b9dea7956f3a2f93802fc26a` — planner tests.
- `d967df9ee7ae96d3d9ade1dc68af41d24e1d5abd` — attach document IDs to passages.
- `f893b64aaf5012d6e50ba85ec576bf966f0336a7` — initial migration 0045.
- `9268f0b70885979b1a96541aa9667923cff58a1f` — provenance tests.
- `22b5656bfa8feb11c9492c62a917fcd5998fb830` — authenticated extraction API.
- `fa04222634bc49d39e4fa9c3f84689413bae33e4` — stable passage locators.
- `762a078a69b43dcfa087e9f9ed2c7f925d4c23bf` — idempotent locator index.
- `bab1336f941c3851146d3ba84f4b3749b0858eb5` — extraction API tests.
- `3fe56569d247830d8a2a2d18ffc3f99b18a76b11` — extraction UI.
- `a28b3e563dd3989c2d7e3d13523623cc3bc69fa7` — repair SQL line breaks.
- `ae2ffbad48b92bf8f369820fb300c3b3e364ad67` — report provenance.
- `63b5b8c38bc3949067f9cf92cc0995ba7615b0a7` — keep downloads authenticated.
- `18c59ba3b87f133ce903ccea9e3ff9c8cc2dde25` — UI/API test coverage.
- `0b1df525bf33b1baaa995ee8122961f3a731aa08` — unique locator test.
- `a299f09e316e0c44bd969e98525037b88f6be4e3` — production guide.
- `030f47c548f6dcc580eb0dca6a1b30d8f9f4af77` — README.
- `349e8599e04ee61170cc9b9d8d07ef9198367073` — explicit .ts import for Node native tests.
- `108d590b83b38dbb48f96f6bd26873c5ed3f23e0` — narrow document status update grant.
- `96d7702df7bae0a5a0dc3d1a4de8b9f0a635d9a3` — privilege regression test.

### Verification and limitations
- Added unit and source-level API/SQL/UI tests for extraction planning, TXT/HTML/CSV parsing, invalid hash/IDs, oversized text, R2 integrity verification, owner session, source/passage persistence, idempotent upsert and limited database privileges.
- GitHub push workflow results for this newest batch have not yet been surfaced through the available commit-workflow lookup; do not claim CI green until a matching run/check is visible. Earlier branch baseline run `45124049614` (typecheck) and `45124049626` (GiGo checks) passed on commit `e0d7f73367adc3b055f4565b6c7ad70f1a8e7e73`, before this extraction work.
- TXT/HTML/CSV extraction is bounded to 500,000 decoded characters and 50 passages. PDF files remain stored and signature-checked but binary PDF extraction/OCR is not implemented.
- Migration 0045 and earlier unverified migrations remain committed but unapplied. R2 bucket/binding, Worker deployment and live authenticated integration are not verified.
- No outbound messaging, social publishing, payment or financial action was enabled or performed.

### Next
1. Verify CI on the current branch head and repair any type/test failures.
2. Review migration 0045 against 0043/0044 ordering and test the RLS/trigger behavior in a disposable database before live application.
3. Add PDF text extraction only if a free, bounded, trustworthy Worker-compatible library/runtime can be validated; do not silently use paid services.
4. Continue durable autonomy runtime wiring and owner audit/pause enforcement; keep financial hard deny and all outreach controls intact.


### CI follow-up and idempotency correction — 2026-11-23

- A first full test run on commit `7fcef40f9e597e770bd5a1066cd8937c8bfcc96d` exposed one stale assertion in `tests/research-evidence-api.test.mjs`: the expected passage field list did not include the newly added `research_document_id`. TypeScript typecheck and browser syntax passed on that run; 158/159 tests passed.
- Corrected the assertion in commit `e1be7472ebd89c6a3de00250120f21d1f4274bc2`.
- During SQL review, removed the partial predicate from the unique document-locator index so PostgreSQL can infer the exact `ON CONFLICT (research_document_id, locator_type, locator_value)` target used by PostgREST upserts. The document ID remains nullable, so standard PostgreSQL unique semantics still permit multiple non-document passages with NULL document IDs. Migration correction commit: `d8297faee551d06d8ed0a3c11bf912d77552dcf7`.
- Final CI on latest code commit `e1be7472ebd89c6a3de00250120f21d1f4274bc2`:
  - GitHub Actions run `45131513517` — GiGo checks PASS.
  - GitHub Actions run `45131513507` — TypeScript typecheck, browser JavaScript syntax and full collection/test workflow PASS.
- PR #1 remains draft, open, mergeable and unmerged. Latest observed head: `e1be7472ebd89c6a3de00250120f21d1f4274bc2`.
- No migrations were applied, no R2 bucket was created, no Worker deployment was performed, and no live Supabase/R2 integration test or external sending was performed.

### Private document extraction hardening — 2026-11-23 (continued)

- Corrected the ingestion planner so every extracted passage now carries research_document_id directly, in addition to its source metadata, SHA-256 and unreviewed status. This was an important provenance gap found during review.
- Migration 0045 now recreates research_passages_owner_check so the owner/run/source/document consistency trigger also fires when research_document_id is updated, not only on inserts or changes to the other provenance columns.
- Extraction API now requires PostgREST to acknowledge exactly the number of passage upserts submitted; a partial/empty response fails closed with DOCUMENT_PASSAGE_COUNT_MISMATCH rather than reporting success.
- Added regression tests for direct passage document provenance, all-passage write acknowledgement, and provenance checks on document reassignment.
- Updated docs/PRODUCTION_READINESS.md and README to describe the stronger provenance and narrow lifecycle update grant.
- Latest feature branch / PR #1 head: 070533a52921b26b1c61be7d51edfdf7c8722c08.
- CI on this exact head:
  - TypeScript/browser syntax/full test workflow run 45132316354 — SUCCESS.
  - GiGo checks run 45132316422 — SUCCESS.
- Relevant commits in this hardening batch:
  - e1cc4b8ee2d478841e77f794770c9d8ae9b4d498 — add document ID to passage plan.
  - 4951829cea98a56e101a680d4bc7acacc91d5158 — recheck provenance on document reassignment.
  - 300e13d6094e5eb808d0d6ef2b67a68fcd64900b — require complete passage-upsert acknowledgement.
  - e6b05b7c1672c8928799340f6088485bf52b5a74 — assert document provenance in ingestion test.
  - 333c9bd386673a3f94605c4999e4700013e58ea9 — test passage write acknowledgement.
  - 3ff8d7455c5df3a706e1be35a65e267490b0a663 — test provenance reassignment guard.
  - 8c7a1de21a264714c8e3ff988613a2e9b4ac0801 — update production readiness docs.
  - 070533a52921b26b1c61be7d51edfdf7c8722c08 — README provenance note and verified CI head.
- PR #1 remains draft/open/unmerged. Current branch has 571 commits and 126 changed files against main; this is a large accumulated feature branch and still needs careful scope/rebase review before any merge decision.
- Cloudflare's automatic PR preview bot reported failed preview builds for earlier commits (latest observed failing preview comment referenced 3ddbf48). These are preview build failures, not evidence of a production deployment. Logs need review before relying on preview environments.
- No migration has been applied, no R2 bucket has been created/verified, no Worker has been manually deployed, and no live Supabase/R2 integration test or external sending has been performed.
### Private document download and autonomy approval controls — 2026-11-23

- Restored a working private research-document download control in the Research workspace. A plain anchor could not attach GiGo's bearer token, so the shared API client now performs authenticated fetch, retries once after session refresh, downloads via a temporary Blob URL, sanitizes the filename and revokes the temporary URL.
- Research document cards now expose both Download file and Extract evidence actions. The private download endpoint remains authenticated and returns private/no-store content; no public object URL was introduced.
- Added owner-visible autonomy approval history in Settings. It shows exact tool/action, target, abbreviated parameter hash, use count and expiry, and allows revoking an active approval through the owner-authenticated revoke API.
- The approval panel explicitly states that external execution is still blocked until sender/provider controls are implemented. This UI does not enable sending, publishing, payments or any other external side effect.
- Added regression tests for authenticated download/session refresh, research download/extraction buttons, approval history and revocation controls.
- CI on feature head 8a36854d28951b9e63f5dcc19aa3f6f44dbe4197:
  - TypeScript typecheck + browser JS syntax + full Node test suite run 45132962942 — SUCCESS.
  - GiGo checks run 45132962883 — SUCCESS.
- A prior intermediate run on c7dde50 failed one overly specific test assertion about filename-sanitization source text; the assertion was simplified in b6109b9 and the full CI on the later head passed.
- Commits in this batch:
  - 7b2d73099c949d4c33cf140f83955c6acbd5c3e3 — authenticated download helper.
  - b133b1b25b7f1cddbd70b8677fbbfe1e363fafbf — download button in Research UI.
  - 5b0e3dbae46a6bb7b1ac7a4e5b6c9e15398cdc78 — initial download tests.
  - c7dde50b48f98464d944761e97de5191be29a1b9 — download listener wiring.
  - b6109b9d160fae7209d46eb71c79d1a4c63365a7 — stable filename test assertion.
  - ff09ff72e86c1e3f059ad088b82122cb92e963e0 — approval panel markup.
  - 77c18dd2bd6ec86a9558c2fb95f7cc6b15058c87 — approval list and revoke behavior.
  - 8a36854d28951b9e63f5dcc19aa3f6f44dbe4197 — approval UI regression tests and verified CI head.
- PR #1 remains draft/open/unmerged. Mergeability was true on the verified head, but the accumulated branch still has 572 commits and 126 changed files against main; do not merge without a deliberate scope/rebase review.
- No migration application, R2 bucket creation, Worker deployment, live Supabase/R2 test, outbound send or financial action was performed.
### Final storage and provenance hardening in this continuation — 2026-11-23

- Hardened private document upload cleanup: if the R2 object is written but the metadata insert does not succeed, the catch path now attempts to delete the orphaned object. Once metadata is persisted, it is retained even if later response parsing fails.
- Hardened migration 0045 so a passage whose source URL uses the internal gigo://research-document/ scheme cannot be detached from its research_document_id. The provenance trigger already checks same owner, same run, exact source URL and document ID; it now rejects attempts to set the document reference to NULL for these passages.
- Added tests for orphaned R2 object cleanup and non-detachable document provenance.
- CI on current code head 9955f0a05423920a58181e9107e67e6a399d53af:
  - TypeScript typecheck, browser JavaScript syntax and full Node test suite run 45133204711 — SUCCESS.
  - GiGo checks run 45133204697 — SUCCESS.
- Additional commits:
  - 28c878620ea5bcb389ca32c33e06195a6c886cba — clean up R2 objects when metadata save fails.
  - b4bf3541ad59c2519e6e32686eb3969a95b585e7 — upload cleanup regression test.
  - 09fe60d3b4fab8c1c22b11b16053a7f38af9447d — prevent document passages from losing provenance.
  - 9955f0a05423920a58181e9107e67e6a399d53af — non-detachable provenance regression test; latest verified code head.
- PR #1 remains draft/open/unmerged and was mergeable on this verified head. It currently spans 585 commits and 127 changed files against main; careful scope/rebase review remains required.
- No production migration, R2 bucket creation, Worker deploy, live integration test, outbound send or financial action was performed.
### Guarded Resend adapter foundation — 2026-11-23

- Added a Resend email adapter factory in src/outreach/providers.ts. It is intentionally NOT registered in OUTBOUND_PROVIDER_ADAPTERS, and no send worker or webhook route calls it.
- Adapter validates UUID identities, recipient/sender/reply-to email addresses, subject <=80 characters, body <=500 characters, exact final — STANLEE signature and message-specific idempotency key before network access.
- It enforces purpose/channel separation: marketing and relationship outreach cannot be sent through the transactional API path, and marketing channel use requires a provider-registered contact. This does not replace campaign consent, suppression or final database eligibility guards.
- Resend requests use the provider API key server-side, an idempotency header and a bounded timeout. Explicit 429 pre-acceptance rejections are marked retryable; 4xx validation rejections are non-retryable; network and 5xx uncertain outcomes are marked unknown and must not be automatically retried.
- Added Svix HMAC webhook signature verification with timestamp tolerance and raw-body signing. It is not wired to an inbound webhook endpoint; downstream event idempotency/account correlation are still required.
- Added tests for successful adapter calls, strict message validation, idempotency, registered-contact marketing restriction, rate-limit/unknown outcomes, webhook HMAC/timestamp verification and empty active adapter registry.
- Documentation now states the adapter is code-only/unregistered and outbound sending remains disabled until durable worker, authenticated sender identity, current provider terms, final eligibility/suppression checks, inbound webhook correlation, rate limits, audit and owner activation are complete.
- CI on latest branch head 8bde0609928cf8bab43daf4101d93fd217e0c94d:
  - TypeScript typecheck, browser JavaScript syntax and full Node test suite run 45133876690 — SUCCESS.
  - GiGo checks run 45133876607 — SUCCESS.
- Intermediate issues were corrected before the green head: the first typecheck found a Web Crypto BufferSource typing mismatch, fixed by copying the HMAC secret into a fresh ArrayBuffer; the next test run found double-escaped email/header validation regexes, corrected in 8bde060.
- Adapter batch commits:
  - b9bfc7749619de21df1ba02d984107f33916f762 — initial guarded Resend adapter and Svix verification.
  - e906011a7d4e9e16ff76b231fbbae79f316ad43f — adapter behavior tests.
  - d3f89ba36a61702b4aabd8a8b5aa405d27f8896a — require message purpose and provider contact registration status.
  - 26e9020ebb2b93ef9732a44ecec2aee1d6d4bbc5 — test marketing registration enforcement.
  - 73e33b410af7e321f223a42019a8c5e51a74cbc2 — fix HMAC ArrayBuffer compatibility.
  - 9d3bf15f451145514b7ae3ac3036d65acac8af90 — production readiness docs.
  - 9d42a5f54b925fb447f5332651f7c94713036722 — README disabled-adapter note.
  - 8bde0609928cf8bab43daf4101d93fd217e0c94d — fix email/header regexes; latest verified adapter code head.
- PR #1 remains draft/open/unmerged. It currently contains 595 commits and 128 changed files against main. It is mergeable on the latest observed head, but the accumulated scope still requires deliberate rebase/scope review before merge.
- No Resend API key, sender domain, live send, webhook endpoint, worker activation, migration application, R2 bucket creation, Worker deployment or financial action was performed.
### CI confirmation for the provider adapter documentation head — 2026-11-23

- Latest PR head after updating the provider-readiness documentation: d8bd0a9fa7ecabdd8f9eb247dbc66379d9147344.
- CI on that exact head:
  - TypeScript typecheck, browser JavaScript syntax and full Node test suite run 45134003546 — SUCCESS.
  - GiGo checks run 45134003601 — SUCCESS.
- PR #1 remains draft/open/unmerged and mergeable on the latest observed head. Current accumulated branch size: 597 commits / 128 changed files against main.
- The Resend adapter is still code-only and unregistered; no credentials, sender worker, webhook route or external sending are active.
### Outbound provider readiness documentation — 2026-11-23

- Added `docs/OUTBOUND_PROVIDER_ADAPTER_READINESS.md` describing the unregistered Resend adapter, safeguards, current non-activation state, and the complete owner/engineering activation checklist.
- Linked the guide from README outreach controls and `docs/PRODUCTION_READINESS.md`.
- The guide explicitly distinguishes provider-registered marketing contacts from lawful consent/suppression eligibility; neither public email visibility nor provider contact registration is permission to send.
- It documents that signed Svix verification is only a primitive: a replay-resistant inbound webhook route, durable event deduplication/correlation, outbox worker, owner pause/approval, final suppression checks, sender-domain authentication and audit are still required.
- Documentation commits: c59667ecd8c63a5244f650901424d6b162fc85ff (new guide), a30ed891ea6dd81127f10d01c81d034403749c54 (README link), 9edcd52d05b7eca9e39aa69cc1baeb39836fabd8 (production readiness update).
- CI for latest docs head 9edcd52d05b7eca9e39aa69cc1baeb39836fabd8 was queued/not yet returned when this memory update was written. The immediately preceding head d8bd0a9fa7ecabdd8f9eb247dbc66379d9147344 had typecheck/browser syntax/full tests run 45134003546 SUCCESS and GiGo checks run 45134003601 SUCCESS.
- PR #1 remains draft/open/unmerged; latest observed head 9edcd52d05b7eca9e39aa69cc1baeb39836fabd8, mergeable=true, 601 commits / 129 changed files. It still needs scope/rebase review before any merge.
- No API credentials, sender domain, worker activation, inbound webhook route, live message send, migration application, R2 bucket creation or Worker deployment was performed.
### Outbound provider readiness runbook — 2026-11-23

- Added docs/OUTBOUND_PROVIDER_ADAPTER_READINESS.md. It clearly separates the guarded Resend transport code from authorization and documents every activation blocker: provider terms, domain authentication, Worker secrets, registered sender, durable outbox worker, last-moment campaign/recipient/suppression checks, idempotent outcome persistence, signed raw-body webhook route, event replay/deduplication, pause/kill switch, dry run and explicit owner approval.
- docs/PRODUCTION_READINESS.md now points to the outbound readiness runbook and states that the adapter is not registered or invokable by a send worker.
- Latest PR head 9edcd52d05b7eca9e39aa69cc1baeb39836fabd8 CI:
  - TypeScript/browser syntax/full Node test suite run 45134201840 — SUCCESS.
  - GiGo checks run 45134202052 — SUCCESS.
- PR #1 remains draft/open/unmerged and mergeable on this head. Current accumulated branch size: 601 commits / 129 changed files against main. Review the oversized branch before any merge.
- No sender credentials, live send, webhook endpoint, durable send worker, production deployment, migration application or financial action was performed.
### CI verification after outbound provider runbook — 2026-11-23

- The memory/PR documentation commit 2f67b163fbd004f901e1a51edaa4f18a68a35743 passed TypeScript, browser syntax and full Node test workflow run 45134252867; GiGo checks run 45134252828 — both SUCCESS.
- The subsequent latest branch head 7380773c0fd7abd09fdf273efdb4f3d10dc711db also passed CI: TypeScript/browser syntax/full Node test run 45134302327 — SUCCESS; GiGo checks run 45134302329 — SUCCESS.
- PR #1 remains draft/open/unmerged and mergeable on head 7380773c0fd7abd09fdf273efdb4f3d10dc711db; 603 commits / 129 changed files against main. The large accumulated branch still needs deliberate review/rebase before merge.
- The outbound provider runbook is committed and the adapter remains unregistered. No production sender, webhook endpoint, migration application, R2 setup, Worker deployment or financial action was performed.

### One-file Supabase setup bundle — 2026-11-23

- Added `supabase/GIGO_ONE_FILE_SETUP.sql`, a convenience bundle containing the exact canonical SQL for migrations `0010` through `0045` (36 migrations, 211,699 characters), in numeric order.
- The bundle was assembled from the individual repository migration files, with explicit per-migration boundaries. Static structure check confirmed all 36 migration markers are present, with one outer `BEGIN;` and one `COMMIT;`; the source migrations contain no standalone transaction-control statements.
- Added a fail-closed preflight requiring the known baseline objects `public.jobs` and `public.set_updated_at()`, and refusing to run if `public.collection_providers` already exists. Added postflight checks for representative collection, outreach, marketing, customer-support, creative-brief and private-research-document tables.
- The bundle is deliberately scoped to the existing GiGo Supabase project: known baseline migrations `0001`, `0004`–`0009` are assumed already applied; `0010`–`0045` are treated as unapplied. The status of `0002`/`0003` remains uncertain and they are not replayed.
- **Do not delete the canonical files in `supabase/migrations/`.** They remain the migration source of truth. The bundle is a one-time SQL Editor convenience only, not a fresh-project bootstrap and not safe to re-run. Manual SQL Editor execution does not automatically update Supabase's migration ledger; reconcile with the Supabase CLI migration-repair workflow before later using `db push`.
- Updated README.md database instructions to explain scope, preflight, one-time execution, retained migration history and CLI-ledger caveat.
- Verification performed: fetched the committed bundle back from GitHub and confirmed 36 canonical migration markers, first `0010_universal_collection_engine.sql`, last `0045_research_document_passage_provenance.sql`, one outer transaction and both preflight/postflight blocks.
- SQL has **not** been executed against Supabase; no live database state was changed. No migrations were applied, no Worker deployed, no R2 bucket configured, and no outbound sending enabled.
- Commits in this task:
  - `33d315291bce2da4c9818227c8a379b1201538a3` — add one-file SQL bundle.
  - `bcd3eba7cf541e35ae0a237e7577b543807a9828` — document one-file setup in README.
- CI on the SQL bundle/README commits is pending verification; do not claim this new head green until Actions results are checked.
- PR #1 remains draft/open/unmerged. Do not merge or deploy as part of this task.
- Next: verify CI on the latest memory commit, then provide the user with the exact Supabase SQL Editor steps and wait for their execution/results before attempting production integration.


### Consolidated SQL bundle parity test and CI — 2026-11-23

- Added `tests/supabase-one-file-bundle.test.mjs`. It checks that all 36 canonical migration files from 0010–0045 appear exactly once, in order, and byte-for-byte unchanged inside `supabase/GIGO_ONE_FILE_SETUP.sql`; it also checks the transaction guards and that the canonical migrations remain present.
- The first test commit used an overly strict phrase assertion that did not match the SQL header wording. The CI failure was isolated to that assertion (all earlier bundle-content/order/parity assertions passed). Corrected the assertion to match the actual fail-closed wording.
- Latest test-fix commit: `620aefe253cac35b2ce744e38330081b93e3eaae`.
- CI on that exact head:
  - TypeScript typecheck run `45137049859` — SUCCESS.
  - GiGo checks run `45137049858` — SUCCESS.
  - Earlier failed test-only run `45136967259` belongs to the superseded pre-fix commit `729fff075ddc6e8a5e9c25b434b75f57b2b76732`; it is not the current result.
- SQL bundle has not been run against Supabase. The project migration history has not been queried live, and no database changes were made.
- Current known feature branch code/test head before this memory update: `620aefe253cac35b2ce744e38330081b93e3eaae`. PR #1 remains draft/open/unmerged. Do not merge or deploy.


### Final CI and PR confirmation for the one-file setup task — 2026-11-23

- Documentation/memory head `d47971ef3c42e4f67f0f52108d32eb424ff06055` passed all current GitHub Actions checks:
  - TypeScript run `45137184811` — SUCCESS.
  - GiGo checks run `45137185258` — SUCCESS.
  - Duplicate TypeScript run `45137177445` — SUCCESS.
- The preceding SQL bundle parity test head `620aefe253cac35b2ce744e38330081b93e3eaae` also passed TypeScript run `45137049859` and GiGo checks run `45137049858`.
- PR #1 description updated to include the one-file Supabase setup and its limits. PR remains draft/open/unmerged.
- The one-file SQL file is committed and parity-tested, but has not been executed against Supabase. Do not describe GiGo as fully running/production-ready until the user runs the SQL after confirming migration history, then R2/Cloudflare configuration, Worker deployment and live owner-isolation checks are completed.


### Decodo Web Data API integration scaffold — 2026-11-23

- Researched Decodo's official Web Data API. Unified API base: https://data.decodo.com/v1 with Bearer API-key authentication. Official endpoints: /scrape, /search, /map and asynchronous /crawl. Decodo advertises up to 10,000 free monthly requests; usage is request/page based and crawl pages consume requests.
- Added src/collection/decodo.ts with official Bearer-authenticated /scrape client, public-HTTPS-only page adapter, bounded text extraction, provenance metadata, cancellation checks and retryable rate-limit failures. The client helper exposes all four endpoint paths, but current collection actor integration executes only the reviewed public_page_metadata scrape path; search/map/crawl are not yet wired to separate actors.
- Added Decodo as an opt-in provider catalogue entry and integrated adapter registration into the trusted collection batch worker only when DECODO_API_KEY is present. API key must be a GitHub Actions/worker secret, never a database configuration value or client-side setting.
- Added migration 0046_decodo_web_data_api.sql to allow decodo as a provider for the existing public-page metadata run RPC. Updated the one-file SQL bundle to include migration 0046 and updated its parity test.
- Added tests/collection-decodo.test.mjs for bearer auth, content extraction, public URL validation and HTTP 429 handling.
- Important limitation: a hard monthly 10,000-request quota ledger is not yet implemented in GiGo. Monitor Decodo usage and do not enable autonomous jobs until internal quota accounting, provider setup and a full worker integration test are complete.
- Decodo remains opt-in; no API key has been added, no real request sent, no Supabase migration applied, no worker deployed and no external scraping enabled. Confirm free-plan eligibility and usage in the user's Decodo dashboard.
- Existing one-file SQL bundle remains scoped to the existing database baseline: 0010–0046 pending only; do not delete original migration files. It is a one-time SQL Editor convenience, not a fresh-install bootstrap or safe-to-rerun script. SQL Editor execution does not update Supabase migration ledger.


### Decodo adapter and SQL bundle verification — 2026-11-23

- Latest Decodo/SQL setup implementation commit before this memory update: 3f5ae6d5453ff65c7fd57d3e5683d086e4970e96.
- Verified the one-file SQL bundle contains exactly one canonical migration 0046 block and that its SQL body matches supabase/migrations/0046_decodo_web_data_api.sql byte-for-byte. Outer preflight/transaction/postflight guards remain present.
- GitHub Actions on 3f5ae6d5453ff65c7fd57d3e5683d086e4970e96: GiGo checks run 45230743771 — SUCCESS; TypeScript runs 45230731070 and 45230743555 — SUCCESS. Earlier intermediate failures were caused by the temporary migration 0046 wrapper/dollar-quote mismatch and were superseded by this corrected head.
- Decodo adapter is code-integrated and tested, but it is not live: DECODO_API_KEY is not configured; provider row is not configured/healthy; no Decodo request was sent. Only the public_page_metadata actor's /scrape route is wired. /search, /map and /crawl helper paths are available but not yet exposed as dedicated GiGo actors or research tools.
- No internal monthly Decodo quota ledger is implemented yet. The provider advertises 10K monthly requests, but GiGo must not assume the free quota is enforced by the adapter. Monitor the Decodo dashboard; do not enable automated collection until internal quota accounting and provider health/configuration are completed.
- Supabase one-file setup now includes migrations 0010–0046, 37 canonical migrations. The bundle remains a one-time incremental setup for the existing database baseline; do not delete canonical migration files, do not run on a clean/new project, and do not rerun after successful application. SQL Editor execution does not update the Supabase migration ledger.
- No SQL was run, no Supabase state changed, no Cloudflare Worker deployed, no secrets configured, no provider activated, and no outbound sending or financial actions enabled.
- Branch head at time of this note: 3f5ae6d5453ff65c7fd57d3e5683d086e4970e96. PR #1 remains draft/open/unmerged.


### One-file SQL baseline repair refinement — 2026-11-23

- The one-file bundle now safely re-applies the idempotent SQL definitions from migrations 0002 and 0003 before canonical migrations 0010–0046. This resolves the previously uncertain application state of 0002/0003 without replaying data migrations or deleting history.
- Added preflight checks that projects, tasks, assistant_conversations and assistant_messages exist before the baseline repair SQL runs. Existing 0001 and 0004–0009 baseline remains assumed applied.
- Bundle now contains 37 canonical migration blocks (0010–0046) plus idempotent baseline repair SQL for 0002/0003. Original migration files remain canonical and must not be deleted.
- Updated tests to verify the 0002/0003 repair SQL is included and that all canonical migration blocks remain byte-for-byte identical.
- This remains a one-time incremental SQL Editor bundle for the existing GiGo database, not a clean-install bootstrap. It must not be re-run; SQL Editor does not update Supabase migration history.
- Current branch code includes Decodo optional adapter; no provider key or live request is configured. Hard monthly quota ledger remains a known follow-up before automated Decodo collection is enabled.


---

## 14. Handover checkpoint — 2026-11-29

### Product-scope reaffirmation
The owner reaffirmed that all implementation must remain aligned with `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md`: GiGo is a unified, private, single-owner, cloud-first/mobile-first AI assistant and business operating system, not merely a scraper or CRM. The central assistant should orchestrate research, opportunity discovery, products/offers, partners, leads/CRM, marketing, launch, outreach, commerce monitoring, creative workflows, customers, analytics, learning and durable operations. The existing separate public landing page, authentication page and authenticated workspace must be preserved.

### Owner's delivery deadline
The owner wants the project completed by tomorrow or the following day, with no extension beyond that. This is a delivery target, not permission to claim unverified capabilities complete. Prioritize a safe, tested, usable MVP and clearly list any integrations or capabilities that cannot honestly be production-ready within the window. Do not activate paid services or external side effects to meet the deadline.

### Current branch and source state
- Active branch: `feat/universal-collection-engine`.
- Branch HEAD before this handover documentation commit: `4513f247eafaabbdab57309b8f1d5c7ec990e38d`.
- The branch's `memory.md` header was stale (2026-11-23); this checkpoint corrects it.
- Current canonical database bundle: `supabase/GIGO_ONE_FILE_SETUP.sql`, containing migrations 0010–0048 plus the documented baseline repairs. Keep individual migration files; never delete migration history.
- The owner previously reported running the one-file bundle successfully in Supabase SQL Editor. The SQL Editor does not automatically register migration versions in `supabase_migrations.schema_migrations`; do not infer CLI migration history from bundle execution.
- Do not rerun the full bundle. Continue with targeted, read-only diagnostics and only then propose minimal targeted SQL.

### Live Supabase checks reported by owner
The owner has run effective privilege audits and targeted grants cleanup:
- `anon` and `PUBLIC` table privileges were revoked from the audited app and collection tables.
- Authenticated `TRUNCATE`, `TRIGGER` and `REFERENCES` privileges were revoked from the audited tables.
- Existing intentional restrictions remain for autonomy control/audit tables, Whop payment events, outreach message writes, research document writes and collection usage ledger writes.
- All audited app tables in the 2026-11-28/29 RLS report had RLS enabled.
- Owner checks were present for profiles, conversations/messages, projects/tasks, jobs, approval requests, notification events, operation schedules, outreach, products/partners and research records.
- The three previously corrected relationship policies were confirmed live: `collection_insight_evidence_owner_all`, `research_claim_evidence_owner_all`, and `research_passages_owner_all`.
- No broad `FORCE ROW LEVEL SECURITY` change has been applied.
- Latest RLS report shows `jobs`, `approval_requests`, `notification_events` and `operation_schedules` have owner-scoped ALL policies. Their column definitions and triggers still need inspection before deciding whether client writes can alter worker-trusted state.
- The next SQL diagnostic already supplied to the owner is read-only: inspect columns and non-internal triggers on those four tables. Do not ask them to rerun previous grants audits.

### Function and autonomy security findings
- Worker-only functions were observed restricted to `service_role`/postgres; trigger functions with broad execute grants are trigger-attached and must not be indiscriminately revoked.
- Security-definer functions inspected had empty search paths and qualified object names.
- Live `gigo_approve_outreach_campaign` was observed SECURITY DEFINER while canonical migration 0023 defines SECURITY INVOKER; this source/live drift requires careful inspection and reconciliation, not a blind replacement.
- `gigo_consume_autonomy_approval` is service-role-only and validates owner pause/policy, approval identity, target/hash, expiry/revocation and action limits. Its financial-action protection currently uses a tool-name regex denylist; inspect actual registered tool names and execution allowlists before considering a fail-closed allowlist.
- Preserve outreach recipient eligibility, suppression, contact authorization, approved-template immutability, campaign windows, sequence and audit safeguards.
- Do not weaken approval requirements to make the deadline.

### Collection provider roadmap correction
The owner explicitly asked that Decode remain among the scraping/collection tools to investigate. The current master blueprint's candidate list does not explicitly name Decode. Add Decode as an unverified candidate in the collection investigation catalogue; do not imply it is integrated or operational. Continue to preserve Arachne SDK, Harvest Agent, Extracto, JIRO Search, InsightSocial, SocQ, Crawlee, Playwright, Crawl4AI, SearXNG, Maxun, YouTube Data API and Meta Graph API. Decodo, Apify and Whop are separately described in README integration notes; verify account/configuration and live state rather than assuming operational status.

### Current known product/integration boundaries
- README says outreach has no live sender; campaign preparation does not send messages.
- README describes Decodo and Apify adapters with quota/secret gates; verify exact runtime registration and configuration before claiming live.
- Whop is intended read-only for payment/refund/dispute monitoring; GiGo must not operate checkout, payouts, withdrawals or settlements.
- Social platform scraping is not universally available. Use official APIs and authorized public data; never bypass login, CAPTCHA, access control, paywalls, rate limits or terms.
- AI keys remain server-side; free-only policy, no silent paid fallback and no key rotation to evade limits.
- Voice/Jarvis, Google Drive/Calendar, full collection-provider coverage and complete autonomous business workflows remain staged capabilities unless separately verified.

### Next execution sequence
1. Inspect columns and triggers for `jobs`, `approval_requests`, `notification_events`, `operation_schedules` using the read-only query already given.
2. Inspect corresponding API routes, worker handlers and function definitions before changing RLS or grants.
3. Fix only demonstrated privilege/policy gaps; preserve owner workflow and worker service-role access.
4. Run typecheck, tests, browser JS syntax checks and database bundle parity checks after source changes.
5. Update this file in every meaningful implementation commit and report exact commit/verification/live status.
6. Complete a short acceptance checklist across login, assistant, research, CRM, products/partners, offers, outreach preparation, operations, approvals, collection status, and analytics. Clearly separate usable MVP from integrations still awaiting provider authorization/configuration.
7. Do not merge, deploy, apply new migrations or activate external services without the appropriate explicit authorization and verification.

### Verification status at this checkpoint
- Repository files inspected: `memory.md`, `README.md`, `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md`, `supabase/GIGO_ONE_FILE_SETUP.sql`.
- Current branch confirmed from prior GitHub branch lookup; source file fetches succeeded on `feat/universal-collection-engine`.
- No application code, database schema or live deployment changed in this checkpoint.
- Supabase facts above are owner-reported SQL results; this GitHub documentation commit does not alter Supabase.


### Follow-up documentation commit — 2026-11-29
- Updated `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md` to explicitly retain **Decode** as an unverified collection-provider research candidate, with identity, access, terms, quota, card, Nigeria availability, data rights and security verification still required.
- Commit: `37e775a5eb619ce758ec303271d3a1042c4ffb0b`.
- No provider was enabled or connected; no runtime or database changed.


### Durable cross-chat handoff system — 2026-11-29

- Added `docs/NEXT_SESSION_HANDOFF.md` as the short operational checkpoint for resuming work after ChatGPT context-window limits or in a fresh chat.
- The handoff contains the repository/branch, last-known documentation commits, the user's delivery target, files to read first, the exact pending Supabase diagnostic task, high-priority implementation boundaries, a repeatable session protocol, and a copy/paste starter prompt for a new ChatGPT window.
- `memory.md` remains the authoritative long-term record; the handoff is the quick-start pointer and must be refreshed when the immediate next task or verified branch state materially changes.
- New-session rule: fetch the current branch HEAD and verify repository files before acting. Never assume the previous chat's context is available, never restart completed work, and never treat committed code as proof of live Supabase/deployment/provider state.
- Commit adding the handoff: `131183cc21ee4bf0e64ef833c33e8d88c018e036`.
- This is documentation only. No application code, SQL, Supabase state, secrets, provider activation, deployment, outreach or financial action changed.
- Superseded by the 2026-11-29 Operations Centre security and main-branch integration update below.

## Operations Centre security review, branch integration and CI recovery — 2026-11-29

### Branch/main verification

- Repository: `StanLeeSTT/GiGo`; active work remains on `feat/universal-collection-engine`.
- Latest feature HEAD at this checkpoint: `68687001c826c24d418da2db16fc421a32efb2b3`. Last code-affecting commit: `2378bbb8dd3162badcf39b1bb43ccb4dca98ecd3`; later commits updated only memory/handoff docs.
- `main` is still missing the substantial recent feature-branch implementation. The latest comparison reported feature branch 697 commits ahead and 6 behind, with merge base `1152261abad6d2eadfd4530bd7cafda5dad801d3`.
- The recent work absent from `main` includes the Universal Collection Engine, Research evidence/document workflows, migrations 0010–0049, SQL bundle, Apify/Decodo quota ledger, Whop read-only sales ledger, autonomy governance, outreach safeguards, newer workspace modules, tests, CI workflows, README/product blueprint and handoff docs.
- The six main-only commits include add/remove pairs for `tests/collection-apify.test.mjs` and `src/outreach/providers.ts`, plus two temporary add/remove commits from a migration-placement correction. The final feature tree has the current versions of both product files; verify the exact merge diff again before integration.
- Main HEAD at the latest comparison: `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`. Feature HEAD: `c4d8060cf06d8036ad8e9c75826862eaaf9d5864`.
- Existing PR #1 is the correct integration path: https://github.com/StanLeeSTT/GiGo/pull/1. It is open, draft, base `main`, head `feat/universal-collection-engine`, mergeable reported true but mergeable_state `unstable`. Do not create a duplicate PR.
- The user explicitly requested that recent work be added to `main`. Merge PR #1 only after current CI is green and its full diff is reviewed. Do not deploy.

### Live Supabase Operations Centre audit (owner supplied)

- The user supplied successful live diagnostics for `jobs`, `approval_requests`, `notification_events`, and `operation_schedules`.
- All four have RLS enabled, owner policies and automatic `set_updated_at()` triggers.
- Authenticated had SELECT, INSERT, UPDATE and DELETE table grants on all four, and the owner ALL policies permitted same-owner direct writes. This meant a caller could bypass API-only restrictions such as one-way approval decisions, restricted job cancellation and schedule PATCH validation. This was a same-owner integrity/authorization gap, not evidence of cross-user access.
- service_role had broad table grants including TRUNCATE, TRIGGER and REFERENCES; worker needs only read/insert/update on these four tables based on source inspection. Worker uses SECURITY DEFINER scheduler/claim RPCs and direct service REST reads/writes; no DELETE use was found in the reviewed worker path.

### Security implementation committed on feature branch

- Added `supabase/migrations/0049_operations_mutation_rpc_and_privileges.sql`.
- It creates `public.gigo_operations_mutate(text,text,uuid,jsonb)`, SECURITY DEFINER with empty search_path, deriving owner from `auth.uid()`.
- Supported mutations are restricted to: create job; cancel eligible pending/paused/waiting jobs; create/update schedules with validation of the complete resulting schedule (job-type allowlist, interval bounds, HH:MM, weekly day, IANA timezone, JSON object shapes); create approval; one-way approve/reject of pending non-expired approval; create in-app notification with same-owner linked job/approval checks.
- It drops the permissive owner ALL policies on the four tables and replaces them with owner SELECT-only policies. Authenticated retains SELECT only; authenticated mutations use the narrow RPC. Service_role receives SELECT, INSERT and UPDATE only; no DELETE/TRUNCATE/TRIGGER/REFERENCES.
- Updated `src/index.ts`: Operations Centre POST/PATCH routes verify the signed-in user for every mutation and route the four protected resources through the RPC. `operation_events` remains on its existing owner-scoped authenticated insert path. GET remains on the authenticated/RLS path.
- Added `tests/operations-security.test.mjs` to assert route/RPC wiring, owner checks, grants, one-way transitions and full schedule validation.
- Updated `scripts/build-supabase-bundle.mjs` and `tests/supabase-one-file-bundle.test.mjs` to canonical migration range 0010–0049.
- Updated `supabase/GIGO_ONE_FILE_SETUP.sql`: repaired the stale embedded 0043 section and added the exact 0049 migration block. Parity was checked in the editing script (40 blocks; 0043 and 0049 exact).
- Updated `README.md` and `docs/NEXT_SESSION_HANDOFF.md` to state the new migration range and correct application instructions.
- All these source changes are on `feat/universal-collection-engine`; no live SQL was executed, no deployment occurred, and no production permission changed.

### SQL application warning

- The user already reported running the previous one-file bundle through migration 0048 successfully. **Never tell the user to rerun the updated bundle.**
- Migration 0049 is new, committed source only, not yet applied to Supabase. After review and green CI, provide only `supabase/migrations/0049_operations_mutation_rpc_and_privileges.sql` for one-time application. Verify live grants/RLS/function privileges after the user runs it.
- Do not alter the live database from this chat.

### CI investigation and latest status

- At earlier feature HEAD `fa887001946e42e60e5ad421497822f65c2d4d2e`, typecheck passed but full tests failed because embedded migration 0043 differed from canonical source; `db:bundle:check` failed for the same stale bundle. This was corrected by syncing 0043 and adding 0049.
- After adding the security tests, typecheck passed and bundle parity passed, but one new test failed because the SQL comment wrapped “Every update validates the complete resulting row” across two lines. All other 202 tests passed.
- Corrected the test regex in commit `c4d8060cf06d8036ad8e9c75826862eaaf9d5864`.
- Final feature-head GitHub Actions checks completed successfully: TypeScript typecheck, browser JavaScript syntax, full Node test suite and SQL bundle parity. Runs: `46242971836`, `46242971834`, `46242969689`, `46242969685`. The preview build for code commit `2378bbb8dd3162badcf39b1bb43ccb4dca98ecd3` failed; inspect Cloudflare dashboard logs.
- Latest known relevant files: `src/index.ts`, `supabase/migrations/0049_operations_mutation_rpc_and_privileges.sql`, `supabase/GIGO_ONE_FILE_SETUP.sql`, `scripts/build-supabase-bundle.mjs`, `tests/operations-security.test.mjs`, `tests/supabase-one-file-bundle.test.mjs`, `README.md`, `docs/NEXT_SESSION_HANDOFF.md`.

### Next concrete tasks

1. CI at feature HEAD `2378bbb8dd3162badcf39b1bb43ccb4dca98ecd3`: GitHub Actions typecheck, browser syntax, full Node suite and bundle parity are green. The separate Cloudflare Workers Builds preview failed; its Cloudflare dashboard log is not available through the GitHub connector.
2. PR #1 body has been updated with the complete feature list, migration 0049 and the no-rerun warning. It remains OPEN and DRAFT, base `main`, head `feat/universal-collection-engine`; 149 changed files, 700 commits, 20,066 additions, 178 deletions. Main still does not contain these recent features.
3. Cloudflare's PR bot labels the feature-branch builds as previews. Cloudflare documentation states that commits on the configured production branch trigger the build and deploy command; the default production branch is usually `main`, but can be changed in Worker Settings → Build → Branch control. Because merge may trigger production deployment and the user has not authorized deployment, **do not merge PR #1 yet**. Ask the user to confirm the production-branch setting and explicitly authorize the merge/deployment, or have them disable automatic production deployment first.
4. Inspect the Cloudflare preview failure logs from the dashboard if the user can provide them. Do not claim preview or production deployment succeeded.
5. Once the owner authorizes a safe merge path, verify current main/feature refs and PR diff again, then integrate PR #1 (do not create a duplicate PR). Verify main contents afterward.
6. Do not run live SQL. After source review and owner approval, provide only the standalone migration 0049 for one-time application. Never rerun the previous one-file bundle.


### Cloudflare deployment hold — 2026-11-29

- GitHub PR #1's Cloudflare bot comment explicitly labels feature-branch builds as **Preview Deployments**. The preview build for commit `2378bbb8dd3162badcf39b1bb43ccb4dca98ecd3` failed and did not produce a preview URL. The Cloudflare dashboard build log is the only place with details; GitHub connector cannot retrieve it.
- Cloudflare Workers documentation states that pushes to the configured production branch run the production build/deploy command; branches not configured as production can run preview builds. The default production branch is usually `main`, but settings can change it.
- Therefore merging PR #1 could trigger a production deployment. User requested integration into `main`, but has not authorized production deployment. Keep PR #1 draft/open and do not merge until the owner confirms the Cloudflare production branch setting and explicitly authorizes the merge/deployment or disables automatic production deployment.
- PR #1 body was updated at head `2378bbb8dd3162badcf39b1bb43ccb4dca98ecd3` with 149-file scope, migration 0049, CI status and deployment gate. PR remains draft and unmerged.
- Latest GitHub Actions checks passed: typecheck, browser JS syntax, full Node suite (203 tests), and bundle parity (40 migrations, 0010–0049). Cloudflare Workers Builds preview failed; this is separate from GitHub Actions.


### Final branch verification — 2026-11-29

- Final feature branch HEAD after docs-only handoff updates: `68687001c826c24d418da2db16fc421a32efb2b3`. Last code-affecting commit: `2378bbb8dd3162badcf39b1bb43ccb4dca98ecd3`.
- Final branch comparison: feature is 702 commits ahead and 6 behind `main`; merge base `1152261abad6d2eadfd4530bd7cafda5dad801d3`. Main HEAD remains `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`.
- Confirmed on `main` that `src/collection/registry.ts`, `supabase/migrations/0049_operations_mutation_rpc_and_privileges.sql`, `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md`, and `memory.md` are absent. The recent feature work is therefore not integrated into main.
- PR #1 remains open/draft/unmerged, base main, head final feature HEAD; 149 changed files, 700 commits, 20,077 additions and 178 deletions. PR description updated to accurately document features, migration 0049, CI status and deployment gate.
- Final GitHub Actions checks at the final branch head passed. Cloudflare preview for code commit 2378bbb failed with no preview URL. Do not merge until owner authorizes any production deployment risk and Cloudflare preview failure is investigated.


## 2026-11-29 — Main-branch integration verification and deployment hold

- User explicitly asked to verify that recent GiGo work is present on `main` and add it if absent.
- Repository: `StanLeeSTT/GiGo`; branch reviewed: `feat/universal-collection-engine`.
- Verified `main` HEAD: `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`.
- Verified feature HEAD before this documentation checkpoint: `68687001c826c24d418da2db16fc421a32efb2b3`.
- Verified existing PR #1 is OPEN, DRAFT, base `main`, head `feat/universal-collection-engine`, mergeable=true, mergeable_state=`unstable`.
- Branch comparison reports feature 702 commits ahead and 6 commits behind main; the feature PR comparison lists 149 changed files. Recent product capabilities and migrations 0010–0049 are not on main. In particular, migration 0049 exists on the feature branch and is absent from main.
- The six main-only commits are primarily temporary add/remove pairs for a collection test, an outbound provider contract and migration 0049. Main's latest two commits added and then removed migration 0049; do not treat the temporary addition as a deployed or live migration.
- Confirmed main `src/index.ts` does not call `gigo_operations_mutate`; feature branch does. Main has no migration 0049. Feature branch includes the matching RPC source and migration.
- Latest CI at feature HEAD `68687001c826c24d418da2db16fc421a32efb2b3` is GREEN:
  - GitHub Actions run 46242969689, `GiGo checks`, push: success; typecheck, `db:bundle:check`, full `npm test`.
  - Run 46242969685, `TypeScript typecheck`, push: success; typecheck, browser JavaScript syntax, collection tests.
  - PR runs 46242971834 (`GiGo checks`) and 46242971836 (`TypeScript typecheck`): both success.
- PR #1 remains draft. Prior Cloudflare Workers Builds preview failed and no preview URL was produced; dashboard log not accessible through GitHub connector.
- `wrangler.toml` on main identifies Worker `gigo-api`, production APP_ENV and the workers.dev production origin, but does not establish the Cloudflare Git build production-branch setting. Cloudflare Workers Builds may automatically deploy a push to the configured production branch (often `main`). This setting is not verified.
- **Do not merge PR #1 or push to main yet.** The user asked to integrate features, but has not explicitly authorized a possible production deployment. Ask the owner to verify Cloudflare Dashboard → Workers & Pages → `gigo-api` → Settings → Builds → Branch control and explicitly authorize merge/deployment, or confirm automatic production deployment is disabled. Keep PR #1 open/draft.
- Do not claim Cloudflare deployment success. Do not run live SQL or deploy manually. The prior SQL bundle through 0048 was already run by the user; never rerun it. Migration 0049 is source-only, requires separate review and owner-approved application.
- Documentation updated: `docs/NEXT_SESSION_HANDOFF.md` now records the verified heads, green CI, branch comparison and Cloudflare merge gate. The new documentation commit will trigger CI again; verify the resulting head/checks before any future merge.
- Next task: ask the owner to verify the Cloudflare production branch / automatic deployment setting and provide the preview failure log if possible. After explicit deployment authorization or confirmation automatic deployment is disabled, re-fetch refs and PR diff, merge existing PR #1, verify main, and update this file.


## 2026-11-29 — Research Collection workspace and trusted runner dispatch

### Branch and integration state

- Repository: `StanLeeSTT/GiGo`; active branch `feat/universal-collection-engine`.
- Latest verified feature HEAD: `951e64ee9d388d7d844303501c01a4de4e69fff5` (docs-only update after the latest code test checkpoint).
- Main HEAD remains `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`; no commits were made to main during this task.
- Feature branch comparison: 738 commits ahead, 6 behind; merge base `1152261abad6d2eadfd4530bd7cafda5dad801d3`.
- Existing PR #1 remains OPEN and DRAFT, base main, head feature branch, 156 changed files, 20,464 additions, 209 deletions, mergeable=true/clean at latest check. Do not merge or deploy: user explicitly requested build-first and deployment-later.
- Recent feature work remains absent from main. The collection dispatch helper deliberately targets main, never the unmerged feature branch.

### Collection workspace implementation

- Added owner-facing Safe Collection panel to `public/research.html`, `public/research.js`, `public/styles.css`.
- UI now supports: register built-in `gigo_safe_http_batch` provider; list supported owner-configured healthy providers; validate bounded HTTPS URL list/page limit; request server-side provider planning; enqueue durable run/dataset/job; view recent runs/counters/errors; inspect stored item records and open safe HTTPS source links; request cooperative cancellation.
- Current actor is deliberately only `public_page_metadata`. This is a bounded public-web metadata collector, not a general social scraper. It does not log in, bypass controls or scrape private/social accounts.
- UI reports queue and dispatch states honestly; failed/missing dispatch leaves the job queued and does not claim that work ran.

### Trusted GitHub Actions dispatch and recovery

- Added `src/collection/dispatch.ts` with a fixed GitHub API target: repository `StanLeeSTT/GiGo`, workflow `collection-batch.yml`, ref `main`. It accepts only a server-side token, sends no user-controlled workflow/ref, uses an 8-second timeout, and returns only `dispatched`, `not_configured` or `failed`. It never logs or returns the token/provider error body.
- Added optional Worker secret binding `GITHUB_COLLECTION_DISPATCH_TOKEN` in `src/index.ts`. Collection run creation attempts dispatch after the authenticated owner-scoped database enqueue; `execution_enabled` is true only after GitHub returns HTTP 204. Otherwise the run remains queued and the response includes the exact dispatch state.
- Collection planning now reports provider readiness separately from dispatch-token configuration.
- Updated `.github/workflows/collection-batch.yml`: manual workflow dispatch supports the feature branch for testing and main; scheduled recovery runs every five minutes on main only after repository variable `GIGO_COLLECTION_WORKER_ENABLED=true`. The variable defaults absent/false, so schedule does not activate automatically. The Worker dispatches main only.
- GitHub workflow-dispatch API requires the workflow file to exist on the default branch. Since main has not yet received PR #1, automatic dispatch may fail until the workflow is integrated. This is explicitly documented; no main change or merge was performed.
- Token setup (future owner action, after integration): create a fine-grained GitHub token scoped only to `StanLeeSTT/GiGo` with Actions: write; store it only as Cloudflare Worker secret `GITHUB_COLLECTION_DISPATCH_TOKEN`. Do not grant Contents: write; never add this token to browser code, GitHub runner env, logs or source. GitHub runner secrets `SUPABASE_URL` and `SUPABASE_SECRET_KEY` remain separate.
- Scheduled recovery can be enabled only by owner setting GitHub repository variable `GIGO_COLLECTION_WORKER_ENABLED=true`; do this only after runner secrets and workflow integration are verified.

### Collection worker failure handling

- Updated `src/collection/worker.ts`: missing actor version or missing registered provider adapter is a deterministic configuration error, so the job now fails immediately with a clear error rather than consuming five retry attempts.
- Updated `tests/collection-worker.test.mjs` to assert missing adapter is finalized failed, not retried. Research run UI now displays run failure messages.

### Tests, docs and exact files

- New files: `src/collection/dispatch.ts`, `tests/collection-dispatch.test.mjs`, `tests/collection-dispatch-route.test.mjs`, `tests/collection-ui.test.mjs`.
- Updated: `src/index.ts`, `src/collection/worker.ts`, `public/research.html`, `public/research.js`, `public/styles.css`, `.github/workflows/collection-batch.yml`, `tests/collection-provider-secrets.test.mjs`, `tests/collection-worker.test.mjs`.
- Updated docs: `docs/PRODUCTION_READINESS.md`, `docs/UNIVERSAL_COLLECTION_ENGINE.md`, `docs/PRODUCT_PARITY_AND_PARTNER_POLICY.md`, `docs/AI_PROVIDER_POOL_AND_WORKSPACE_UX.md`.
- The source-level product parity and provider docs were corrected: assistant tool calling and several module CRUD workflows exist in code; live provider availability, social API connectors, PDF OCR, outbound email, publishing and external commerce actions remain unverified/unavailable as documented.

### CI verification

At exact feature HEAD `24c3cee22de86ac35682744ddafc53c2f6722642`:
- Full CI run `46288270432`: success; typecheck, SQL bundle parity, full Node suite.
- Typecheck/browser/collection run `46288270451`: success; TypeScript typecheck, browser JavaScript syntax, collection tests.
- Corresponding other branch/PR runs `46288265662` and `46288265640`: success.
- Full Node suite: 212 tests, 212 passed, 0 failed.
- The prior transient test failure was due to two overly exact static assertions; the test expectations were corrected to match the implementation. The latest exact head is green.
- A Cloudflare Workers Builds preview failed on an earlier code commit and did not produce a preview URL. The latest head's GitHub Actions green status does not prove a successful Cloudflare preview/deployment. No deployment occurred.

### Live-state boundary

- No live Supabase SQL was run.
- No Worker secret/token was configured.
- No GitHub Actions repository variable was set.
- No provider key was enabled or activated.
- No collection run was created or executed.
- Migration 0049 remains source-only. User already applied the previous one-file bundle through 0048; never rerun the updated bundle. After review and explicit owner action, apply only standalone migration 0049 once.
- PR #1 remains draft/open. No merge, main update or deployment.

### Next build tasks

1. Continue source-level MVP hardening on the feature branch; do not merge/deploy yet.
2. Investigate the prior Cloudflare Workers Builds preview failure from its Cloudflare dashboard log if available; do not claim it is fixed based on GitHub Actions.
3. Review the remaining high-value gaps: official social-platform API adapters (only after current permissions/terms/quotas are verified), full collection provider onboarding/health for Apify/Decodo, PDF text extraction/OCR, and authenticated live smoke-test coverage.
4. Keep outbound email sending, publishing and financial actions disabled. Never enable money movement.
5. Keep PR #1 open/draft until user explicitly says build is ready for integration; then review main-only commits and merge/deployment risk separately.


## 2026-11-29 — Decodo provenance hardening and health workflow readiness

### Exact branch state and instruction

- Repository: `StanLeeSTT/GiGo`; working branch `feat/universal-collection-engine`.
- Latest verified feature HEAD: `058a38cbb7d3c8cde012febbea01aa9e3f0e6557`.
- Main remains at last verified HEAD `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`; no main commits were made in this task.
- Existing PR #1 remains OPEN, DRAFT and unmerged; base `main`, head feature branch, 156 changed files at last check.
- User's latest explicit instruction: finish building first; wait before deployment. Do not merge PR #1, update main, deploy Cloudflare, apply live SQL, configure secrets, activate paid providers or run outreach.
- The feature branch still contains hundreds of commits not integrated into main. Do not force-push/rebase or create a duplicate PR.

### Decodo provenance validation

- Updated `src/collection/decodo.ts`.
- Decodo API response `first.url` is now treated as untrusted. Only credential-free public HTTPS URLs on standard port are accepted as provenance; an invalid provider-returned URL falls back to the already validated submitted URL.
- Canonical links extracted from page HTML are also validated with the same public HTTPS rules; invalid/private/non-HTTPS canonical URLs are omitted.
- This prevents provider/page-supplied values such as `javascript:`, loopback, local hosts or private-address literals from being stored as source/canonical links.
- Added `tests/collection-decodo.test.mjs` coverage for malicious provider-returned URLs and unsafe canonical metadata.

### Health workflow branch readiness

- Updated `.github/workflows/collection-provider-health.yml` so manual health checks may run only on `feat/universal-collection-engine` or `main`, and checkout follows the selected allowed ref.
- This retains safe manual testing on the feature branch and permits the same health workflow to be used from main after a future approved integration.
- Updated `tests/collection-provider-secrets.test.mjs` to verify the branch guard, selected-ref checkout and absence of paid scraper credentials in the health workflow.
- The five-minute collection recovery workflow remains gated by `GIGO_COLLECTION_WORKER_ENABLED=true`; no schedule or provider was activated.

### Exact changed files and commits

- `src/collection/decodo.ts` — commit `6aa599c613bef27e0bfc7b992b5030f855f41c34`.
- `tests/collection-decodo.test.mjs` — commit `93b64897e2959b2980d84bdf4eeda9ec5fac3056`.
- `.github/workflows/collection-provider-health.yml` — commit `883df1665da894c5ac9a840a2fa35955141788d3`.
- `tests/collection-provider-secrets.test.mjs` — commit `058a38cbb7d3c8cde012febbea01aa9e3f0e6557`.
- No Supabase migration was added or changed in this task.

### CI verification at exact feature HEAD

- Four GitHub Actions checks on `058a38cbb7d3c8cde012febbea01aa9e3f0e6557` completed successfully.
- Both full-suite logs reported 213 tests, 213 passed, 0 failed.
- The two paired typecheck/browser/collection checks also succeeded.
- This is source/CI verification only. Cloudflare Workers Builds check remains failed from the earlier preview attempt; no successful preview URL was produced. The Cloudflare dashboard build log still needs inspection, and GitHub Actions success does not imply Cloudflare deployment success.

### Live-state boundary and next task

- No live SQL, Cloudflare deployment, Worker secret, GitHub Actions repository variable, provider activation or external message was performed.
- Migration 0049 remains source-only. The owner already applied the older setup bundle through 0048; never ask them to rerun the updated one-file bundle. After review/approval, apply only standalone migration 0049 once.
- Continue build-first: review the remaining collection-provider health and quota behavior, confirm retry/checkpoint and quota semantics for Decodo/Apify, add authenticated smoke-test coverage, and investigate the Cloudflare preview failure when logs are available.
- Keep official social API connectors, PDF/OCR, email send, publishing and external commerce actions explicitly incomplete until implemented and verified. No money movement, ever.


## 2026-11-29 — handoff checkpoint refresh

- Updated `docs/NEXT_SESSION_HANDOFF.md` in commit `951e64ee9d388d7d844303501c01a4de4e69fff5` to record the Decodo source URL/canonical metadata validation, provider health workflow branch restriction, exact CI test results (213/213), Cloudflare preview failure hold, and user's explicit build-first/no-deployment instruction.
- The handoff now records latest branch comparison: feature 745 commits ahead and 6 behind main; merge base `1152261abad6d2eadfd4530bd7cafda5dad801d3`. Main HEAD remains `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`. PR #1 remains open/draft/unmerged, 156 changed files, 20,639 additions and 209 deletions.
- Latest code/test checkpoint remains `058a38cbb7d3c8cde012febbea01aa9e3f0e6557`, with four successful checks and 213 tests passed. Handoff-only commit `951e64ee9d388d7d844303501c01a4de4e69fff5` triggered new documentation-commit CI; verify its final checks separately.
- No live SQL, secrets, provider activation, merge, main update, Cloudflare deployment, outreach or financial action occurred.


## 2026-11-29 — final build-first CI and PR checkpoint

- Re-ran verification after the Decodo provenance and provider health workflow changes. Exact code checkpoint `058a38cbb7d3c8cde012febbea01aa9e3f0e6557`: four GitHub Actions checks succeeded; both full test logs show 213 tests, 213 passed, 0 failed.
- The subsequent docs-only checkpoint `6befb165ee5bde2d364b8b00434bf4c9086335ac` also passed all four GitHub Actions checks: full Node suite 213/213, SQL bundle parity, TypeScript typecheck, browser JavaScript syntax and collection tests.
- Updated PR #1 description with current scope, exact migration 0049 application warning, build-first hold, latest code changes and 213-test result. PR remains OPEN/DRAFT/unmerged; base `main`, feature head, 156 files, 20,679 additions, 209 deletions at latest check.
- Branch comparison at latest check: feature 748 ahead, 6 behind main; merge base `1152261abad6d2eadfd4530bd7cafda5dad801d3`. Main remains `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`.
- The Cloudflare Workers Builds preview failure from an earlier commit remains unresolved; no preview URL/deployment confirmed. The current GitHub Actions checks are green but do not establish Cloudflare build success.
- This paired documentation commit updates `memory.md` and `docs/NEXT_SESSION_HANDOFF.md` together. Fetch current branch HEAD before the next task; do not treat the parent SHA above as the new head.
- No live SQL, Worker secret, GitHub repository variable, provider activation, merge, main update, Cloudflare deployment, external outreach or financial action occurred. Migration 0049 remains source-only; do not rerun the updated one-file bundle, which the owner previously applied through 0048.

- After the PR description refresh, PR #1 still remains OPEN/DRAFT/unmerged; latest metadata reports 156 changed files, 20,677 additions and 209 deletions. The PR body now cites latest verified source checkpoint `4c520e81fa953bcbdd5920be6b438062e7859f47` and 213 passing tests.


## 2026-11-29 — latest Cloudflare preview failure checkpoint

- Current verified source parent before this paired docs update: `c6487824f343a778a5852de8ab732a55ecab56bc`; latest code/test checkpoint remains `058a38cbb7d3c8cde012febbea01aa9e3f0e6557`.
- GitHub Actions on `c6487824f343a778a5852de8ab732a55ecab56bc` passed: four checks, including full Node suite 213/213, SQL bundle parity, TypeScript typecheck, browser syntax and collection tests.
- Cloudflare Workers Builds preview for that same source head failed; build ID `f2cb9e56-815c-4a42-939d-19d87a32221a`, dashboard URL `https://dash.cloudflare.com/b6de1b53e37fcd468e78440b22bbf113/workers/services/view/gigo-api/production/builds/f2cb9e56-815c-4a42-939d-19d87a32221a`. No preview URL was produced. Failure reason cannot be retrieved through the available GitHub integration; owner/dashboard log inspection is still required.
- PR #1 body now reports latest source checkpoint, 213 tests and the current Cloudflare failure. PR remains open/draft/unmerged, 156 changed files, 20,679 additions, 209 deletions. Main remains `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`; feature is 748 ahead/6 behind, merge base `1152261abad6d2eadfd4530bd7cafda5dad801d3`.
- No live SQL, secret, provider activation, merge, main update, production deployment, outreach or financial action. The user asked to finish building first; continue to hold integration/deployment.


## 2026-11-29 — Apify/Decodo provider onboarding and health verification

### Exact implementation

- New provider onboarding in `src/collection/onboarding.ts`: creates non-secret, owner-scoped configuration records for `apify` and `decodo` with fixed runner, capability, authentication and credential-reference metadata. Status starts `configured`; no credential is accepted by the API or written to Supabase.
- `src/index.ts` registration route now accepts only one exact allowlisted `provider_key`: `gigo_safe_http_batch`, `apify` or `decodo`. Any extra input fields (including status/config/credentials) are rejected. Response tells owner which server-side secret, quota and manual health step is required.
- Research page `public/research.html` and `public/research.js` now expose registration controls for all three providers. Only records with `healthy` status and `web_fetch` appear in the collection run selector. UI reports provider statuses and explicitly notes that Decodo health verification consumes one request.
- `src/collection/store.ts` now accepts only fixed supported health-check versions when calling the service-role health RPC.
- `scripts/collection-batch-worker.mjs` manual health mode:
  - Always verifies the Worker RPC surface.
  - Checks the internal Safe HTTP provider only if it is registered; DNS-pinned egress probe then promotes it.
  - Verifies Apify using official read-only `GET https://api.apify.com/v2/users/me` and checks the account username.
  - Verifies Decodo using official `POST https://data.decodo.com/v1/scrape` with target `https://ip.decodo.com/json`, validates the returned status/content, and reports one request used.
  - Does not call either external provider unless the owner has both registered it and supplied its matching GitHub Actions secret. It never prints or returns credentials.
  - Supports an owner who registers only Apify or only Decodo; Safe HTTP is no longer a mandatory prerequisite.
- `.github/workflows/collection-provider-health.yml` passes `APIFY_API_TOKEN` and `DECODO_API_KEY` only to the manual health runner. No schedule was added. Batch workflow still receives secrets only for trusted runner use.
- New migration `supabase/migrations/0050_external_collection_provider_health.sql` extends service-role-only `gigo_set_collection_provider_health` with exact Apify and Decodo provider/configuration checks. It does not permit clients to self-promote providers.
- Updated `scripts/build-supabase-bundle.mjs`, `supabase/GIGO_ONE_FILE_SETUP.sql` and `tests/supabase-one-file-bundle.test.mjs` to include 41 canonical migrations 0010–0050.
- Updated `README.md`, `docs/PRODUCTION_READINESS.md` and `docs/UNIVERSAL_COLLECTION_ENGINE.md` with registration, secret, quota and health workflow steps.

### Exact changed files

- `src/collection/onboarding.ts`
- `src/index.ts`
- `tests/collection-onboarding.test.mjs`
- `src/collection/store.ts`
- `tests/collection-health.test.mjs`
- `tests/collection-worker-store.test.mjs`
- `scripts/collection-batch-worker.mjs`
- `supabase/migrations/0050_external_collection_provider_health.sql` (new)
- `.github/workflows/collection-provider-health.yml`
- `scripts/build-supabase-bundle.mjs`
- `supabase/GIGO_ONE_FILE_SETUP.sql`
- `tests/supabase-one-file-bundle.test.mjs`
- `tests/collection-provider-secrets.test.mjs`
- `tests/collection-provider-credentials.test.mjs` (new)
- `public/research.html`
- `public/research.js`
- `tests/collection-ui.test.mjs`
- `README.md`
- `docs/PRODUCTION_READINESS.md`
- `docs/UNIVERSAL_COLLECTION_ENGINE.md`
- This `memory.md` and `docs/NEXT_SESSION_HANDOFF.md` paired checkpoint.

### Commits

Code/migration/UI/docs commits in this build sequence include:
`d96a09f`, `3fd4a50`, `96633e3`, `49e44b6`, `6ab816e`, `a696e9e`, `13dc636`, `1246ae2`, `bca17d9`, `11e1d67`, `3f548b3`, `bbf7348`, `4077043`, `a8404c0`, `f77ac76`, `975f63b`, `3175c7e`, `73096a7`, `086a31f`, `2d977b5`, `e22f453`, `50b93f2`, `c944007`, `cad3680`, `73402eb`, `9f62da8`, `7734380`, `2f11c06`. The first health-store test attempt incorrectly expected a synchronous throw via `assert.rejects`; this was corrected to `assert.throws` in `2f11c06`.

### Verification and branch state

- Exact code/test head: `2f11c06e4ed3a7930a16ef110d8f1ca97e353a87`.
- Four GitHub Actions checks succeeded: full Node suite 221/221 (0 failed), TypeScript typecheck, SQL bundle parity (41 canonical migrations 0010–0050), browser JavaScript syntax and collection engine tests.
- Cloudflare Workers Builds preview failed for this same head. Build ID: `3f0524da-2b49-41b9-b805-f59ffa30c6b8`; dashboard log: `https://dash.cloudflare.com/b6de1b53e37fcd468e78440b22bbf113/workers/services/view/gigo-api/production/builds/3f0524da-2b49-41b9-b805-f59ffa30c6b8`. No preview URL was produced. The dashboard log is inaccessible through the GitHub integration; owner must inspect it or provide the failure excerpt.
- Main remains `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`; feature is 781 commits ahead and 6 behind, merge base `1152261abad6d2eadfd4530bd7cafda5dad801d3`.
- PR #1 remains OPEN/DRAFT/unmerged, base main, head feature; 158 files, 21,113 additions, 209 deletions. PR body updated to include migration 0050, onboarding and latest CI.
- No main changes, merge, Cloudflare production deployment, live SQL, secrets, quota policy activation, provider activation, collection run, external outreach or financial action occurred.

### Live database warning and next task

- The owner previously applied the older one-file setup through migration 0048. Do not rerun the updated bundle. Migrations 0049 and 0050 are source-only and must be reviewed/applied separately, in order, once each, only after explicit owner approval.
- No provider credentials were configured by this work. When owner is ready: add GitHub Actions secrets, register providers in Research, enable the quota in Settings, apply migrations 0049/0050 after review, then manually run the provider health workflow. Decodo's health check consumes one request.
- Keep PR #1 open/draft. Do not merge, deploy, alter Cloudflare branch settings, run live SQL or enable scheduled recovery. User explicitly said finish building first and wait before deployment.
- Next engineering tasks: inspect the Cloudflare build log; add official YouTube Data API lead-discovery actor with quota controls only after reviewing current API terms/quotas; then continue authenticated smoke-test coverage and document the live setup. No unofficial social scraping or access-control bypass.



## 2026-11-30 — External collection safety hardening and Cloudflare build validation

### Exact source changes

- `src/collection/apify.ts`
  - Restricts emitted result URLs to HTTPS URLs whose origin matches at least one URL explicitly submitted by the owner. Unrelated provider-returned origins are ignored.
  - Reads provider JSON as a stream with a hard 2 MiB limit before parsing. Rejects oversized or invalid JSON.
  - Passes the collection runner's AbortSignal to the Apify request so cancellation/deadline stops the in-flight request.
- `src/collection/decodo.ts`
  - Validates the Decodo response URL and canonical metadata URL before using them as provenance; unsafe values fall back to the submitted URL or null.
  - Adds the same streamed 2 MiB JSON response cap.
  - Passes the collection runner AbortSignal through `decodoRequest` to the provider fetch.
- `scripts/collection-batch-worker.mjs`
  - Adds `createRobotsPreflightAdapter`, wrapping Apify and Decodo. Each owner-submitted URL is checked against robots.txt with GiGo's DNS-pinned public HTTPS client before it is forwarded to a third-party provider.
  - Disallowed URLs are skipped and checkpointed. A robots retrieval/parse failure fails closed and does not call the provider.
  - Tracks robots requests in run counters and reports a partial result when any URL was blocked.
  - External adapters receive only permitted URLs; Safe HTTP retains its own robots checks.
- `src/collection/actors.ts`: raises the bounded public-page actor deadline from 30s to 90s to accommodate the fixed Apify synchronous-run timeout. The worker renews its 120s job lease through heartbeat while running.
- New `tests/collection-robots-preflight.test.mjs`: verifies blocked URLs are never forwarded, all-blocked runs do not call providers, and failed robots checks fail closed.
- `tests/collection-apify.test.mjs`: tests origin restriction, response-size limit and cancellation signal.
- `tests/collection-decodo.test.mjs`: tests unsafe provenance, response-size limit and cancellation signal.
- `package.json`: adds `npm run build` as a non-deploying Wrangler bundle validation: `wrangler deploy --dry-run --outdir .wrangler/deploy`.
- `.github/workflows/ci.yml`: runs that Wrangler dry-run before SQL bundle parity and Node tests.
- `README.md`: documents `npm run build` as a dry-run only, not deployment.
- `docs/UNIVERSAL_COLLECTION_ENGINE.md` and `docs/PRODUCTION_READINESS.md`: document robots preflight, response caps, cancellation, the YouTube API compliance hold and source/live distinction.
- `memory.md` and `docs/NEXT_SESSION_HANDOFF.md`: this paired checkpoint update.

### Commit sequence

The code, tests and docs in this task were committed through these GitHub commits (abbreviated):
`fd3a58e`, `0358679`, `07f01c8`, `d8b3cea`, `b3cbf20`, `8e5fb0b`, `c7ad45a`, `2c048bd`, `26b12fb`, `b902b5b`, `2384b59`, `9f1d2e7`, `cfa9e81`, `0f9d435`, `cbdc20b`, `a7fd630`, `ebfe6b2`, `01c9fe9`, `04aeeee`. See GitHub commit history for exact full SHAs.

### Verification

At exact feature source head `04aeeee672734023471e496dfd41780a2d97f2bc`:
- Full GitHub Actions CI run `46358470309`: success.
- TypeScript/browser/collection test run `46358470175`: success.
- Two corresponding earlier branch/PR runs `46358462642` and `46358462653`: success.
- Full Node suite: **227 passed, 0 failed**.
- `npm run typecheck`: passed.
- `npm run build`: Wrangler 4.166.0 `wrangler deploy --dry-run --outdir .wrangler/deploy` passed. It built the Worker bundle but uploaded/deployed nothing.
- `npm run db:bundle:check`: passed; the one-file bundle matches 41 canonical migrations 0010–0050.
- Browser JavaScript syntax check and collection tests: passed.
- These CI checks are source/build validation, not live Worker, Supabase or provider integration tests.

### YouTube Data API compliance decision

- The registry lists `youtube_data_api` as an official API candidate, but there is no active YouTube adapter/actor and none was added in this task.
- Current Google quota documentation reports a separate `search.list` default bucket of 100 calls/day (1 quota per call) and 10,000 units/day for other methods by default; project allocations and quota rules can change. Check the owner's actual Google Cloud project before use.
- Google developer policies generally require non-authorized YouTube API data to be refreshed or deleted within 30 days and require privacy disclosures and a data deletion request path.
- Decision: do not enable YouTube lead discovery until GiGo has enforceable data retention/refresh and deletion controls, privacy disclosures, quota accounting and policy review. No unofficial scraping fallback.
- References: https://developers.google.com/youtube/data/determine_quota_cost and https://developers.google.com/youtube/terms/developer-policies.

### Current integration and live state

- Main remains `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`; feature head at this checkpoint is `04aeeee672734023471e496dfd41780a2d97f2bc`, 801 commits ahead and 6 behind, merge base `1152261abad6d2eadfd4530bd7cafda5dad801d3`.
- Existing PR #1 remains OPEN/DRAFT/unmerged, base main, head feature; last verified metadata 159 changed files, 21,497 additions, 209 deletions. PR body refreshed with build-first hold and current source/test checkpoint.
- Latest known Cloudflare Workers Builds preview status is still a failure on earlier code head `51eaf8a`, build ID `7141afc9-4747-49f4-bbc7-94326ed6328c`; no preview URL. The Cloudflare dashboard build log is not accessible through GitHub tools. The new Wrangler dry-run passed but does not prove Cloudflare preview deployment. Owner must inspect the dashboard log before the preview issue can be marked resolved.
- No live Supabase SQL, Cloudflare Worker secret, GitHub PAT, GitHub repository variable, provider activation, collection run, outreach, publishing or financial action occurred.
- Migrations 0049 and 0050 remain committed source only. The owner previously ran the older one-file bundle through 0048. Never rerun the updated one-file bundle; after review and explicit owner approval, apply standalone 0049 then 0050 once each and in order.
- PR #1 must remain open/draft. User explicitly said finish building first and wait before deployment. Do not merge, deploy (including previews), change Cloudflare settings, run live SQL or configure secrets without separate explicit authorization.

### Next engineering priorities

1. Investigate the Cloudflare Workers Builds failure from its dashboard log. Do not guess at the root cause; request the relevant log excerpt from the owner if dashboard access remains unavailable.
2. Build the YouTube API retention/refresh/deletion and privacy-policy controls before implementing any YouTube Data API actor.
3. Add authenticated end-to-end smoke tests against a safe staging/test Supabase project only after the owner authorizes use of test credentials; do not touch production DB from chat.
4. Evaluate PDF extraction/OCR as a separate bounded ingestion task; do not store/extract unsupported formats while claiming they are searchable.
5. Keep all external side effects disabled: no real outreach, email sending, social publishing, commerce actions or money movement.


### Paired handoff verification update — 2026-11-30

- Updated `docs/NEXT_SESSION_HANDOFF.md` in commit `e8adeafbf2b227a54f37beb304b02ccf70939474` with the complete collection safety/CI checkpoint, Cloudflare preview hold, current source/live state and next build priorities.
- Fetched and verified that handoff file after the commit; its source checkpoint is `04aeeee672734023471e496dfd41780a2d97f2bc` and its explicit next-task section preserves the user's build-first/no-deployment instruction.
- At the time of this verification, feature HEAD was `e8adeafbf2b227a54f37beb304b02ccf70939474`; PR #1 was OPEN/DRAFT/unmerged, 159 changed files, 21,575 additions, 209 deletions; main remained `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`.
- Four GitHub Actions checks for the docs-updated branch head were queued/in progress at fetch time. The preceding exact code head `04aeeee...` had all four checks green and the full 227/227 test suite. Recheck the exact latest HEAD's checks before any further integration or handoff claim.
- No deployment, main update, live SQL, secret or provider activation occurred.


### Follow-up robots-policy hardening and final CI checkpoint — 2026-11-30

- `scripts/collection-batch-worker.mjs`: external provider robots preflight now uses a dedicated parser that requires an explicit `User-agent: *` group. The exact crawler identity used by Apify/Decodo is not guaranteed to match GiGo's own user-agent, so a named-agent-only robots file cannot safely be treated as permission. Unsupported wildcard/end-anchor rules fail closed. The original Safe HTTP robots parser continues to evaluate GiGo's own user-agent.
- The preflight now limits checks to only the first `max_pages` requested URLs; it does not waste robots requests or mark URLs outside the requested page limit as blocked.
- `tests/collection-robots-preflight.test.mjs`: added wildcard-group behavior and page-limit tests. `docs/UNIVERSAL_COLLECTION_ENGINE.md` and `docs/PRODUCTION_READINESS.md` document this stricter policy.
- The first CI pass exposed a source regex escaping mistake (line splitting was matching literal backslashes instead of actual line breaks); the next pass exposed that the test fixture also used literal backslash-n sequences. Both were corrected in source commit `c3ab0e8` and test commit `01fc377`. This was a real test failure, not ignored; the latest exact source head is green.
- Exact source/test head: `01fc377a266691a67d40c39eee88bb12f509f0ef`.
- Full CI run `46359009819`: success — TypeScript, Wrangler dry-run, SQL bundle parity and **229 tests passed, 0 failed**.
- TypeScript/browser/collection run `46359009888`: success.
- Corresponding earlier checks `46359004885` and `46359004937`: success.
- Wrangler output reported 353.28 KiB uploaded bundle / 71.53 KiB gzip as a dry-run size estimate, then `--dry-run: exiting now`; nothing was uploaded or deployed.
- SQL bundle parity: 41 canonical migrations 0010–0050.

### Cloudflare preview status at latest source head

- Cloudflare Workers Builds preview for exact source head `01fc377a266691a67d40c39eee88bb12f509f0ef` failed. Build ID `7ae8ad5b-ec99-4596-957b-329ed712a5bc`; dashboard log: https://dash.cloudflare.com/b6de1b53e37fcd468e78440b22bbf113/workers/services/view/gigo-api/production/builds/7ae8ad5b-ec99-4596-957b-329ed712a5bc
- No preview URL was produced. The connected GitHub integration and public web access cannot read the private dashboard log. Owner must inspect it and provide the actual error excerpt; do not guess at the cause.
- This failure is separate from the successful Wrangler dry-run and GitHub CI. The feature branch remains not deployment-verified.

### Current state after the latest source checkpoint

- Main remains `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`; feature `01fc377a266691a67d40c39eee88bb12f509f0ef` was 812 commits ahead and 6 behind, merge base `1152261abad6d2eadfd4530bd7cafda5dad801d3`.
- PR #1 remains OPEN/DRAFT/unmerged, base main, head feature; 159 changed files, 21,654 additions, 209 deletions. PR body still needs a refresh to reflect the latest 229-test result and the exact Cloudflare preview failure ID.
- No live SQL, secret/token configuration, provider activation, collection execution, outreach, publishing, financial action, main update or deployment occurred.
- Migrations 0049 and 0050 remain source-only. User already applied old one-file bundle through 0048. Never rerun the updated bundle; after explicit owner approval apply only standalone 0049 then 0050 once each and in order.
- User instruction remains: finish building first; do not merge, deploy (including preview), run live SQL or configure secrets without separate authorization.


### Final handoff/PR sync — 2026-11-30

- Rewrote `docs/NEXT_SESSION_HANDOFF.md` in commit `68046fcf08f3a59f486bfb631df6970ebe79d44a` to reflect the exact green source/test checkpoint `01fc377a266691a67d40c39eee88bb12f509f0ef`, strict external robots policy, 229 passing tests, latest Cloudflare preview failure, unapplied migrations and next priorities.
- Refreshed PR #1 body at the same head with the strict robots policy, exact CI results and the latest Cloudflare build failure link. PR remains OPEN/DRAFT/unmerged.
- The handoff and PR both explicitly state: no merge, no preview/production deploy, no live SQL, no secret configuration, no provider activation or external side effects.
- Fetch and verify the paired files after this commit. New documentation commits will trigger fresh CI; the last exact source/test head `01fc377...` is green. If a later docs-only head is tested, record its check status separately.


### Final paired-doc CI confirmation — 2026-11-30

- Paired docs commit before this confirmation: `d53e232e9c03530e321581d1c8426ff643e71bf8`. All four GitHub Actions checks for that exact head completed successfully (runs `46359172883`, `46359172755`, `46359168244`, `46359168248`).
- Source/test checkpoint remains `01fc377a266691a67d40c39eee88bb12f509f0ef`: full Node suite 229/229; Wrangler dry-run and SQL bundle parity passed.
- Cloudflare Workers Builds for source head `01fc377...` failed (build `7ae8ad5b-ec99-4596-957b-329ed712a5bc`); this is not resolved by CI. Owner dashboard log excerpt is required.
- PR #1 remains OPEN/DRAFT/unmerged; main remains unchanged. No merge, deploy, live SQL, secrets, provider activation or external side effects occurred.


### Latest docs-head verification and Cloudflare preview — 2026-11-30

- Paired documentation/source branch head: `791d475c256658ab11d5ec4eca0300c15bdb605a`.
- Four GitHub Actions runs for that exact head all passed: `46359315603`, `46359315540`, `46359307192`, `46359307243`.
- The last source/test checkpoint remains `01fc377a266691a67d40c39eee88bb12f509f0ef`: 229/229 Node tests, Wrangler dry-run, SQL bundle parity, TypeScript and browser syntax all passed.
- Cloudflare Workers Builds preview for exact docs head `791d475c256658ab11d5ec4eca0300c15bdb605a` failed: build ID `36c90511-880e-4df6-8d46-bc917959a9e6`; no preview URL. Dashboard log: https://dash.cloudflare.com/b6de1b53e37fcd468e78440b22bbf113/workers/services/view/gigo-api/production/builds/36c90511-880e-4df6-8d46-bc917959a9e6. Owner must provide the actual log excerpt; do not guess.
- PR #1 body refreshed with this status. PR remains OPEN/DRAFT/unmerged, 159 files, 21,698 additions, 209 deletions.
- Main remains `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`. No merge, deployment, live SQL, secret/provider activation or external side effect occurred.


### Latest documentation checkpoint verification — 2026-11-30

- Exact paired-doc head `791d475c256658ab11d5ec4eca0300c15bdb605a` has four successful GitHub Actions checks: `46359428733`, `46359428740`, `46359422873`, `46359422872`. Wrangler dry-run, SQL bundle parity and full 229-test suite passed.
- Cloudflare Workers Builds preview for that exact head failed; build ID `36c90511-880e-4df6-8d46-bc917959a9e6`. No preview URL. The Cloudflare dashboard log remains inaccessible via GitHub integration; owner log excerpt required.
- PR #1 body refreshed to show this latest CI and preview state; remains OPEN/DRAFT/unmerged.
- No main update, merge, deployment, live SQL, secrets, provider activation or external side effects occurred.


## Operations audit-log integrity hardening — 2026-11-30

- Finding: the operation_events table was an audit ledger, but migration 0008 allowed authenticated owners to insert rows and handleOperationsResource exposed POST. This permitted client-authored/forged operational history. The Operations Centre UI only reads this resource; no UI workflow depends on owner-authored events.
- Implementation: authenticated API requests to POST/PATCH operation_events now return READ_ONLY_RESOURCE; GET remains owner-scoped. Migration 0049_operations_mutation_rpc_and_privileges.sql now drops operation_events_owner_insert, recreates the owner SELECT policy, revokes all table privileges from public/anon/authenticated/service_role, then grants authenticated SELECT and service_role SELECT/INSERT only. The trusted Worker can append events; clients cannot forge, update or delete them through granted privileges.
- Exact files: src/index.ts; supabase/migrations/0049_operations_mutation_rpc_and_privileges.sql; tests/operations-security.test.mjs; supabase/GIGO_ONE_FILE_SETUP.sql; scripts/build-supabase-bundle.mjs; docs/PRODUCTION_READINESS.md.
- Commit sequence: API first edit 75bd1bec2b3d6767dc9db1e7053fb0ee10f4a1b6; migration f1d2a7ef8ff8e4d3ce1dc522393502204e7db78c; tests f9e9eeeb1a05fc007827e022ac2fdcae744912d3; bundle bf9d3b56341c8afbf4f56e139c3392d57378c582; bundle-script output correction ef18e3b757ff435c7a910940d9ade6f417d61adf; production-readiness docs 7803e1b8549a6665830d4211639340438b026d45; API guard placement correction 4cee24f593db1d971a459a79ddb1c184fed1c1f3.
- Verification: fetched source verifies the guard is inside handleOperationsResource; the SQL bundle's embedded 0049 block exactly matches the canonical migration; tests cover API rejection, policy removal and role grants. The initial CI on intermediate commit 7803e1b failed typecheck because the first guard edit matched a different handler (TS2367 at src/index.ts:518); corrected in 4cee24f. Corrected-head Actions runs 46361203881 (GiGo checks) and 46361203885 (TypeScript typecheck) were in progress at the time of this update. Do not report the corrected head green until those exact runs finish successfully.
- Live/deployment state: migration 0049 remains unapplied in Supabase. The API guard is committed code, but direct PostgREST insertion remains possible against the existing database until migration 0049 is deliberately applied. The owner previously applied the old one-file bundle through 0048; never rerun the updated bundle. Apply standalone 0049 then 0050 only after review and explicit authorization. No live SQL, deploy, merge, secret changes, provider activation, collection run, outreach or financial action occurred. PR #1 remains open/draft.
- Next: verify corrected-head CI. Then request the actual Cloudflare Workers Builds failure excerpt for build 36c90511-880e-4df6-8d46-bc917959a9e6 (do not guess). Continue with YouTube Data API refresh/deletion/retention and privacy controls before any YouTube actor is implemented.


### SQL bundle parity correction — 2026-11-30

- Corrected the migration-0049 block in supabase/GIGO_ONE_FILE_SETUP.sql to preserve the canonical migration's exact trailing newline. The prior CI at 4cee24f failed the bundle equality test (one-byte newline mismatch); no SQL syntax or policy assertion failed. The embedded 0049 block now exactly matches the canonical migration content on fetch.
- Exact correction commit: f264457f8253d48de3ad6288aa0b583b796389ab.
- Corrected-head GitHub Actions: GiGo checks run 46361327663 and TypeScript typecheck run 46361327664 were in progress at this checkpoint. Await their completion; do not claim green yet.
- Current feature branch HEAD: f264457f8253d48de3ad6288aa0b583b796389ab. Migration 0049 remains unapplied; do not rerun the one-file bundle. PR #1 remains open/draft; no merge/deploy/live SQL or external side effect.


### Operations audit-log hardening — source CI result — 2026-11-30

- Exact implementation checkpoint f264457f8253d48de3ad6288aa0b583b796389ab passed GitHub Actions: GiGo checks run 46361327663 and TypeScript typecheck run 46361327664, both success.
- Verified steps: TypeScript typecheck PASS; Wrangler 4.166.0 deploy dry-run PASS (no upload/deploy); SQL bundle parity PASS for canonical migrations 0010-0050; browser JavaScript syntax PASS; full Node suite PASS, 230/230 (including the new operation-events audit-log regression test).
- Current feature branch HEAD is 00a4d14c8fc2df9159e643dcaa78d0067eac2723, a documentation-only paired handoff checkpoint. Its own Actions runs 46361383214 (GiGo checks) and 46361383364 (TypeScript typecheck) were still in progress when recorded; check those exact runs before reporting the documentation head green.
- Migration 0049 remains source-only/unapplied. The user previously applied the old setup bundle only through 0048. Never rerun the updated one-file bundle; standalone 0049 then 0050 require review and explicit authorization. PR #1 remains open/draft; main unchanged; no deployment or external side effects.

## Continuation recovery and provider onboarding — 2026-11-30

### Recovered task and current branch verification
- Recovered the previous chat's last unfinished task: diagnose the Cloudflare Workers Builds preview failure for build `36c90511-880e-4df6-8d46-bc917959a9e6`, associated with docs head `791d475c256658ab11d5ec4eca0300c15bdb605a`. The private Cloudflare dashboard build log is not accessible through the connected GitHub tools. The owner must provide the actual failing log excerpt or screenshot; do not guess the cause, rerun deployment, or claim resolved. An earlier source-head preview failure is also recorded for build `7ae8ad5b-ec99-4596-957b-329ed712a5bc` on source `01fc377a...`. The current feature head's Cloudflare preview result is not independently verified.
- Actual current branch HEAD fetched: `5d3d9436968681435cd5585c93d4467381a6ac01`; main remains `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`; comparison is 835 commits ahead / 6 behind. PR #1 remains OPEN/DRAFT/unmerged.
- Current-head GitHub Actions: GiGo checks run `46361423015` and TypeScript workflow run `46361423028` both completed successfully. Typecheck, Worker Wrangler dry-run, SQL bundle parity, browser JavaScript syntax and full Node tests passed; test summary `230 passed, 0 failed`. Wrangler was dry-run only; nothing deployed.
- Operations audit-log hardening is complete at source level and CI-green: authenticated API clients cannot POST/PATCH `operation_events`; authenticated reads remain owner-scoped; migration 0049 removes authenticated insert and grants only owner SELECT plus service-role SELECT/INSERT. Migration 0049 is still unapplied to the user's Supabase database. Migration 0050 is also unapplied. The existing database was previously brought through migration 0048; never rerun the updated one-file bundle.
- No merge, deploy, live SQL, provider health run, collection execution, outreach, publishing, commerce action or financial action occurred.

### Apify, Decodo and Decode — keep names distinct
- **Apify:** owner reports that an Apify API key was added to GiGo repository Actions secrets. The exact secret name is not independently visible; the existing workflow expects `APIFY_API_TOKEN`. Treat it as user-reported secret storage only, not as verified credential connectivity or provider activation. Apify adapter code exists in `src/collection/apify.ts`; official credential check is read-only `GET https://api.apify.com/v2/users/me`. An enabled owner quota and a per-run USD cap are required before collection execution.
- **Decodo (not Decode):** a working integration adapter already exists in `src/collection/decodo.ts`; expected GitHub Actions secret is `DECODO_API_KEY`. Its credential health check sends one usage-counted `/scrape` request to `https://data.decodo.com/v1/scrape` with probe URL `https://ip.decodo.com/json`, and reserves/consumes one request. Do not run it without explicit owner authorization.
- Decodo setup path: add repository Actions secret `DECODO_API_KEY`; sign into GiGo and open Research → Research Collection → Register Decodo (registration stores fixed metadata only, never the key); open Settings → Collection provider quotas, set a deliberate monthly request ceiling and enable/save only when authorized. The provider must then pass the manual GitHub Actions workflow `GiGo safe collection provider health check`. The health RPC is migration 0050; apply/review migrations 0049 then 0050 in order only with explicit authorization. The collection UI only offers healthy providers. Do not dispatch the health check or enable quota just because a key exists.
- **Decode (separate product name):** the user's earlier roadmap separately names a tool called Decode, alongside Apify and Decodo. No exact website/domain, API documentation, authentication scheme, pricing/free tier, card requirement or Nigeria availability has been supplied or verified. It remains an unverified research candidate, not the same thing as Decodo. Do not create a secret name, adapter or workflow until its exact product identity and official API docs are established.
- All providers remain subject to GiGo's public-HTTPS, robots preflight, provenance, response-size, cancellation, quotas and provider-terms restrictions. Never bypass logins, CAPTCHAs, access controls, platform rules or rate limits.

### Next actions
1. **Blocked on owner input:** obtain the actual Cloudflare build log excerpt for build `36c90511-880e-4df6-8d46-bc917959a9e6`; diagnose only from that evidence.
2. For Decodo, provide the owner the exact secret/setup instructions; wait for explicit authorization before quota enablement or health workflow (one request is consumed).
3. Ask for Decode's exact official website/API documentation before research can identify its real service and free-tier suitability.
4. After the Cloudflare issue is understood and build-first priority is met, implement YouTube Data API retention/refresh/deletion, privacy disclosure and quota controls before any YouTube actor.


### Documentation sync commit references — 2026-11-30

- `memory.md` recovery/provider note commit: `2fcc2bd4a8cce43c1d863abb812ffebed92e755d`.
- `docs/NEXT_SESSION_HANDOFF.md` recovery/provider note commit: `9553e7d2ea7bd675e312d86165cfc84c61d6edba`.
- `docs/WHOP_APIFY_INTEGRATION.md` provider credential clarification commit: `4d9351a400583c470c88dc05a70f2ff566b203bd`.
- All three files were fetched again and their expected updates verified. No GitHub Actions run/status was returned for the final documentation-only commit `4d9351a`; do not claim CI on that docs commit. The underlying source/test checkpoint `5d3d943` is CI-green (230/230).
- Fetch the actual branch HEAD before the next edit; do not assume the source checkpoint SHA is still the current ref.


## Assistant capability audit and daily notification architecture — 2026-11-30

### Exact source checkpoint
- Branch: `feat/universal-collection-engine`.
- Source/doc checkpoint at this paired handoff: `636af1ecd43d2691ee9fccbb97510184d51a6d15`.
- PR #1 remains OPEN, DRAFT, unmerged; do not merge or deploy.
- Main remains untouched by this task.

### Findings from GiGo's live Assistant transcript and source audit
- Registry and runtime initially disagreed: the registry advertised 53 entries, while the model runtime exposed 50 functions. Two available registry IDs were misnamed: `marketing.write_assets` vs actual `marketing_create_asset`, and `creative.generate_assets` vs actual `creative_create_brief`. The other three non-matching entries were correctly planned-only capabilities: `outreach.send`, `launch.publish`, and `commerce.manage_payments`.
- `conversations.create` was described as not yet callable even though `conversations_create` is exposed to the model and has an execution handler.
- After corrections, all 50 available registry entries map one-to-one to the 50 model-exposed runtime tools; every definition has an execution handler. The three external capabilities remain planned and not callable.
- Assistant system prompt was stale: it claimed HTML/CSV ingestion was not implemented and implied creative/customer support/analytics/learning tools were still in development. Corrected it to distinguish supported text/HTML/CSV extraction, stored-but-not-extracted PDFs, executable internal briefs/cases/analytics/learning, and unavailable external media generation/sending/publishing.
- Browser API wrapper previously surfaced the raw `Failed to fetch` TypeError. It now shows an actionable network/Worker availability message. This improves diagnosis but does not prove the underlying Cloudflare/network cause is fixed. A true root-cause diagnosis still needs Worker/Cloudflare logs and live request evidence.
- Conversation records and messages are persisted by the Assistant runtime; the current Assistant page does not automatically restore a prior conversation into the visible chat after a page reload. The tool-level conversation list/search functions exist. A proper conversation-history/restore UI and authenticated end-to-end recovery test remain future work.
- This was a source audit and registry consistency repair, not a complete authenticated live test of every tool against the user's Supabase project. Tool invocation, database RLS, real persistence and cleanup still require a controlled staging/test environment.

### Exact changes and commits
- `src/assistant/registry.ts`: correct marketing and creative capability IDs; correct conversation creation description. Commit `2057e560225df63c974699b04ce7eb24e5da0941`.
- `tests/assistant-tool-registry.test.mjs`: enforce unique registry IDs, exact parity between available capabilities and model-exposed runtime tools, a handler for every runtime tool, planned-only boundaries and conversation creation accuracy. Commits `a69066b97c91c4ddd787878f7fc22503afbbea4b`, `7506a7f830cc23dab09acf910e0891fd2c260d1f`, `b20d6afd205940a6c6c7f00ce544312f8f446020`.
- `tests/autonomy-policy.test.mjs`: update assertions to the corrected marketing/creative IDs. Commit `8db893f7ac373eb8b5bc4b1ecb45bdb3395b6021`.
- `src/assistant/runtime.ts`: correct system guidance for research document extraction and executable internal modules vs unavailable external delivery. Commit `9ed5254f83a416498e5b72ac952b9ef3c4d3634d`.
- `public/shared.js`: replace opaque browser network failures with actionable GiGo API connectivity guidance. Commit `637dd8cc95dc1e654b381fb2ca957156193a21bf`.
- `tests/shared-api-errors.test.mjs`: verify the browser wrapper reports a useful message for a fetch network failure. Commit `b38ecb27e436b92885f17bf04db46d820049969f`.
- `docs/DAILY_BRIEFING_VOICE_AND_WHATSAPP.md`: document current state, free-first push plan, WhatsApp restrictions/pricing, telephone call costs, safety requirements and implementation order. Commit `636af1ecd43d2691ee9fccbb97510184d51a6d15`.

### Verification
- First CI run after registry rename failed two old assertions in `tests/autonomy-policy.test.mjs`; the tests were corrected to the real capability names.
- Latest implementation commit `b20d6afd205940a6c6c7f00ce544312f8f446020`: GitHub Actions GiGo checks `46385427562` passed; TypeScript typecheck `46385427509` passed. Full Node suite: **235 passed, 0 failed**. TypeScript, browser JavaScript syntax, collection tests, Wrangler dry-run and SQL bundle parity passed. Wrangler used `--dry-run`; nothing was deployed.
- The paired documentation commit `636af1ecd43d2691ee9fccbb97510184d51a6d15` is later than the green source checkpoint; do not claim its docs-only commit has a separate CI run unless checked.

### Decodo connection status and constraints
- Decodo adapter exists at `src/collection/decodo.ts`; current GiGo actor uses the `/scrape` endpoint. The other Decodo `/search`, `/map`, and `/crawl` endpoints are not yet exposed as GiGo actors.
- Expected GitHub Actions secret: `DECODO_API_KEY`. Never paste it in chat, browser settings, Supabase rows or Git.
- Connection requires provider registration in Research → Research Collection, an enabled monthly quota policy, the owner-controlled pending security/health migrations and a successful manual health workflow. The health probe consumes one Decodo request. Secret presence/validity and provider health have not been verified.
- Current official Decodo product page advertises up to 10,000 free Web Data API requests / $5 free credit, no credit card; pricing also describes up to 5K crawls or 10K pages on the $0 tier. Re-check the account dashboard's actual allowance before enabling. Source: https://decodo.com/web-data-api
- Migrations 0049 and 0050 remain source-only/unapplied. The user previously applied the older setup bundle through 0048. Never rerun the consolidated SQL bundle. Do not apply 0049/0050 or run the billable health probe until the owner explicitly approves those live actions.

### Morning briefing, WhatsApp and call decisions
- Existing scheduler runs every minute and supports a `daily_briefing` durable job that reads tasks, approvals, recent jobs and operation events. Completed jobs currently produce only in-app notification events; no push, WhatsApp or telephone provider is active.
- The current Assistant voice UI uses browser microphone/speech synthesis while the page is open. It is not a real phone call or background wake-up.
- Recommended free-first order: idempotent daily briefing schedule → PWA/Web Push notification → optional WhatsApp text template → optional real telephone call via a paid provider.
- Meta's official Calling API excludes Nigerian (+234) business sender numbers from business-initiated WhatsApp calls. User-initiated calls are possible, but that is the owner calling GiGo, not GiGo calling the owner. Business-initiated calling also requires user permission and a valid payment method. Do not bypass the country restriction with unofficial clients.
- Meta proactive WhatsApp templates are charged per delivered message/category/recipient market. Non-template audio/service messages require an open 24-hour customer-service window; the monthly 1,000-message free tier is for service messages, not a blanket free allowance for scheduled proactive templates.
- Twilio lists Nigeria mobile outbound calling at approximately USD 0.2349/minute. A production phone-call integration therefore needs explicit owner budget approval and a monthly cap.
- Suggested timezone/time for a first draft: `Africa/Lagos`, 07:00; owner has not yet confirmed a preferred time. No phone number or WhatsApp destination has been collected or configured.
- Full architecture and official links: `docs/DAILY_BRIEFING_VOICE_AND_WHATSAPP.md`.

### Live / deployment state and next steps
- No Supabase SQL was applied; no Worker or GitHub secret was configured; no provider registered/activated; no Decodo request/health probe run; no WhatsApp message, push notification or phone call sent.
- PR #1 remains open/draft/unmerged. No main update or deployment.
- Next: finish runtime-level tests for the 50 tools in a safe staging harness; add conversation history restore UI and a diagnosable end-to-end recovery test; verify daily schedule idempotency and owner settings; implement Web Push; then prepare Decodo connection steps and wait for approval before live migrations/secret/provider health check. WhatsApp and telephony remain opt-in, cost-aware later phases.


## Assistant conversation restore UI and daily schedule clarification — 2026-11-30

- Latest source implementation checkpoint: `9d39f8ad12709da9af5a6575664eb51de1d11645`.
- Latest paired design clarification: `0dc66aadc51a61cb896d02bef6c2f06bb579956c`.
- Added a History button and saved-conversation panel to `public/assistant.html`; `public/assistant.js` loads owner-scoped conversations from `GET /api/v1/conversations` and restores message history from `GET /api/v1/messages?conversation_id=...`; `public/styles.css` styles the panel and selectable history rows.
- Added `tests/assistant-history-ui.test.mjs` to check the UI and authenticated API route wiring.
- CI at implementation SHA `9d39f8ad12709da9af5a6575664eb51de1d11645`: GiGo checks run `46385718693` passed; full Node suite **237 passed, 0 failed**. TypeScript typecheck run `46385718286` was in progress when checked; a separate typecheck run `46385710108` had succeeded. Recheck the final latest typecheck status before claiming both workflows green.
- No deployment or live Supabase test. The history panel is source/CI verified, not yet verified against the owner's live workspace.
- Existing Operations Centre UI already supports daily schedule creation: schedule_type=daily, time in 24-hour HH:MM, timezone Africa/Lagos. The owner can schedule a daily_briefing job now, subject to the Worker scheduler's server-only Supabase credential being configured. Completed jobs still only create in-app notification_events; no WhatsApp, push or phone-call sender exists.
- Updated `docs/DAILY_BRIEFING_VOICE_AND_WHATSAPP.md` to reflect that the daily schedule UI already exists. The new work is channel delivery, not a second scheduler UI.
- Next: recheck current CI, run end-to-end conversation restore against a safe test workspace, then build Web Push delivery and secure subscription settings. Continue the 50-tool runtime audit. Decodo adapter currently supports /scrape; provider activation remains blocked pending DECODO_API_KEY, owner quota, migrations 0049/0050 and a successful health probe.


## Collection runner branch selection and Nigeria voice-provider review — 2026-11-30

### Collection dispatch repair
- Added optional server-side Worker variable `GITHUB_COLLECTION_RUNNER_REF`; default remains `main`. It is validated against a safe branch-ref character/length policy and cannot be supplied by the browser or job payload.
- `src/collection/dispatch.ts`: optional runner ref and fail-closed validation. Commit `ae48512f44974bc54d73711b584b615abf07d94c`; explanatory comment corrected in `75576ce71c53dd0d156b9729073252e7c9da1024`.
- `src/index.ts`: Env variable and trusted server-side dispatch wiring. Commit `e7bee44a87aeadc9a7db9ce8d5fe341dfa7e6670`.
- `tests/collection-dispatch.test.mjs`: default-main behavior, feature ref, invalid-ref fallback. Commit `a6d4b2ba659de11c7170b4f16e269e1e7ba66d3a`.
- `tests/collection-dispatch-route.test.mjs`: verify env-only ref wiring. Commit `aa9ced600bd1f3ed2632b35eb03ea91636b41ec0`.
- `.env.example`: document the optional server-side token and ref variable. Commit `c22bb98c17418da25127db480ba7c43c9044ee74`, later comment clarification `c02acec64d43593260762034af9ada4f79f616ed`.
- `docs/UNIVERSAL_COLLECTION_ENGINE.md`: document dispatch ref and GitHub limitation. Commit `c3f7ae11e31f50720f8514a3fbaa344ce2e7e6f7`, corrected limitation `2723743062ca54d90c45f50a18428234c35f615f`.

### Critical GitHub workflow dispatch limitation (do not overstate the fix)
- `GITHUB_COLLECTION_RUNNER_REF` makes the target ref configurable after a workflow is dispatchable; it does NOT bypass GitHub's requirement that a `workflow_dispatch` workflow file exist on the repository default branch.
- `collection-batch.yml` and `collection-provider-health.yml` are feature-branch-only, not on `main`. Therefore the app's REST workflow dispatch cannot run them until the workflow file is integrated onto the default branch. No pre-merge live Decodo run is possible through that REST dispatch path.
- Keep PR #1 draft/unmerged. Continue pre-merge validation with CI and mocked adapter tests. Do not add workflow files to main or merge without explicit authorization.

### Verification after dispatch and conversation-history changes
- The attempt to add a dynamic integration test by importing `src/index.ts` in Node failed because the Worker module uses extensionless TypeScript imports (e.g. `./assistant/providers`) that Node's test resolver cannot load. This was a test-harness/module-resolution failure, not a TypeScript/build failure.
- Removed that incompatible dynamic-import test; retained static tests for History UI, API endpoints and authenticated owner-scoped resource wiring.
- At commit `4e30661e3e0d78b47fefec17e120fa0a8790965b`, GitHub Actions GiGo checks `46386462033` and TypeScript `46386462078` passed; **239 tests passed, 0 failed**. Typecheck, build, SQL bundle parity and Node tests passed. This checkpoint includes all functional changes above; later commits `75576ce`, `c02acec`, `2723743` only adjust comments/docs. No deployment.

### Nigeria voice provider review
- Twilio: official Nigeria mobile outbound price is USD 0.2349/min. It is the simplest currently verified path for a standard phone call but not free.
- Africa's Talking: official support page confirms Voice is available in Nigeria. Number acquisition requires a voice service request, KYC/contract and payment. The 2026 Nigeria rate card is a PDF not yet extracted/verified; treat it as a candidate pending exact rate and number fees.
- Plivo: its Nigeria pricing page lists USD 0.1630/min mobile, but the official Professional pay-as-you-go plan allows calling only to US/India; other destinations require Enterprise (minimum listed as USD 1,000/month). Exclude it as a practical no-budget Nigeria option.
- Meta WhatsApp Calling: business-initiated calls are unavailable from Nigerian (+234) business sender numbers. Do not design around an unsupported call path.
- Preferred sequence remains free PWA/Web Push first, WhatsApp Cloud API text template only if user has a business sender and accepts template fees, then a normal phone call via a verified Nigeria-capable provider if the user approves costs. First phone call should be a short one-way spoken briefing; interactive voice conversation is a later phase.
- Official sources and details: `docs/DAILY_BRIEFING_VOICE_AND_WHATSAPP.md`.

### Current activation state
- No `GITHUB_COLLECTION_RUNNER_REF`, `GITHUB_COLLECTION_DISPATCH_TOKEN`, `DECODO_API_KEY`, Plivo/Twilio/Africa's Talking credentials, VAPID keys, WhatsApp token, or destination phone number has been configured by this work.
- No migration 0049/0050/0051 applied, no provider registration/health check, no push subscription, WhatsApp message, or phone call sent.
- Existing Operations Centre already supports a daily schedule using a 24-hour time and timezone `Africa/Lagos`; the owner has not confirmed the desired morning time. Suggested 07:00 remains a proposal only.


## Single-owner always-on operating mode, Telegram and research exports — 2026-11-30

### Product decision and scope
- Owner reaffirmed GiGo is private for one owner only for this phase. No public signup, multi-tenant workspace, SaaS marketing, classes or events until the owner explicitly starts a future public-product phase.
- WhatsApp was deferred due recurring template/business costs. Telegram Bot API is the chosen first personal messaging channel. Normal one-to-one bot messaging is free subject to Telegram rate limits; no paid broadcasts, Stars or payments.
- GiGo should be event-driven and durable, not held awake by a browser, laptop, keep-alive ping or infinite process. The Worker cron is configured every minute, but actual execution requires a deployed Worker and server-only Supabase secret. Cron heartbeat/queued status is not proof of completed work.
- Partnership workflow may research, score, draft proposals and analyse counteroffers internally. It must not send messages, negotiate binding terms, sign, publish or commit the owner without exact-scope approval and permitted implementation. 50/50 net-revenue remains a draft starting point, not an accepted agreement. Financial execution remains prohibited.
- The Product Factory should generate partner-specific research-backed guides/courses/workbooks/templates in staged chapters, with source traceability, charts, diagrams, quality checks and export manifests. 40 pages is a possible target, not a padding quota.

### Product and assistant operating rules
- New blueprint: `docs/GIGO_PERSONAL_AUTONOMY_AND_PRODUCT_FACTORY.md` (commit `e825927769a58ba74e4cbf522147fe7f796711bf`; export status correction `647d1f837456174e6ca58fc95299691844e07105`).
- `src/assistant/runtime.ts` now tells the assistant the single-owner boundary, event-driven always-on model, truthfulness about queued/completed jobs, evidence standards, staged Product Factory quality and cross-channel history boundaries. Commit `b938d3f55c0c4554c61c9bd923db50410b6de98c`; corresponding test `5b7917eb2c67dac9b64e15d2c8e0e355c177730c`, assertion alignment `9a072776f680402699467a77561245085a482c72`.
- Daily briefing context now includes tasks, approvals, jobs, operation events, research runs, research opportunities, partner candidates, leads, products and offers. It is instructed to give three next actions and only call something new if timestamps support that. Business review now includes research opportunities and partner candidates and flags missing due-diligence evidence rather than inventing metrics. Commits `c3d188acb842d42f032b4c9917957dae16d3a70b`, `3ec4856560f39e9ddc9d964c1bd26a31db64c55c`; tests `0f2e23c51208981bb0844b9dcd5cf0819068a188`, `c8249d7726ee9e0aa835158a8de106b8ac23a39b`.

### Telegram implementation (source only; no real bot configured)
- `src/integrations/telegram.ts`: private-message parser, constant-time secret comparison, bounded Bot API sender, random 24-byte one-time pairing code + SHA-256, webhook setup, bot identity lookup and command registration. Commits `467fae78c8efc3a7e731510dda61b6a7e62ef003`, `9c76b58435eed3fb6142f51a5c1e210a0577139f`, `a4bdf826341675537297700dbe0dd58d64629c4c`, `c60868e972e3f711e29f24bf3e2ce7b61585a6a5`.
- `src/index.ts`: authenticated Settings endpoints for status/pair/disconnect and webhook setup; webhook validates Telegram's secret-token header, accepts private text chats only, binds both Telegram user ID and chat ID, consumes pairing tokens once, stores messages in shared owner conversation tables, retrieves keyword-matched prior conversation excerpts, and supports /start, /help, /status, /briefing, /research, /pause, /resume. Normal Telegram AI chat is text-only and does not yet expose the full website tool suite. Key route commits include `8b885dd0137776207d9110741a367ded29588ff3`, `0d66456a64f6782ec8a839ab08a4614e9fe23af6`, `f8864b9254d6246f031ee5a217c0cc97ff91e167`, `fbb2cd3e3cf7fa2c05f873348cb905a84c96c9d0`, `4f8470e8d137ada3cf5ae34915e75e517a0ddb61`, `769f295b291d0089cac2909150e400637a4785d4`, `48ca1b5d1d66447a74c2ff0ba936298d0bf42c3e`.
- `supabase/migrations/0051_telegram_owner_connection.sql`: private single-owner connection, one-time pairing hashes, webhook idempotency receipts and durable briefing delivery receipts; RLS enabled and direct anon/authenticated grants revoked. Commits `51a90e32640475373d8e500f3d634f25f0b6cd15`, `9e266ac8dd0df648064495dd880a8f7078e66537`, `f77febe354ad3eb3d3e52525660fd5f89d772493`.
- Daily briefing delivery is queued once per completed briefing, processed on scheduled Worker cycles, retries with backoff up to five attempts, and exposes recent delivery status in Settings. Telegram Bot API does not provide exactly-once delivery; a rare response-accepted/receipt-write failure can result in a duplicate retry.
- Settings UI: `public/settings.html`, `public/settings.js` adds webhook setup, one-time pairing, connection status, disconnect and delivery history. Commits `36559e7b000b6363a425999135c4eb0493e39f33`, `995430466728969e34b5f795beaaaa6f94b86f83`, `0f4f9b470382489e4145f5f491dd8c1ede8baa62`, `72e4890b5a1051639808b97e66819ff780d03ca9`, `1ad912ee0a3298ae49b917f501f9560c5da8b080`, `416c917cdb14b3d8bec98b591893d8fe01815b98`.
- `.env.example` documents `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` and optional bot username; secrets must remain in Cloudflare Worker secrets. Commit `429b354efd5694909c47f760fa9ff8bf97c8e690`.
- Documentation: `docs/TELEGRAM_BOT_SETUP.md` commit `d163c65906adf0ecef84d9ebcfe02ccd41dd34aa`; daily briefing channel priority updated in `docs/DAILY_BRIEFING_VOICE_AND_WHATSAPP.md` commit `2c91c3a1922cb03f2c812a25fc5647e3e9afcace`; README links commit `be56597447622a7c1ff0ee43f41fa39310d07c22`.
- Telegram tests: `tests/telegram.test.mjs`, `tests/telegram-routes.test.mjs`; commits `7a7def449cad013d431322d267bcb3300b728af4`, `c869b3732f5c65331d61a8047c57f292bc7a9539`, `39d052bb3ea57bc35a754c7006fa5da62a2c1f05`, `86688a757625b0f7ee6a437b07dfbd2c7c3fe9bd`, `950e2287d8ccf3d267641e29d8aa3715c7b84243`.

### Research report export
- `public/research.html` and `public/research.js` now expose Markdown, JSON, CSV and print-ready HTML/PDF workflow exports. JSON includes full evidence report; CSV includes sources/claims/opportunities and protects spreadsheet formula injection; print report includes source register, claims, exact passages, opportunities, verification notice and SVG/CSS status charts. Browser print dialog is used to Save as PDF; this is not a server-side PDF renderer.
- Commits: `aa750e316961a1ffdb66e251109b4b2d7c522bc2`, `48e9caab947fa4703bd7e0e75e06ea26de2b1954`, `39a1d9a6dc71b6ffaf52c858f17cbd499226e116`; tests `c65c6dff6172a193c7bc555c5a73c80fbea7209a`, `85d307c74f8cd9fabce7887769138ff74fdf08fd`.
- This is an evidence report export, not the full partner-specific sellable product pack. Long-form staged chapter generation, original illustrations and a server-side PDF/DOCX renderer remain unfinished.

### SQL bundle and Decodo migration correction
- Migration 0051 added to canonical SQL bundle. `scripts/build-supabase-bundle.mjs` and `tests/supabase-one-file-bundle.test.mjs` now expect 42 canonical migrations 0010–0051. Builder/test commits `c293f6ea30da3f0f71a8cecdca821185e2d8dba2`, `cd5088501835d2cdf9461af2951a2dd5c2687908`.
- Fixed an existing malformed wrapper header embedded in canonical `supabase/migrations/0046_decodo_web_data_api.sql`; regenerated the corresponding bundle block and removed a duplicate/empty 0046 block. Migration fix `32de6aa504c1d04f9118abd990ebe68975fc36d9`; final bundle correction `91853041156a1e2022e91e24adb7a0af18aebbc4`. Migration 0046 is now embedded exactly once.
- Bundle `supabase/GIGO_ONE_FILE_SETUP.sql` contains migrations 0010–0051 but is historical bootstrap only. Existing DB already has 0010–0048 applied; do not rerun the bundle. After schema check and explicit approval, apply standalone 0049, 0050, 0051 once each in order.

### Verification and live state
- Verified source/test checkpoint `c8249d7726ee9e0aa835158a8de106b8ac23a39b`: GitHub Actions GiGo checks run `46399665540` succeeded; TypeScript run `46399665567` succeeded; **257 tests passed, 0 failed**, TypeScript typecheck, Wrangler dry-run build and SQL bundle parity passed.
- At checkpoint `48ca1b5d1d66447a74c2ff0ba936298d0bf42c3e`, GitHub Actions typecheck run `46399856766` and GiGo checks run `46399856992` also passed; **257 tests passed, 0 failed**. Recheck final newest run after subsequent docs/Settings changes.
- PR #1 remains open, draft and unmerged. Branch comparison last checked: feature 928 commits ahead and 6 behind main; main SHA `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`.
- No Worker deployment, live Supabase migration, Telegram token, webhook, Telegram message, daily schedule activation or provider activation occurred. Migration 0049/0050/0051 remain unapplied. No BotFather token, webhook secret, Telegram user/chat ID or Decodo key was configured.
- No phone calls or WhatsApp integration. Telegram voice-note transcription and voice replies are not implemented. Browser speech/microphone controls only work while the Assistant page is open.
- Collection GitHub workflow dispatch still has the default-branch requirement: feature-only workflows are not dispatchable until the workflow file is integrated onto GitHub's default branch. Do not merge or modify main without explicit approval.

### Next tasks
1. Verify latest CI and PR head after final docs/Settings updates.
2. Continue Product Factory implementation: staged product blueprint/chapter persistence, owner approval gates, exportable PDF/DOCX/CSV/JSON package and chart/illustration asset pipeline; do not claim 40-page product generation until files are created and quality-checked.
3. Complete Telegram end-to-end after approval/deployment: BotFather token and webhook secret in Worker secrets, apply 0049→0050→0051, deploy only after owner approval, pair from Settings, create a daily_briefing schedule, and test delivery/retry/unpair.
4. Extend Telegram to the full website tool suite only after shared owner-scoped runtime and tool-action audit; voice notes/audio replies later.
5. Then activate Decodo after migration/provider registration, owner quota, credential verification and default-branch workflow integration. Do not run billable health probes without explicit approval.
6. Keep PR #1 draft/unmerged; no deployment, live SQL, secret changes, real outreach or financial actions without explicit authorization.


### Final paired-documentation verification — 2026-11-30
- Handoff update commit: 41eec8cc0a25bb8404bc24cd0fdfda0c40e42a95.
- At that exact branch head, GiGo checks run 46400117442 and TypeScript typecheck run 46400117389 both succeeded. The workflow ran npm run typecheck, npm run build, npm run db:bundle:check and npm test; **257 tests passed, 0 failed**.
- Current branch head before this memory append: 41eec8cc0a25bb8404bc24cd0fdfda0c40e42a95. This is a docs-only memory append; all functional source was already verified at 48ca1b5d1d66447a74c2ff0ba936298d0bf42c3e.


## Owner integration update — Telegram bot and Decode credential obtained (2026-11-30)

- Owner reports creating the Telegram bot through BotFather and securely saving its API token. Owner also reports obtaining an API key for a separate product referred to as “Decode”. Neither credential has been shared in chat or configured in GitHub/Cloudflare; no secret values are stored in this repository.
- Telegram implementation is present on the feature branch, but it remains inactive: Worker secrets `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` are not configured; migration 0051 is unapplied; feature branch is not deployed; webhook is not registered; bot is not paired; no Telegram message has been sent.
- Decodo is a distinct existing adapter (`src/collection/decodo.ts`) and its collection runner expects GitHub Actions secret `DECODO_API_KEY`. The Decode product/API identity remains unverified; do not assume its key is interchangeable with Decodo or create a secret name/adapter until the owner supplies its official product URL or API documentation.
- GitHub Actions collection workflows also require existing `SUPABASE_URL` and `SUPABASE_SECRET_KEY` repository secrets, and optionally `APIFY_API_TOKEN`; values/configuration cannot be verified through repository source. The Decodo health probe consumes a provider request and depends on migration 0050/provider registration; do not dispatch it without explicit approval.
- Exact inspected branch head: `693e936c86f89ea6893df53776b2ac7546df3fcd`. PR #1 remains open/draft/unmerged. Current-head GiGo checks run `46400291916` and TypeScript run `46400292218` both succeeded; latest suite at this checkpoint reported 257/257 tests. No deployment, live SQL, secret configuration or provider activation occurred.
- Next: owner configures Telegram secrets in Cloudflare Worker secrets and Decodo credential as GitHub Actions repository secret (if the supplied credential is for Decodo); obtain Decode's exact official URL/docs before integration. Then resolve the recorded Cloudflare preview failure, obtain explicit approval for standalone migrations 0049→0050→0051 and deployment, pair/test Telegram, and only later run a bounded provider health check after quota/approval.


## 2026-11-30 — Telegram credential clarification

- Reviewed `docs/TELEGRAM_BOT_SETUP.md`, `docs/NEXT_SESSION_HANDOFF.md`, `memory.md`, and the Telegram integration source. The value BotFather returns immediately after `/newbot` is the actual `TELEGRAM_BOT_TOKEN`; the owner does not need to request another token if that value is safely saved.
- A Telegram webhook secret is a separate random value generated by the owner (recommended 32–64 characters; only A–Z, a–z, 0–9, underscore and hyphen). It is not issued by BotFather and must not reuse the bot token. Configure both only as Cloudflare Worker secrets named `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET`; never paste either into chat, source, browser code or GitHub Actions.
- If the BotFather token is lost, retrieve/regenerate through @BotFather; regeneration invalidates the old token, so do not rotate a working token unnecessarily. The token format includes a colon; a webhook secret does not.
- No credentials were supplied to ChatGPT or configured. Telegram remains inactive until the required migrations 0049→0050→0051 are separately reviewed/approved, the feature is deployed with explicit owner authorization, webhook is registered and owner pairing is completed.
- “Decode” remains an unverified product name distinct from the implemented Decodo adapter. Do not add its key as `DECODO_API_KEY` unless the owner confirms it is the Decodo credential with the official product/API URL.
- This was a documentation/credential clarification only; no application source, schema, secrets, deployment, live messaging or external actions changed.


## 2026-11-30 — Cloudflare Worker Preview configuration

- User approved applying the no-cost Preview configuration fix after reviewing alternatives. Current branch parent before this task: `bc1d9a69a63f2640ff2e2781920b156588068e3a`.
- Changed only `wrangler.toml` in source commit `5be4cbf46dfbbde6bba7956fb4f26cc784afb7ca`: added top-level `previews = {}` plus comments explaining that Preview intentionally receives no production secrets or storage bindings. Cloudflare's current official Preview configuration documentation explicitly permits an empty `previews` block.
- Deliberately did **not** add a Preview R2 bucket, reuse the production R2 bucket, copy production secrets/variables, or set Preview `ALLOWED_ORIGINS`. Production `[vars]`, production `[[r2_buckets]]` binding `RESEARCH_FILES`, assets and cron configuration remain unchanged.
- Inspected `src/index.ts` at the pre-change branch head: research document upload returns `PRIVATE_STORAGE_NOT_CONFIGURED` when `RESEARCH_FILES` is absent; document extraction also checks the binding before use. CORS allow-list parsing filters empty values; same-origin website/API traffic does not require a cross-origin allow-origin grant. Telegram webhook setup intentionally requires an HTTPS origin from `ALLOWED_ORIGINS`, so Telegram webhook setup is not expected to work in the isolated Preview without a separately configured Preview origin/secrets.
- Preview is intentionally isolated and therefore does not inherit production Supabase credentials, Telegram secrets or other secrets. Static assets and non-secret routes can be previewed; database-backed features need explicitly configured Preview credentials/resources before they can operate. Do not copy production credentials into a public Preview as a shortcut.
- Verification at time of this entry: exact Wrangler TOML structure matches Cloudflare's documented `previews = {}` syntax. No local Wrangler command was run and no CI result for the new commit was yet available at the time of this update. Cloudflare Workers Builds may automatically run its configured Preview pipeline after the branch push; its result/URL is not yet verified. No production `wrangler deploy`, live Supabase SQL, migration, secret mutation, PR merge or main-branch update was performed.
- PR #1 remains OPEN, DRAFT and UNMERGED. Keep it that way until the user explicitly authorizes integration. The user's later report that migrations 0049–0051 and Telegram/Decode secrets were completed is owner-reported and not independently verified in this task; earlier stale handoff statements saying those items were unapplied must be rechecked before any subsequent integration work.
- Next: inspect the new commit's GitHub Actions results and Cloudflare Workers Builds result. If Preview still fails, obtain the exact new Cloudflare build log and diagnose it; do not add paid resources or change production settings. After Preview succeeds, continue build-first work without merging/deploying production.


### Verification update — 2026-11-30

- GitHub Actions for configuration commit `5be4cbf46dfbbde6bba7956fb4f26cc784afb7ca` completed successfully: GiGo checks run `46485117264` and TypeScript typecheck run `46485116310`.
- GiGo checks completed `npm run typecheck`, `npm run build` (Wrangler 4.166.0 dry-run; output explicitly reported `--dry-run: exiting now.`), `npm run db:bundle:check`, and `npm test`. Test log summary: **257 tests, 257 passed, 0 failed**.
- TypeScript workflow also passed typecheck, browser JavaScript syntax check and collection engine tests.
- These are GitHub Actions/local-build validations only. They do not validate the remote Cloudflare Workers Builds Preview command or create proof of a Preview URL. Cloudflare's separate Preview build result remains unverified; obtain the latest Cloudflare build result/log before claiming the original preview issue is resolved.
- Paired documentation update commit `153f1f6e6d22321fd02a9ccd19b8a6f4b5732f9e` records the change in `memory.md` and `docs/NEXT_SESSION_HANDOFF.md`. No application or SQL changes were made by that docs commit.


## Production deployment safety correction — 2026-11-30

- Owner confirmed the Cloudflare feature-branch Preview URL loads. Cloudflare's PR comment records both build and deployment success at 2026-11-30 18:32:14 UTC for commit `c27bbd11ea6c13e6abc83388243fed5d43f9bc38`.
- Reviewed PR #1: open, draft, unmerged; 172 changed files; 23,882 additions; 221 deletions; feature branch head `c27bbd11ea6c13e6abc83388243fed5d43f9bc38`. GitHub Actions for that exact head passed: GiGo checks run `46485287097` and TypeScript run `46485287052`; the GiGo checks job completed typecheck, build dry-run, SQL bundle parity check and tests successfully.
- The Production build log from `main` commit `ba60259` showed no `RESEARCH_FILES` binding. Personal-context retrieval confirms there is no evidence the bucket `gigo-research-private` was ever created; the owner previously encountered a payment-method requirement and is maintaining a zero-budget constraint.
- To prevent the production deploy from referencing an unprovisioned Cloudflare R2 resource, removed the `[[r2_buckets]]` binding from feature-branch `wrangler.toml`. The Worker already checks for missing `env.RESEARCH_FILES` and returns `PRIVATE_STORAGE_NOT_CONFIGURED` for upload/extraction, so those optional document-storage functions remain safely disabled while the rest of GiGo can deploy.
- Updated `docs/PRODUCTION_READINESS.md` to describe R2 as optional/unprovisioned, note that upload/extraction remain disabled, include migration 0051, and distinguish owner-reported migrations 0049–0051 from independently verified database state.
- Added a regression test proving production config has no unprovisioned R2 binding and document routes fail closed without it.
- Owner reported on 2026-11-30 that migrations 0049–0051 were completed and Telegram secrets were configured in Cloudflare; this remains owner-reported and was not independently verified through Supabase/Cloudflare account APIs. Do not repeat SQL or expose secrets.
- Main has six commits beyond the common ancestor, including an explicit commit reverting the Operations Centre security migration from main. PR merge must preserve latest main history and re-evaluate the merge base; do not force-push.
- No production deploy, merge, live SQL, secret changes, Telegram webhook registration/pairing, external collection run, outreach or financial action was performed in this task.
- Next: run CI on this exact updated feature head, verify Cloudflare Preview auto-deploys, then merge PR #1 with an expected-head guard only if CI and Preview succeed. Confirm Production deployment and health after Cloudflare's automatic main-branch deployment.


## Private Supabase Storage replacement for R2 — 2026-11-30

- Owner asked for a no-card alternative after repeated Cloudflare R2 card failures, and requested code committed to main.
- Reviewed main at `975675275ab841b540cf6df27521986b2629220f`, current Worker document handlers, migration 0044, tests and SQL bundle generator.
- Replaced R2 object upload/download/delete with Supabase Storage REST calls using the authenticated owner's Supabase JWT and publishable/anon key. No service-role credential is sent to Storage; no Cloudflare R2 binding is required.
- Added migration 0052 to create/update private bucket `gigo-research-private`, enforce 5 MiB maximum and supported MIME types, and scope object select/insert/delete policies to the authenticated user's first folder segment.
- Existing metadata owner/run RLS and integrity trigger remain unchanged. Worker still verifies file signature, type, size, SHA-256 and extraction integrity; cleanup uses Storage delete if metadata save fails.
- Updated tests, bundle generator, consolidated SQL bundle and readiness docs. Migration 0052 is not yet applied live; owner must verify 0051 then apply 0052 exactly once. Do not rerun historical bootstrap SQL.
- Supabase Storage quota is governed by the existing project's plan/usage. This avoids Cloudflare's card requirement but does not bypass Supabase quotas.
- Initial CI review found outdated assertions still referring to R2 SDK method names; corrected those test expectations in follow-up commit. No live SQL, secrets, upload or deployment action was performed.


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


## 2026-12-01 — Repair research page document controls

- Owner reported that research document upload still failed and asked for the buttons to be checked and the exact upload location to be clarified.
- Verified latest main at 18417592cfff99c8042f6d38c892332b4eedb9bf. Inspection found a frontend event-wiring defect in public/research.js: the research-brief submit handler was left open after an await, and the code that completed it was misplaced after the passage/claim handlers. This caused the passage, claim, upload, download, delete and extraction listeners to be registered only after submitting a new research brief, instead of at page load. The JS remained syntactically valid, so the existing syntax check did not catch this behavior.
- On branch fix/research-document-upload-ui, repaired the research-brief submit handler and restored page-load registration of all subsequent controls. Added an explicit Android file-picker path and selected-brief instruction; the upload button now identifies the selected brief, validates the 5 MiB limit client-side, and reports a clear message if no research brief or file is selected.
- Improved upload failure diagnostics: the API now distinguishes missing live Supabase Storage configuration from an upstream Supabase Storage rejection and exposes the safe HTTP status code, while retaining cleanup of unregistered objects.
- Added regression tests asserting handler placement, the upload destination instructions, all document controls and actionable Storage errors.
- Changed files: public/research.js, public/research.html, src/index.ts, tests/research-documents.test.mjs, memory.md, docs/NEXT_SESSION_HANDOFF.md.
- No migration rerun, SQL execution, secret access/change, merge or deployment performed. Migrations 0052 and 0053 remain owner-confirmed applied; do not rerun them.
- Verification is pending PR CI. The live Worker deployment and authenticated upload/download/delete smoke test remain unverified.
- Exact upload route for the owner: sign in to GiGo → Research → scroll to “Your research briefs” → tap an existing brief to open it → scroll within that selected brief to “Private research documents” → tap “Choose file from your device” → Android picker → Downloads/Documents/device storage → select one file up to 5 MiB → tap “Upload to selected research brief”. The file must be attached to a selected research brief; it is not uploaded from the AI Assistant, GitHub or Supabase dashboard.
- Next: open a draft PR, wait for CI, fix any failures, then merge only after green checks and owner approval. After deployment, repeat the authenticated PDF upload/download/delete test and capture any safe error code if it still fails.


- PR #6 first CI attempt: typecheck, Wrangler build, SQL bundle parity and browser JavaScript syntax all passed; one new regression assertion failed because its regular-expression assertion was over-escaped. The failure is in the test assertion, not the application code. Replacing it with a direct source-string assertion; rerun CI before merge.


## 2026-12-01 — Research upload control repair verification update

- Corrected the over-escaped regression assertion that caused the first PR CI run to fail. The application code had already passed typecheck, Wrangler dry-run build, SQL bundle parity and browser JavaScript syntax validation.
- Latest code/test commit before this documentation update: 2b8eb5224071998863bfc5e8cca37559e1201dd1.
- GitHub Actions GiGo checks run 46707661888 passed: typecheck, Wrangler dry-run build, SQL bundle parity and all 264 tests (264 passed, 0 failed).
- The separate browser/typecheck workflow run 46707662129 was still in progress at the last check, stalled at dependency installation; its final result remains unverified.
- PR #6 remains open and draft, not merged. No Cloudflare deployment, SQL execution, migration rerun or secret change. Live authenticated upload/download/delete is not yet verified.
- Next: verify the remaining workflow and current PR head checks. Do not merge or deploy without explicit owner instruction. After deployment, ask owner to follow the Android path recorded above and test one small PDF.


## 2026-12-01 — Research document controls repair merged

- PR #6, “Fix research document upload controls and Android file selection,” was marked ready and successfully squash-merged into `main`.
- Merge commit / verified `main` HEAD: `3ba26976f498a17a1587366efc2e88529eda97e8`. GitHub reports PR #6 closed and merged at 2026-12-01 18:02:23 UTC. PR: https://github.com/StanLeeSTT/GiGo/pull/6.
- The merged change set contains six files: `public/research.js`, `public/research.html`, `src/index.ts`, `tests/research-documents.test.mjs`, `memory.md`, and `docs/NEXT_SESSION_HANDOFF.md`.
- Verified PR-head CI before merge: GiGo checks run `46707888188` passed, including typecheck, Wrangler dry-run build, SQL bundle parity and full tests (264/264). TypeScript/browser checks run `46707888389` passed. Cloudflare Workers Builds PR preview check also succeeded on PR head `0800739019e0dd78c953919c524c738e7c916e4d`; this is a preview build, not proof of production deployment.
- Merge commit is present on `main`. At the time of this entry, no post-merge production check run had yet appeared for merge SHA `3ba26976f498a17a1587366efc2e88529eda97e8`. Confirm Cloudflare production build/deployment separately before claiming the fix is live.
- No migrations or secrets changed. Migrations 0052 and 0053 remain owner-confirmed applied; do not rerun them.
- Next: verify the Cloudflare Workers Builds production deployment for merge SHA `3ba26976f498a17a1587366efc2e88529eda97e8`; then owner performs authenticated Android upload/download/delete smoke test with a small non-sensitive PDF. Upload path: Research → Your research briefs → select an existing brief → Private research documents → Choose file from your device → Downloads/Documents/device storage → Upload to selected research brief. 5 MiB maximum; extraction supports TXT/HTML/CSV only.


## 2026-12-04 — Full project-state and code-readiness audit

- Re-read prior GiGo context and inspected repository metadata, branches, PRs, current main commits, source files, migration list, main CI jobs and test logs.
- Current verified main HEAD: `73dc8813244cca947d74d21a0822a4eb03f3ef65`. PR #1 and PR #6 are merged. GitHub returned no open PRs. Do not treat old divergent feature branches as pending PR work or merge them wholesale.
- Latest inspected main CI run: `46710194100`, completed successfully. Steps passed: TypeScript typecheck, Wrangler dry-run build, migration bundle parity, full test suite. Test summary: 264 passed, 0 failed.
- Research upload control regression was fixed in PR #6: event listeners for document upload/download/delete/extraction now register at page initialization. Tests cover event placement and safe Storage error reporting.
- Owner confirmed migrations `0052` and `0053` were applied. Owner previously reported `0049`–`0051` applied. No direct Supabase introspection occurred in this audit; do not rerun `0052` or `0053`.
- Migration inventory on main ends at `0053_allow_all_research_file_types.sql`; SQL bundle parity test covers canonical migrations `0010`–`0053`.
- Confirmed extraction boundary in `src/research/extract.ts` and `src/research/ingest.ts`: TXT, HTML and CSV are extractable; PDF and binary formats fail closed. Arbitrary upload means private storage/download, not universal parsing. PDF text extraction/OCR remains a known gap.
- Main CI's Wrangler command is `wrangler deploy --dry-run`; it does not deploy. Production Worker deployment, live Supabase state and authenticated end-to-end upload/download/delete remain unverified.
- Documentation correction branch: `chore/dec-2026-project-audit`. Files updated: `README.md`, `docs/PRODUCTION_READINESS.md`, `docs/NEXT_SESSION_HANDOFF.md`, and this `memory.md`. CI must be checked after these documentation commits.
- Next: verify Cloudflare Workers Builds production deployment for main HEAD `73dc8813`. Then owner tests a harmless small file through Research → Your research briefs → select an existing brief → Private research documents → Choose file from your device → Downloads/Documents/device storage → Upload to selected research brief; verify upload, download and delete. Do not rerun migrations `0052` or `0053`. Once live storage is verified, resume the deferred image-generation side-hustle workflow. PDF text extraction/OCR should be scoped as a separate bounded engineering task.


## Documentation audit commit ledger — 2026-12-04

- `README.md`: migration bundle and existing-project status corrected — commit `346a568db86c476b71e2a4a7d7616e4a1a0929a2`.
- `docs/PRODUCTION_READINESS.md`: main/PR/CI state, migration 0052/0053 and PDF extraction boundary corrected — commit `c77d35735e2fca92e02d46433f3a75eaacd36623`.
- `docs/NEXT_SESSION_HANDOFF.md`: stale PR #1/draft and branch instructions replaced; current next steps recorded — commits `a60408175cbbcafd1cd4991779a5d95c22f6811f` and `5c5b5374187ded7c94135b6bf558a8b180ad5dd0`.
- `memory.md`: full prior project history preserved; current summary and audit entry recorded — commits `0585ebd9e5c170df21fc19f765af819526b31e05` and `be0d12a9941ea9d7a892e547aadceabba53a15dd`. A follow-up memory commit records this ledger.
- These changes are documentation-only. No application source, migrations, secrets, live database or deployment were changed. The audit branch is six commits ahead of main and has no code changes. No CI checks were triggered for the documentation-only branch at time of writing; the previously inspected main CI remains the only verified build/test result.


## PR #7 — Documentation reconciliation (2026-12-04)

- Opened draft PR #7: https://github.com/StanLeeSTT/GiGo/pull/7, base `main`, head `chore/dec-2026-project-audit`.
- Head before this memory update: `c8e4881c657d8025d9e692fc168a5b615eb30579`; seven commits, four documentation files changed. PR is mergeable and remains draft.
- PR CI runs `47402933087` (GiGo checks) and `47402933120` (TypeScript typecheck) were in progress when last inspected. Do not call PR #7 verified until both finish successfully on its final head.
- PR #7 contains documentation only; no application code or migrations. Do not merge automatically. Review final CI and merge only when the owner is ready.


## 2026-12-04 — Android research upload feedback and timeout repair

- Owner reported selecting `gigo-upload-test.txt` and tapping Upload left the button visually active/dimmed with no clear confirmation; page still showed “No private documents uploaded yet.”
- Starting main HEAD for this repair branch: `bacf23546323cbbd3c14267b28397fb768ee657c` (includes merged PR #7 project-state and migration documentation).
- Inspected current upload form/client/API route and full project memory. Client previously disabled the button while awaiting API with no browser-side timeout; progress/errors were written only to page-level `#research-status`, far from the upload control on a long mobile page. Worker Storage timeout is 20 seconds and DB request timeout 10 seconds; live Storage response was not verified.
- Updated `public/research.html`: added accessible local `#research-document-status` live region below the upload button.
- Updated `public/research.js`: reusable `loadResearchDocuments()`; 60-second browser-side abort limit; visible local progress/result; on interrupted/failed response refresh private document list and reconcile by filename and byte size before reporting failure.
- Updated `tests/research-documents.test.mjs`: regression assertions for local feedback, timeout and post-timeout reconciliation.
- Original PR #8 implementation commits: `d293b5bd989e7b3694bd2c3d45caab8dfca9de6b`, `15ce167cbdbc36791844944fa61642357a0d1678`, `7cad42f7a7685d3a1117d5846fac2a0e5f544b15`. PR #8 conflicted with newly merged PR #7 due shared memory history; this clean branch reapplies only the three app/test files on top of current main and preserves the current main memory history.
- No migrations, database changes, secrets, external contact or deployment. Migrations 0052/0053 remain owner-confirmed applied; do not rerun. Wrangler dry-run is not production deployment proof.
- Next: run CI on this clean branch, open/merge PR only after checks pass, verify Cloudflare production deployment, then owner repeats TXT upload and verifies download/delete.


## 2026-12-04 — Upload repair merged and CI verified

- PR #7 documentation reconciliation merged by squash as `bacf23546323cbbd3c14267b28397fb768ee657c`.
- PR #8 was closed unmerged because its branch conflicted with the newly merged PR #7 memory history. Its implementation was reapplied cleanly on top of the updated main branch in PR #9.
- PR #9 `Fix mobile research upload confirmation and stalled requests` merged by squash as `c6f0be7eb4d5af294b33e58ca3bd0f3991fe24d1`. Main HEAD verified at this commit.
- PR #9 CI: TypeScript typecheck run `47411810516` succeeded; GiGo checks PR run `47411810398` succeeded. Post-merge main GiGo checks run `47411942673` completed successfully.
- Changed application files: `public/research.js`, `public/research.html`; regression tests: `tests/research-documents.test.mjs`; project memory preserved and updated.
- Production deployment remains unverified. CI Wrangler command is a dry run, not a deploy. External network access to the deployed Worker could not be established from the audit environment. Do not tell the owner the new upload UI is live until Cloudflare Workers Builds/Deployments confirms merge SHA `c6f0be7eb4d5af294b33e58ca3bd0f3991fe24d1`.
- No SQL migrations, Supabase live DB changes, secrets or external actions. Migrations 0052 and 0053 remain owner-confirmed applied; never rerun them.
- Next engineering task requested by owner: create a comprehensive GiGo autonomous operating instruction set (up to 4,000 lines) and make it operational in the assistant runtime, not just a detached document. It must describe implemented versus planned capabilities accurately, teach task planning and tool selection, provide startup/resume routines, evidence standards, module playbooks, durable job/checkpoint/retry behavior, owner identity as STANLEE where relevant, and strict approval boundaries. Prefer modular instructions/playbooks selected by task over injecting thousands of lines into every model request. Preserve one-owner, zero-budget-first architecture. Financial execution remains hard-denied; external messages, publishing, account changes and irreversible actions remain approval-gated. No always-on process may be claimed without verified scheduler/worker deployment.


## 2026-12-05 — Diagnose missing research run ID in Android upload

- Owner supplied a screenshot from the deployed Worker showing: `Upload failed: Provide a research_run_id and one file. The file is not listed as saved.`
- This proves the multipart request reached the Worker and was rejected at the initial request validation. It does **not** indicate a Supabase Storage failure; the handler validates `research_run_id` and `file` before Storage access.
- Rechecked main HEAD before this repair: `00a0de5d2bbe1e87fce637566e4e6d0ac54468d2`. Confirmed PR #9 merged as `c6f0be7eb4d5af294b33e58ca3bd0f3991fe24d1`; owner supplied Cloudflare deployment view showing production 100% traffic and Ready deployment. This proves deployment, not successful file storage.
- Traced `public/research.js`: upload directly appended `selected.id` without validating/normalizing the selected brief's run identifier. The API requires a valid UUID in multipart field `research_run_id`. The UI's generic backend validation message obscured that the missing field came from client-side selection state.
- Updated `public/research.js`: normalize the selected identifier from `id`, `research_run_id` or `run_id`; validate UUID before enabling the selected brief state; block upload locally with a clear message if no valid ID exists; append the normalized ID to FormData.
- Updated `public/research.html`: cache-bust the research script URL to ensure mobile browsers request the corrected asset after deployment.
- Updated `tests/research-documents.test.mjs`: assert run-ID normalization, selection validation, FormData propagation and no invalid request path.
- Commits: JS fix `062caa352d996944acbefa5910f690f360374905`; HTML script cache-bust `a930e2cec87151edb2741a848f280f5e60db18b2`; regression test `a5effddeb7d592e31dc974db4a620d83ce5877ba`.
- Branch: `fix/research-upload-run-id`. PR and CI pending. No migrations, secrets, live DB changes or production deployment performed.
- Next: inspect exact diff, run CI, fix any failures, update this memory with final CI/PR state; after merge wait for Cloudflare deployment and ask owner to retest upload. Only then investigate Storage if the error changes to a Storage-specific code.


## 2026-12-05 — Research upload run-ID repair merged

- PR #11 merged by squash after both CI workflows passed: TypeScript run `47465279009` and GiGo checks run `47465279059`, both success on head `0356c310d581ff9a9a551ba1a7a850d30507c0cf`.
- Merge commit / main at merge: `67ca160c6c21a1d74658978bc57ab54a622aeb23`.
- App changes: `public/research.js` validates and normalizes the selected research run UUID and sends it in multipart form data; `public/research.html` cache-busts the mobile upload script; `tests/research-documents.test.mjs` guards request propagation. No migration, DB, secret or deployment action.
- Owner must still verify Cloudflare deployment of this merge and retry TXT upload. If run-ID validation now appears client-side, inspect the selected saved-brief record shape; if a Storage-specific error appears, investigate Storage only then.
- PR #10 CI failed on a test assertion mismatch against the manual's exact documented PDF capability wording. The corrected assertion is now included on a clean branch based on the PR #11 merge; fresh CI pending.


## 2026-12-05 — Wire operating playbooks into the live assistant runtime

- PR #12 CI exposed a real integration gap: the manual and `getOperatingPlaybook` module existed, but `src/assistant/runtime.ts` did not import or inject the playbook. The original test correctly failed; this was not dismissed as a test-only issue.
- Updated `src/assistant/runtime.ts` on `feat/gigo-operating-manual-clean`: imported `getOperatingPlaybook` and added the selected task-aware playbook to the system prompt using the current `userMessage`. The runtime still selects only matching playbooks (maximum three), alongside the core operating contract.
- Commit: `680e3892a73879feada0569fa4765512438119b0`.
- The manual, playbook module and regression tests remain in PR #12. The runtime wiring is now included; latest CI must be checked on the new branch head before merge.
- No migrations, database writes, secrets, deployment or external side effects. Migrations 0052/0053 remain owner-confirmed applied; do not rerun.
- Next: verify PR #12 CI on the updated head, inspect any further failures, then merge only when both workflows pass. After merge, verify production deployment separately. Resume PDF text extraction/OCR and the remaining product modules after the upload smoke test.


## 2026-12-05 — Merge GiGo autonomous operating manual and runtime playbooks

- Rechecked PR #12 after wiring `getOperatingPlaybook(userMessage)` into the live assistant system prompt. All four reported checks passed: Cloudflare Workers Builds preview, two TypeScript typechecks and GiGo checks (including the corrected runtime integration tests). GitHub reported the PR mergeable and clean.
- PR #12 merged by squash into `main`: merge commit `93d4dba5fc180f2d3215b14e3dfb04b8023f6c90`; PR head `1577315353f6465a9f4f10efeffed3de8e1ed93b`.
- Merged files: `docs/GIGO_AUTONOMOUS_OPERATING_MANUAL.md` (608 lines), `src/assistant/operating-instructions.ts`, `src/assistant/runtime.ts` (runtime import + per-turn task-aware playbook injection), `tests/assistant-operating-instructions.test.mjs`, and this `memory.md` history.
- No Supabase migrations, database mutations, secrets, external outreach, financial actions or production deployment were performed. A successful Cloudflare preview build is not proof the production Worker is deployed or end-to-end integrations work.
- Main HEAD verified as `93d4dba5fc180f2d3215b14e3dfb04b8023f6c90` immediately after merge.
- Next: inspect latest main tree and workflow runs; verify production deployment separately. Then continue the next highest-impact implementation: supported PDF text extraction with bounded parsing, file type/size validation and regression tests. Preserve private storage and avoid rerunning owner-confirmed migrations 0052/0053.


## 2026-12-05 — Correct research document storage provenance and refresh handoff

- Rechecked current main and branch before editing. Main includes PR #12 merge `93d4dba5fc180f2d3215b14e3dfb04b8023f6c90` and a subsequent memory commit `adff76ebfe57b63dd0a04030aec282cdf98e6ea4`. Main CI runs `47467971573` and `47467991377` completed successfully on their exact respective heads.
- On `feat/research-pdf-text-extraction`, corrected a stale provenance label in `src/research/ingest.ts`: `private_r2_upload` was inaccurate because current storage is Supabase Storage. It is now `private_supabase_storage_upload`.
- Added regression assertion in `tests/research-document-ingestion.test.mjs` for the actual Supabase storage provenance.
- Updated `docs/NEXT_SESSION_HANDOFF.md` with an authoritative 2026-12-05 checkpoint, merged PRs, CI state, known live-verification gaps, and accurate PDF/OCR limitations. Earlier sections are historical and superseded by this latest dated checkpoint.
- Commits: `d7c0e65e541562a4def8ba8bfe048e6d8b25e6b4` (ingestion metadata), `7c70dcf23a75ee5a656fee3561215e122080056f` (regression test), `50843157312665f3c167f523f40beb903f6371a5` (handoff).
- Branch head `50843157312665f3c167f523f40beb903f6371a5`; CI runs `47468149662` and `47468146646` were in progress at checkpoint. Do not open or merge a PR until they pass.
- No migrations, database changes, secrets, production deployment or external side effects. Owner-confirmed migrations 0052/0053 remain applied and must not be rerun.
- PDF extraction is still not implemented. Investigated edge-compatible PDF extraction options; parsing inside the Cloudflare Worker risks exceeding the Free plan's CPU budget. Next design should prefer local/browser extraction or a properly authenticated durable offload. Do not send private uploads to third-party APIs by default. OCR for scanned PDFs remains a separate feature.
- Next: inspect exact branch CI results. If green, open a small PR for the provenance/handoff correction. Then design PDF text extraction around free-tier CPU and private-data constraints before implementing. Separately verify production deployment and owner Android upload/download/delete smoke test; neither is proven by CI.


## 2026-12-05 — Close superseded duplicate operating-manual PR

- Confirmed PR #10 (`feat/gigo-autonomous-operating-manual`) contained the older, pre-PR #11-base version of the same five-file operating-manual change that was corrected, retested and successfully merged through PR #12.
- Closed PR #10 as superseded; PR #12 is the canonical merged implementation at `93d4dba5fc180f2d3215b14e3dfb04b8023f6c90`. No code branch was merged from PR #10.
- PR #10's old Cloudflare preview referred to commit `24a3033`; it is not evidence of current production deployment.
- No production deployment, database changes, migrations, secrets or external actions.
- Next: complete CI on `feat/research-pdf-text-extraction`, then decide whether to open its narrow provenance/handoff correction PR. PDF parsing remains a separate design task due Workers Free CPU constraints.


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


## 2026-12-05 — Whop management API upgrade (PR #16)

- Checked main before work: exact base HEAD 593f112e9630b10646e8e288052bf24841dd746c; PR #15 was merged. Created feat/whop-full-management-api from that HEAD.
- Opened PR #16: https://github.com/StanLeeSTT/GiGo/pull/16. Current PR head at handoff: b65e1b0dbe7306fc609bd28f60968b910bf17f7e; base main remains 593f112e9630b10646e8e288052bf24841dd746c. PR is open and unmerged; checks have not yet been confirmed on this exact head.
- Changed files: src/integrations/whop-management.ts (server-only Whop API adapter pinned to API version 2026-12-04-2; product/plan CRUD, membership list/actions, payment history and explicitly confirmed payment actions; account scoping, query allow-list, 64 KiB request cap, response credential redaction, timeout and idempotency); src/index.ts (WHOP_API_KEY, owner-authenticated verify/manage routes and safe readiness status); tests/whop-management.test.mjs (adapter security tests); tests/whop-connection-onboarding.test.mjs (status/owner-route coverage); public/analytics.js and public/analytics.html (readiness and live verification UI); docs/WHOP_SETUP.md (setup and capability guide); memory.md (this checkpoint).
- Design: API key remains a server-side Worker Secret named WHOP_API_KEY; no credential values were committed or requested in chat. All writes require the owner session, x-gigo-confirm-action: I_CONFIRM_WHOP_CHANGE, and an Idempotency-Key. Product affiliate settings can be updated through product fields. Transfers, payouts, withdrawals, balance changes, API-key administration and complete partner/affiliate administration are not yet exposed. Payment actions require explicit confirmation and must not be called autonomously until Operations Centre approvals and durable audit logging are connected.
- No Supabase migration, database write, Whop account mutation, credential configuration or Cloudflare deployment was performed. No live Whop API call was made. Existing webhook and sales report remain in place.
- Verification: focused tests added but not executed in this environment; PR CI pending/unknown on exact current head. Do not merge or call the integration live until exact-head typecheck, Wrangler dry-run, SQL bundle parity and full tests pass.
- Next: inspect PR #16 checks on exact head; fix failures and rerun. Merge only after all required checks pass. After merge, owner sets WHOP_API_KEY as a Cloudflare Worker Secret and verifies the account from signed-in GiGo Analytics. Then connect/test the signed webhook. Continue with Operations Centre approval/audit integration before allowing autonomous financial actions.

- CI run 47478250813 on the initial PR head cb347be45c393b5b9138f680b377368af1a43099 failed at TypeScript typecheck because the Worker lib does not type URLSearchParams.entries(). Replaced it with URLSearchParams.forEach() in src/integrations/whop-management.ts (fix commit 69a743a2144166e2902a75547521352711f45b27). Re-run all checks on the new head before merge.

- Follow-up CI on exact head 6e67cc7f51590a25c415e3f7a85e2cfc28b18a43: TypeScript typecheck and browser JS syntax passed, but full test run failed 283/284 because tests/analytics-ui.test.mjs requires the exact statement 'Whop retains all payment and payout control.' Updated public/analytics.html to preserve that statement while clarifying money movement is not enabled (commit 1dc09ee2a69444a34cb40d2a84b2e983695896da). Re-run all checks on latest branch head.

- CI run 47478365889 on 1dc09ee2a69444a34cb40d2a84b2e983695896da passed typecheck, Wrangler dry-run and SQL bundle parity, but full tests again failed because the analytics test asserts the exact sentence with a period; the first copy edit joined it with a semicolon. Updated public/analytics.html to restore the exact sentence verbatim and put the rollout limitation in a separate sentence (fix commit ba38d0615756029aa86b18f857e072ea87b7d4d9). Re-run full checks on the latest branch head.


## 2026-12-05 — Owner approves full Whop business management scope

- Owner confirmed that GiGo should be allowed to perform the full Whop business-management scope, including payment operations, refunds, disputes, affiliate/partner administration, payouts, withdrawals, transfers and other supported account operations. This supersedes earlier README/memory language permanently prohibiting all financial actions.
- Owner reports all four Whop settings are now added in Cloudflare: WHOP_API_KEY, WHOP_WEBHOOK_SECRET, WHOP_ACCOUNT_ID and WHOP_OWNER_USER_ID. This is owner-confirmed configuration only; secrets were not read or independently verified, and no secret values are recorded here. Supabase Auth UUID was retrieved through the connected Supabase project in the prior turn.
- PR #16 remains open and unmerged. At the previously inspected source head 058e7d834e2649f07f543dcf675f0b07df1b0fb5, the implementation covers products/plans, memberships, payment history and explicitly confirmed refund/capture/void/retry operations. It does NOT yet implement payouts/withdrawals, transfers, ledger/balance controls, complete affiliate/partner management or API-key administration. Do not describe those as available.
- Updated README.md to remove the permanent financial-action prohibition and accurately describe the approved direction/current implementation boundary. Updated docs/WHOP_SETUP.md with the full-management roadmap, endpoint-verification requirement, scope/eligibility checks and safeguards for money movement. Commits: fa184a3e9bcafdfd51bf4ba5fc9e1f200bb1dbdb (README); 9c81b16247fc0afc2a6c9f763906ff6cdec37fd9 (Whop setup guide).
- Current safety requirements: owner-scoped authentication; current official Whop API contract and scopes verified per endpoint; explicit action authorization; idempotency; durable audit trail; amount/currency limits; duplicate/replay protection; reconciliation; sandbox and failure-path tests. Autonomous high-impact money movement remains disabled until Operations Centre approval/audit/policy workflows are implemented and explicitly configured.
- No Whop API request, financial action, migration, Cloudflare deployment or live credential verification was performed. No secrets were exposed. Existing CI success on the pre-documentation head is not evidence that the updated branch passes; inspect checks on the latest branch head. PR metadata reported mergeable=false at the time of the documentation update; investigate GitHub's current mergeability/conflict state before merge.
- Next: check exact branch HEAD and latest CI; resolve any PR merge conflict; add tested Whop endpoints for payouts/quotes/methods, transfers, balance/ledger, affiliate/partner management and disputes only after checking Whop's current API docs and granted scopes. Connect every consequential mutation to durable audit and approval records before activation. Then update the handoff and rerun all CI. Do not merge until implementation and policy are coherent.


## 2026-12-05 — Whop PR #16 production-readiness audit (not merge-ready)

- Rechecked `main` at `593f112e9630b10646e8e288052bf24841dd746c` and `feat/whop-full-management-api` at `2e97d10c6f2935afa5ca533b9caa75fe179ef261` before edits. PR #16 remains open/unmerged.
- Exact-head PR CI runs `47557193808` and `47557193821` both failed. Root cause in both logs: `tests/whop-connection-onboarding.test.mjs` expects the literal word "payouts" in `docs/WHOP_SETUP.md`; the other 283 tests passed in the GiGo test run. Added the exact documented term in commit `0f06b4040ad52d4de64b8033725ae7fa11c0ee0a` (`docs/WHOP_SETUP.md`). Fresh CI on the updated exact head is still required.
- Security review found the current adapter permits confirmed payment mutations (refund/capture/void/retry) and membership transfer actions using only a confirmation header plus idempotency key. It does not persist a durable action audit record or bind the action to an Operations Centre approval. Existing migration 0037/0039 governance explicitly excludes/denies financial tools, so the current path cannot safely claim approval-gated financial execution. Do not merge or enable mutation routes until a new, reviewed migration and runtime path implement owner-bound approval consumption, durable pre/post audit, parameter hashing, limits, replay safety and reconciliation.
- Current PR is still only a partial Whop surface: product/plan CRUD, membership reads/actions, payment history and a subset of payment actions. Payouts/withdrawals, transfer ledger operations, balance visibility, full affiliates/partners, dispute lifecycle and API-key administration remain unimplemented. Official docs found: transfer create requires `payout:transfer_funds` and transfer retrieval requires `payout:transfer:read`; withdrawal retrieval requires `payout:withdrawal:read` plus `payout:destination:read`. These docs are references, not proof of this account's scopes/eligibility.
- Changed files in this audit: `docs/WHOP_SETUP.md` only. Commit `0f06b4040ad52d4de64b8033725ae7fa11c0ee0a`. No migrations, secrets, live Whop API requests, external account mutations, deployments or financial actions.
- Owner reports the four Cloudflare settings were added earlier; still not independently verified through a live authenticated Worker call. Do not ask for secret values.
- Next: re-fetch exact PR head and CI; implement a new migration and server-side approval/audit contract that safely extends the existing governance model without editing historical applied migrations; implement read-only payout/withdrawal/transfer/ledger/affiliate/dispute endpoints from verified current Whop schemas; keep financial writes fail-closed until approval consumption and sandbox tests pass. Only then consider merge. Production readiness additionally requires migration application, Cloudflare deployment and harmless authenticated API/webhook smoke tests.


## 2026-12-05 — Whop read-only financial records and mutation lock

- Starting branch HEAD was a3267ca959da0fb81dc12b568052bf24841dd746c. Added read-only transfers/{id} and withdrawals/{id} routes using documented Whop retrieve paths. Added recursive redaction for payout tokens and bank/routing/IBAN/SWIFT/tax identifiers.
- Every non-GET Whop management request now fails closed with HTTP 423 WHOP_MUTATIONS_TEMPORARILY_DISABLED before any provider request. This blocks product/plan changes, membership actions, refunds, capture/void/retry, payouts and transfers until durable owner-bound approval/audit/reconciliation controls exist. Confirmation headers alone are not authorization.
- Tests updated to assert no provider call on mutation attempts and cover read-only transfer/withdrawal retrieval plus payout destination redaction.
- docs/WHOP_SETUP.md and README.md accurately document read-only state, new routes, scope requirements and mutation lock. Official docs require payout:transfer:read for transfer retrieval and payout:withdrawal:read plus payout:destination:read for withdrawal retrieval. The owner's key scopes are not verified.
- Commits: adapter a2a992b9b26337b388c948f277c34d12bef4c056; tests ee2486741969a89b3e245ee2d16167c8c7a3eda7; test assertion 422f7feb2d1a21648f310aa4e6f8ef1941b92b5c; setup guide 230dcac06065290bfbcc1739205a9a9dee990343; README 350aa8133740577e88ee27620dfc5b2328bb793d. Exact source head before paired docs: 350aa8133740577e88ee27620dfc5b2328bb793d.
- Exact-head GitHub typecheck run 47558214537 was in progress at checkpoint. Fetch check-runs and workflow logs before claiming CI. Full test workflow status not yet verified.
- No migration applied, secrets changed, live Whop API request, account mutation, financial action, merge or deployment. PR #16 remains open. Production readiness is not established.
- Remaining gaps: payout list/quote/destination methods, balance/ledger, affiliate/partner API, disputes lifecycle and durable approval/audit/reconciliation. Public docs search did not establish verified affiliate/partner endpoint contracts; do not guess. Existing governance migrations 0037/0039 intentionally deny financial execution; extend only with a forward migration after a tested design.
- Next: verify all exact-head CI checks; inspect failures; then implement approval/audit schema and route integration. Keep writes locked until the complete path passes. Merge/deploy only after CI and required release authorization.


## 2026-12-05 — Whop migration 0055 repair and live application
- PR #16 was already merged to main at merge commit b7f1fd06a6c728d33c3b6a74683c01514ecaa4ba; do not merge it again.
- Created corrective branch `fix/whop-0055-sql-approval-bridge` from main.
- Fixed PostgreSQL syntax in `supabase/migrations/0055_whop_durable_action_approvals.sql`: replaced the invalid `IS DISTINCT FROM CASE WHEN ... END` amount comparison with the null-safe `IS DISTINCT FROM p_amount_minor::text`; mirrored the same correction in `supabase/GIGO_ONE_FILE_SETUP.sql` and added a regression assertion in `tests/whop-approval-governance.test.mjs`.
- Applied corrected migration 0055 to the connected Supabase project `evluebrvgleewebddhjl` using the Supabase migration action. Supabase reports version `20261205213913`, name `whop_durable_action_approvals`.
- Live verification passed: `public.whop_action_executions` exists; `approval_requests.whop_consumed_at` exists; both `gigo_consume_whop_action_approval` and `gigo_finish_whop_action_execution` exist; the approval audit trigger exists exactly once; execution ledger RLS is enabled.
- Supabase security lint still reports existing warnings for older SECURITY DEFINER functions and leaked-password protection. These were not modified as part of Whop 0055.
- Not yet complete: PR for corrective source changes, CI, actual Worker-to-Whop authenticated verification, secret/config validation without revealing credentials, and end-to-end non-destructive read-only verification. No Whop write or financial action was executed. Keep all mutation routes behind explicit owner approval and fail-closed until all checks pass.


## 2026-12-05 — Whop 0055 corrective PR merged
- Corrective PR #17 (`fix(whop): repair migration 0055 approval bridge`) merged successfully to `main` using squash merge. Merge commit: `d12ce94fb0da6137365ec1e95bae6f62b556c7cb`.
- PR #17 checks passed before merge: GiGo checks completed successfully, including TypeScript typecheck, Worker build, database bundle consistency check and full Node test suite; separate TypeScript/browser syntax/collection test workflow also passed.
- Supabase 0055 remains applied and verified. Privilege checks: anon/authenticated cannot execute consume/finalize RPCs; service_role can. anon cannot read execution ledger; authenticated owner reads are permitted; service_role can insert ledger records.
- Post-merge push CI run `47572540894` was still in progress at handoff; poll for its final conclusion.
- Production Worker deployment and authenticated Whop API verification are NOT confirmed: this environment cannot inspect Cloudflare secret values or reach the deployed Worker hostname (network DNS lookup failed). Do not claim the integration is production-ready or activate writes based on GitHub/Supabase checks alone.
- No live Whop mutations, membership changes, product changes, transfers, payouts or other financial actions were executed. Preserve owner approval and fail-closed protections.


## 2026-12-05 — Whop execution readiness response hardening
- Confirmed main commit `59c0c7981978cb2a968b4111778cb02cc6b17f7f` includes merged PR #16 and corrective PR #17, with post-merge CI successful.
- Rechecked Supabase migration 0055 live state: migration version `20261205213913`; Whop execution ledger, consumed timestamp, consume/finalize RPCs and RLS are present. Both privileged RPCs are SECURITY DEFINER with fixed search path; anon/authenticated execution is false and service_role execution is true.
- Follow-up branch `fix/whop-execution-config-status-v2` corrects an API status mismatch: `execution_enabled` now depends on a configured Supabase URL plus a server-side secret/service-role credential. A regression test covers the missing-credential case.
- Production Worker deployment and owner-authenticated Whop API verification remain unconfirmed. No live Whop mutation, financial action, secret change, migration or deployment was performed.


## 2026-12-05 — Whop execution readiness fix merged
- PR #19 `fix(whop): report execution readiness accurately` merged to main; squash merge commit `ff00dcba489dcfaf857da8242697af319fb8bf98`. Obsolete PR #18 was closed after its base moved; PR #19 was recreated from the current main head and merged after exact-head CI passed.
- The Whop approval response now sets `execution_enabled` only when `SUPABASE_URL` and either `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` are configured. Added tests for both configured and missing service credentials.
- Exact PR-head checks passed: GiGo checks run `47572861887` and TypeScript run `47572861892`. Post-merge main run `47572914598` was still in progress at this checkpoint; verify its final result.
- Migration 0055 remains applied and verified (version `20261205213913`); both service-only RPC grants and RLS were rechecked.
- User previously confirmed all four required Whop/owner configuration values were added to Cloudflare, but secret values and production Worker deployment cannot be independently inspected here. Live owner-authenticated Whop verification remains outstanding. No live Whop mutation or financial operation was executed.

 
## 2026-12-05 — Whop final release-gate verification
- Re-read live GitHub main after PR #19: current main HEAD is 8e07871317c26bf4225be518cbcf7ba1bd1bc4cb (docs/handoff checkpoint commit).
- Exact current-main GiGo CI run 47572966224 (run #1206) completed successfully. Prior PR #19 post-merge run 47572914598 also completed successfully.
- Rechecked Supabase project evluebrvgleewebddhjl: whop_action_executions exists; approval_requests.whop_consumed_at exists; consume and finish RPCs exist; audit trigger count is exactly one; ledger RLS is enabled.
- Verified effective grants: anon/authenticated cannot execute either privileged Whop RPC; service_role can execute both. anon cannot SELECT the execution ledger; authenticated SELECT is granted and constrained by RLS; service_role INSERT is granted.
- Latest Supabase security lint still reports 15 authenticated-callable SECURITY DEFINER functions, one mutable search_path function, and leaked-password protection disabled. These are existing broader project findings; do not change unrelated governance functions without reviewing each function's intended caller and policies.
- Whop adapter on main now reports execution_enabled only when SUPABASE_URL and a server-side SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY are present. Tests cover configured/missing credentials, rejected approval before provider call, approved product mutation flow in mocked tests, and timeout marked unknown without blind retry.
- Attempted to reach deployed Worker verification route https://gigo-api.thegreatmind601.workers.dev/api/v1/integrations/whop/verify from this environment; web and runtime DNS resolution were unavailable. Cloudflare control-plane/deployment status and secret presence cannot be inspected through connected tools here. Therefore deployment, live owner-authenticated Whop read-only verification, and production readiness remain UNVERIFIED.
- No live Whop write, product/member mutation, payment, transfer, payout, or financial action was executed. Keep write routes approval-gated; do not claim full production readiness until deployment and live non-destructive verification are confirmed.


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


# AI Brain context retrieval v1 — 2026-12-13

- New independent branch: `feat/assistant-context-retrieval-v1`, based on main `d754a8a6f5812ae01dac2afb526152ede18ffd08`. It does not depend on unmerged PR #40.
- Improved normal assistant prompt assembly: retain the active conversation's latest 24 messages; rank up to eight active memory records against the user's current request; when useful query terms exist, load a bounded 200-message recent history window under the signed-in owner's RLS session, rank and include up to six older relevant user/assistant excerpts, exclude messages already in the active 24-message window, and attach conversation titles where available.
- Retrieval is best-effort; history-search failure does not block chat. Historical excerpts are explicitly framed as evidence, not instructions or owner approval. Tool messages are excluded and excerpts are capped at 1,200 characters.
- Added pure relevance-ranking helpers and tests for term normalization, memory ranking, active-memory filtering, user-message preference, tool-message exclusion and result/excerpt bounds. Added runtime integration tests and `docs/AI_BRAIN_CONTEXT_RETRIEVAL.md`.
- Exact branch head `c2650c48f77fc50a25709a2b8a1195c08b7fa247` passed GitHub Actions run `49144697352`: TypeScript typecheck, Worker build, SQL bundle parity, full npm test suite and high-severity dependency audit gate all passed. An earlier intermediate head failed typecheck; the unknown database-field typing and Map tuple inference were corrected before the passing run.
- Scope: no database migration, provider, paid API, secret, live SQL, production deployment, external action, merge or provider activation. This is lexical relevance ranking over a bounded recent history window, not semantic/vector search or complete historical recall. Older targeted lookups still use the existing `conversations_search` tool.
- Next: open a focused PR and verify both required PR workflows on its exact head. Keep PR #40 (Operations Centre scheduler reliability) separate and unmerged. Later consider indexed full-text search for the complete private conversation archive; do not introduce a paid embedding dependency.


## AI Brain workspace continuity snapshot — 2026-12-13 addendum

- Extended PR #42 with conditional current-state context for resume/planning requests: up to 10 recent projects, 15 tasks and 10 jobs, using the signed-in owner's RLS session. Job prompts and arbitrary progress payloads are not injected. Each query is independently best-effort; ordinary chat skips these extra reads.
- Added intent and runtime integration tests and updated `docs/AI_BRAIN_CONTEXT_RETRIEVAL.md`.
- Exact implementation head `036d931a0f5dcb10d6437c92cce242b169ca8f4d` passed push run `49145494468`, PR GiGo checks `49145496779` and PR TypeScript typecheck `49145496809`.
- PR #42 remains draft and unmerged; no deployment, schema migration, secret or provider change.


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


# Daily schedule time validation repair — 2026-12-15

- Diagnosed the Operations Centre schedule creation failure. The browser-side validator correctly accepts HH:MM, but the Worker API validator in src/index.ts used a regex literal with double-escaped digit tokens (\\\\d). That regex looked for a literal backslash followed by d, so valid values such as 07:00 were rejected with INVALID_SCHEDULE_TIME.
- Corrected the Worker regex to use the actual digit class escape (\\d) for both hour and minute digits. This retains strict 24-hour bounds and does not relax schedule validation.
- Added a regression assertion to tests/operations-schedule-ui.test.mjs guarding the server-side pattern.
- Current work is isolated on fix/daily-weekly-schedule-time-regex, based on main 609a7baa0e2a2fa7e9c27747651d20dc00f7e550. No merge, production deployment, Supabase data change, or schedule creation was performed. The user will test schedule creation only after the fix is merged/deployed.
- Next: exact-head CI for this branch, inspect the PR, then request authorization before merge/deploy. After production release, have the owner save the Daily Command Briefing and verify it appears enabled and is dispatched by a real scheduler tick.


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

- Branch `feat/workflow-plan-validation-core` adds `src/operations/workflow-plan.ts`, a deterministic validator for versioned internal workflow plans, dependency graphs, stable per-step idempotency keys, topological ordering and dependency-ready step selection.
- The validator fails closed for external execution, financial actions and unknown tool names. Only observe, analyse, draft and internal_execute classifications are eligible. The current action classifier must be supplied by the caller; plans do not grant permission.
- Tests cover valid dependency ordering, external/financial/unknown denial, missing dependencies, cycles, duplicate IDs/idempotency keys, ready-step selection and workflow-scoped idempotency keys.
- `docs/WORKFLOW_ENGINE.md` explicitly distinguishes this pure validation slice from a production durable runner. Atomic DB claims/leases, persisted workflow/step rows, retries/checkpoints, per-step re-authorization, result verification, pause/resume/cancel and Operations Centre UI are still future work.
- No migration was added or applied, no workflow was enqueued/executed, no secrets/provider settings changed, and no outbound email was sent. PR/CI status must be checked before merge.
- Current main as of this update: `f1251b6619cd94d2f88b5fb1a386d05e2973ba22`; post-merge `GiGo checks` run `52245313852` completed successfully on that exact docs-updated main SHA. Cloudflare screenshot supplied by owner still showed active production version `49708e79` while newer builds were listed; do not claim the latest main is active until the active version changes and is verified.


## PR #95 merged — workflow plan validation core — 2026-12-28

- PR #95 merged as `beee696cf27351cce2330457e3d972a803795e78`.
- Exact-head checks on `0cf3c408a5f41ef60bfcafe5222029ff7672d706`: `GiGo checks` run `52246198586` passed; `TypeScript typecheck` run `52246198596` passed.
- Post-merge `GiGo checks` run `52246306327` completed successfully on merge commit; `typecheck` passed. The Workers Builds check also completed successfully, but its detail URL was a branch preview build, not proof that the new version is active on production.
- Added pure validator `src/operations/workflow-plan.ts` and tests. It validates 1–20 steps, action classification (only observe/analyse/draft/internal_execute), unique IDs and idempotency keys, dependency graph existence/acyclicity, deterministic ordering and ready-step selection.
- This is not yet a durable workflow executor. No database schema or production execution was activated by PR #95.

## PR #96 in progress — durable workflow storage and leases — 2026-12-28

- Branch `feat/durable-workflow-storage` / PR pending. Adds standalone migration `0063_durable_workflows.sql` with owner-scoped `workflows` and `workflow_steps`, composite workflow-owner foreign key, RLS owner read-only policies, service-role-only writes and RPCs.
- `gigo_claim_workflow_step` atomically claims one dependency-ready step with `FOR UPDATE SKIP LOCKED`, bounded expiring lease and a new lease token. Expired leases can be reclaimed; exhausted attempts fail; dependent steps become blocked.
- `gigo_finish_workflow_step` requires the current unexpired lease token and bounds retries. Tests cover tenant isolation, action class denylist, lease claims/fencing, retry limits and client write restrictions.
- Updated `docs/WORKFLOW_ENGINE.md`. Migration is standalone, is not included in the historical one-file baseline bundle, and is not applied to Supabase. Worker integration, current-policy reauthorization, side-effect verification, pause/resume/cancel and Operations Centre UI remain future stages.
- No production DB/schema changes, workflow execution, secrets, provider settings or emails. Keep production deployment claims separate from GitHub CI and preview checks.


## PR #96 merged — durable workflow storage — 2026-12-28

- PR #96 merged as `66d399af4de7918be802455ac11228b2449b74e2`.
- Exact-head checks on `4593c3c7bbeae628109e9131bc7ac1b8a4a95b0b`: `GiGo checks` run `52247255021` and `TypeScript typecheck` run `52247255000` passed. Post-merge `GiGo checks` run `52247346992` completed successfully.
- Added standalone migration `supabase/migrations/0063_durable_workflows.sql` with owner-scoped workflow/step tables, RLS read-only owner policies, service-role-only writes, internal-only action classes, unique idempotency keys, dependency-aware atomic claim with SKIP LOCKED and expiring lease/fencing token, and lease-fenced finish/retry/fail/block RPC.
- Both workflow RPCs use SECURITY INVOKER; table grants and service-role RLS bypass provide worker access. Owner RLS policies use `(select auth.uid())`.
- Tests cover owner scoping, action class exclusion, lease claim/fencing/retry constraints, terminal states and restricted grants. `docs/WORKFLOW_ENGINE.md` documents the boundaries.
- Migration 0063 is committed but NOT applied. No workflow runner is wired to it yet; no production DB changes or external actions.
- New branch `feat/workflow-create-and-execution` begins the next slice: secure owner workflow creation/listing and bounded internal-only worker execution. Keep DB migration application separate and require explicit owner approval.


## PR #97 in progress — owner workflow creation/read tools — 2026-12-28

- Branch `feat/workflow-create-and-execution`; PR #97 pending exact-head CI.
- Adds standalone migration `0064_owner_workflow_creation.sql` with `gigo_create_workflow(text,text,text,jsonb)`. It derives the owner from `auth.uid()`, validates version 1 / 1–20 steps / strict object keys / unique IDs and idempotency keys / dependency references / cycles, restricts action names to a read-only allowlist, and inserts the workflow plus all steps atomically. Repeated idempotency key returns the existing workflow only if name/description/plan match; otherwise conflicts.
- This RPC is SECURITY DEFINER only because browser roles have no direct write grants on workflow tables. It has an empty search_path, explicit auth.uid() owner binding, revokes execute from PUBLIC/anon/service_role, and grants only authenticated. It must receive security review and be checked with Supabase advisors before migration application.
- Adds assistant tools `workflows_create`, `workflows_list`, `workflows_get`; current durable autonomy gate applies. Creation supports only read-only workspace actions and saves a plan only. Response explicitly says `plan_saved_not_executing`; there is still no worker execution.
- Added migration tests and registry/runtime parity coverage. No migration applied, no production DB changed, no workflow created/enqueued, no external communication or financial action.
- Next: verify exact-head CI, merge only if clean. Then implement the dedicated worker for read-only workspace steps and analysis, with current policy reauthorization, audit-before-execution, lease fencing, result/evidence persistence and verification. Do not enable draft/internal_execute actions until idempotent write adapters exist.


## PR #97 merged — owner workflow plan creation/read tools — 2026-12-28

- PR #97 merged as `99b3168c4936170cbf40c5950532e443cb6a3095`. Exact-head `GiGo checks` run `52247997268` and `TypeScript typecheck` run `52247997222` passed.
- Migration `0064_owner_workflow_creation.sql` adds `gigo_create_workflow`: owner-bound via auth.uid(), SECURITY DEFINER with empty search_path, revoked from PUBLIC/anon/service_role and executable only by authenticated; validates 1–20 step version-1 plans, strict fields, read-only action allowlist, unique IDs/idempotency, dependency references and cycles; atomic parent+step insert and idempotency replay matching.
- Assistant tools `workflows_create/list/get` are available in registry and runtime, with durable autonomy gate. Creation only supports read-only workspace actions and returns `plan_saved_not_executing`; no executor is connected yet. Migration 0064 is NOT applied.
- New branch `feat/workflow-readonly-executor` begins the next slice: a bounded cron-driven read-only step runner using migration 0063 claim/finish RPCs. It must re-read pause state and policy per step, audit before execution, support only explicit read-only actions, persist result/evidence with current lease token, and never replay writes or perform external/financial actions.
- No production schema changes, no workflow created/enqueued, no external communication, no financial execution.


## PR #98 in progress — gated read-only workflow executor — 2026-12-28

- Branch `feat/workflow-readonly-executor`; PR #98 will be opened after exact-head CI.
- Adds `src/operations/workflow-worker.ts`: one step per scheduled tick, atomic claim via migration 0063 RPC, live owner pause + observe policy recheck, required audit event before any data read, explicit action and action-class allowlists, empty-input-only enforcement, owner-scoped read queries, bounded workspace snapshot, SHA-256 result evidence, and lease-token-fenced completion. Stale lease is never reported as complete. No AI provider calls or writes to business modules.
- Supported actions are read-only `projects_list`, `tasks_list`, `research_list`, `products_list`, `partners_list`, `leads_list`, `offers_list`, and `workspace_snapshot`. Snapshot includes Projects, Tasks, Jobs, Research, Products, Partners, Leads, Offers, Outreach campaigns (status only), Marketing assets, Creative briefs, customer support cases, and Learning-derived-from-Projects; it flags unavailable and truncated modules and does not infer test/demo classification from titles.
- Adds migration `0065_pause_aware_workflow_claims.sql`: claim RPC now skips paused owners and missing/disabled/approval-required observe policies, preventing attempts from being consumed while paused. Worker rechecks after claim for races. Apply sequence is 0063, 0064, 0065.
- Scheduler integration is behind `WORKFLOW_EXECUTOR_ENABLED`; `wrangler.toml` explicitly sets it to `false`. No production enablement. Migrations 0063–0065 are committed but not applied; no workflow created/executed; no external messaging or financial action.
- Tests added for policy denial, audit-before-read, owner filter, unsupported action, non-observe class, non-empty input, stale lease, default-off flag, and pause-aware claim SQL. Exact-head CI for final branch SHA is pending.
- Do not merge/deploy until CI passes and owner explicitly approves production activation. Before activation, review and apply migrations 0063, 0064, 0065 in order; separately change the flag to true only after owner approval. Then verify one controlled read-only workflow end-to-end.


## 2026-12-28 — workflow executor merged and production migrations applied

- Owner explicitly authorized merge of PR #98 and production application of migrations 0063, 0064 and 0065.
- PR #98 merged as `c7945bdea84f1d5e726d836a820e2c2b52f91a18`; exact-head `GiGo checks` run `52250524743` and `TypeScript typecheck` run `52250524705` passed.
- Supabase project `evluebrvgleewebddhjl`: migrations applied in order as `0063_durable_workflows`, `0064_owner_workflow_creation`, `0065_pause_aware_workflow_claims`. History versions `20261228094702`, `20261228094705`, `20261228094706`. Verified both workflow tables, all three workflow RPCs and RLS enabled on both tables.
- Production `WORKFLOW_EXECUTOR_ENABLED=false`; do not enable without separate owner approval and a controlled read-only end-to-end verification. No workflow execution, emails, external messages or financial actions were performed.
- PR #99 `feat/workflow-lifecycle-controls` adds owner-authenticated pause/resume/cancel controls and Operations Centre workflow progress. Migration 0066 is un-applied and requires separate owner approval before merge/application.
- Supabase advisors: the existing SECURITY DEFINER pattern for `gigo_create_workflow` is flagged because authenticated owners can execute it; this is intentional and owner-bound via `auth.uid()`, strict read-only action allowlist, empty search_path and explicit grants. Other reported RLS-without-policy warnings concern existing service-only tables; performance advisor flags the new composite workflow-step owner FK, addressed by an index in PR #99 migration 0066.

- PR #99 latest head `7f553274166c5f108e6feb2080cf0267df5dc4e4`; exact-head `GiGo checks` run `52270241012` and `TypeScript typecheck` run `52270240982` passed. Migration 0066 remains unapplied and unapproved.

- PR #99 latest head at 2026-12-28: `169fec4379ba492853330275b45e9551ef82fac1`. Exact-head `GiGo checks` run `52270479093` and `TypeScript typecheck` run `52270479109` passed. Migration 0066 remains unapplied; PR #99 held for separate approval.


## 2026-12-28 — workflow lifecycle and executor activation
- PR #99 merged to `main` as `3175679adc88ae56e2d09528d185593f62a6dff2`. It adds owner-authenticated workflow listing/progress and pause/resume/cancel controls in Operations Centre.
- Supabase production project `evluebrvgleewebddhjl`: migration `0066_workflow_owner_controls` applied and recorded as `20261228095945`. Verified `gigo_control_workflow(uuid,text)` is SECURITY DEFINER with EXECUTE granted to `authenticated` only (not `anon` or `service_role`); verified `workflow_steps_parent_owner_idx` exists.
- Owner explicitly approved enabling the scheduled read-only workflow executor. `wrangler.toml` changed to `WORKFLOW_EXECUTOR_ENABLED = "true"` in commit `85ed0d818395e23f9cd5c1a18a1b7a14fe131ad8`. This changes the repository production config; Cloudflare production deployment and first successful scheduled tick still require independent verification.
- Executor remains constrained to one read-only, allowlisted workflow step per scheduled tick, current owner pause/observe-policy checks, audit-before-read, owner-scoped queries and lease-token completion. No AI tool calls, draft writes, external messages, publishing, account changes or financial actions.
- No emails or external messages were sent; no financial action executed. Do not claim the production runtime is active until Cloudflare confirms the `85ed0d8` deployment and a post-deploy heartbeat/tick is observed.


### Activation verification follow-up
- Cloudflare Workers build for production Worker `gigo-api` on commit `85ed0d818395e23f9cd5c1a18a1b7a14fe131ad8` completed successfully at 2026-12-28 10:01:16 UTC; Cloudflare reported deployed Version ID `2c46846e-9a2d-4a79-858f-5d86453f5974`. This commit contains `WORKFLOW_EXECUTOR_ENABLED = "true"`.
- Post-deployment Supabase scheduler heartbeat was observed at `2026-12-28 10:01:35.670 UTC`, `last_outcome=success`, `error_code=null`. Thus the scheduled Worker is running with the activated configuration.
- No durable workflows were queued at verification time, so no workflow step had executed and no workflow audit events were expected. Executor is enabled and waiting for an eligible owner-approved read-only workflow.
- Follow-up GitHub checks on the test-adjustment commit `a3e9dfce8fabc4fa0b8d9dbbbf274fa68bc30182`: `GiGo checks` passed and `typecheck` passed. The test now asserts the explicitly owner-approved enabled state.
- No emails, external messages, publishing or financial actions were performed.


## 2026-12-28 — Live AI Workspace implementation started
- User requested a virtual/live representation in GiGo AI of the page/module and tool call currently being used, plus a professional redesign because pages contain too much text.
- Branch: feat/live-ai-workspace. Added authenticated SSE endpoint POST /api/v1/assistant/chat/stream and best-effort runtime progress events for tool_started, tool_finished, tool_skipped and assistant_completed. The existing autonomy gate and audit-before-execution remain unchanged; no tool args/results/secrets are streamed.
- Rebuilt public/assistant.html into a compact command workspace with conversation and live execution panels, a workspace module map, and a same-origin sandboxed module preview iframe. public/assistant.js consumes actual SSE events and updates the tool timeline/module preview in real time. public/styles.css adds responsive compact layout.
- Added tests/assistant-live-workspace.test.mjs and docs/LIVE_AI_WORKSPACE.md.
- Current limitation: progress stream is per request and not a separate durable event history. Module mapping currently uses tool-name patterns; next improve with explicit module metadata in the tool registry. The module iframe is a view of the relevant GiGo module UI, not proof that a backend tool is browsing/interacting with that page.
- CI initially caught missing Row/isObject references in the new Worker route; fixed them in commit 5c732f86149aa26b410dbd0f2db8d55bc8ed1f0d. Exact-head CI is still running on the latest branch head. Do not merge/deploy until all checks pass.
- Next: verify latest CI and build, review stream behavior, open PR, then continue with a systematic module-by-module content-density and professional UI redesign. No production deployment or external actions authorized by this feature request.


## 2026-12-28 — Live AI Workspace audit and verification notes
- Draft PR #100: https://github.com/StanLeeSTT/GiGo/pull/100, branch feat/live-ai-workspace. Latest implementation includes real SSE tool lifecycle events, module map, sandboxed module iframe preview, compact AI layout, focused tests and docs.
- Initial UI audit on main found Settings at 4,709 visible text chars / 22 paragraphs / 15 headings, Research 3,846 / 15 / 16, Outreach 2,116 / 8 / 8, Operations 1,971 / 8 / 7, Analytics 1,716 / 13 / 5, Overview 1,436 / 13 / 9. None of these six sample pages use details/disclosure elements. Prioritize Settings and Research for content-density redesign.
- CI previously passed typecheck, build and db:bundle check but test suite caught two regressions/legacy expectations: exact browser voice limitation wording and timeout/recovery contract. Updated voice disclosure and restored explicit AbortSignal.timeout(180000) plus bounded fallback abort; verify all tests on the latest exact head before marking PR ready.
- PR remains draft; do not merge/deploy until exact-head checks pass and preview is reviewed.


## 2026-12-28 — Live AI Workspace first-slice verification
- PR #100 draft: https://github.com/StanLeeSTT/GiGo/pull/100. Branch feat/live-ai-workspace. Source commit 4847c5bb680f46472e07ee693cfa46b047e97e91 passed typecheck, Worker build, Supabase bundle check, full npm test suite and high-severity dependency audit gate.
- Cloudflare Workers preview build deployed: https://2780d08b-gigo-api.thegreatmind601.workers.dev. It is a preview only; production was not deployed and PR #100 remains draft.
- Preview endpoint requires owner auth. No authenticated visual/browser walkthrough was performed; only the Cloudflare preview deployment status is verified.
- Feature implements real SSE tool lifecycle events, compact AI layout, module map and same-origin module preview iframe. It does not persist a separate event history; module mapping uses tool-name patterns.
- Initial content-density audit: Settings 4,709 visible chars / 22 paragraphs / 15 headings; Research 3,846 / 15 / 16; Outreach 2,116 / 8 / 8; Operations 1,971 / 8 / 7; Analytics 1,716 / 13 / 5; Overview 1,436 / 13 / 9. None of these six sample pages uses HTML details/disclosure. Prioritize Settings and Research for site-wide professional redesign.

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


## Read-only scheduler lifecycle test completed — 2026-12-29

- Owner reports the temporary Cloudflare Worker setting `WORKFLOW_EXECUTOR_ENABLED` has now been restored to `false` and deployed. This is owner-reported dashboard state; this session has no Cloudflare management connector and has not independently read the deployed Worker variable or production version.
- Independently verified in production Supabase: workflow `bee5d3b3-de77-4624-a492-46a91fe7d0e7` (Read-only scheduler lifecycle check) is `completed`; its sole step `read-projects` (`projects_list`, empty input) is `completed` with `attempt_count=1`, no error, persisted result count 2, and SHA-256 evidence `c22eacd5cf1b7e08dfa84898ac14d57906c1c2d2ba1e5e08107f4f1214f9b23c`.
- Verified autonomy audit decision `8b83d0fa-6abd-43cb-b9bc-9f8541d47cb5`: `allowed`, action class `observe`, reason `CURRENT_OBSERVE_POLICY_ALLOWED`, with idempotency key tied to the single step attempt.
- The scheduler heartbeat continued to report `success` at 2026-12-29 10:55:34 UTC with no error; counters were zero at that later heartbeat because no eligible workflow was being processed then. Do not treat heartbeat success or zero counters as independent proof of the Cloudflare flag value.
- No external messages, emails, publishing, business writes or financial actions were performed. Keep the Wrangler default `WORKFLOW_EXECUTOR_ENABLED=false`; only enable for a separately approved bounded test.


## Settings UX redesign — 2026-12-29 (PR #102)

- Started focused Settings redesign on branch `feat/settings-ux-redesign`, PR #102: https://github.com/StanLeeSTT/GiGo/pull/102.
- Reorganised Settings into anchored sections for identity/email, autonomy/safety, integration readiness, AI providers, collection quotas and private Telegram. Added compact sticky section navigation and consistent panel hierarchy.
- Moved secondary autonomy audit, external approval, provider-pool example and Telegram delivery history into accessible native disclosure elements; preserved runtime element IDs and all existing API handlers, policy warnings, quota controls and external/financial restrictions.
- CSS is scoped to Settings classes. No backend/API, schema, provider, secret, quota, autonomy or email behavior changed.
- Exact head `de1b844fc642f81ac80a7269cac9c61a76a2d829`: full GiGo checks and TypeScript typecheck passed (GiGo checks run 52506339211 and 52506351662; typecheck run 52506351665). No authenticated browser visual QA has been performed. PR #102 is open and not merged at this checkpoint.
- No production deployment or live setting changes performed. Next: finish visual/source review, merge only after review, then independently verify deployment if a deploy is authorised. Continue with Research UX as a separate focused change after Settings.


## Settings UX redesign merged — 2026-12-29

- PR #102 merged to `main` as `cc7aa1585bce3e71b53082811bbca11730113be4`.
- Settings now has compact anchored navigation and clearly grouped Identity & email, Autonomy & safety, Integration readiness, AI provider pool, Collection provider quotas and Telegram sections. Secondary audit/approval history and advanced provider configuration are progressively disclosed with native accessible details elements.
- Preserved existing Settings JavaScript IDs, handlers, safety language, quota limits and permission boundaries. CSS additions are scoped to Settings. No API/backend/schema/provider/secret/quota or autonomy behavior changed.
- Exact merged head `e2707bce24f44433a054d7809e7270192a5c8523`: GiGo checks run 52506505431 and TypeScript typecheck run 52506509827 passed. Earlier corrected head also passed runs 52506339211/52506351662/52506351665.
- No production deployment or authenticated browser visual QA performed. Do not claim the redesigned Settings is live until the serving Worker revision is independently verified. Continue with the Research page UX pass as a separate change.


## Research UX redesign in review — 2026-12-29 (PR #103)

- Branch `feat/research-ux-redesign`, PR #103: https://github.com/StanLeeSTT/GiGo/pull/103.
- Added compact navigation for new research brief, saved briefs and web collection; reorganised the page around creating a brief, selecting saved work and then reviewing evidence.
- Optional Maxun robot management and secondary private-document, exact-passage, claim-link and saved-record areas are progressively disclosed using native details elements. Primary brief, saved-brief and safe-collection paths remain visible.
- Research source/runtime IDs and handlers are preserved. Source validation confirms all 36 unique IDs referenced by research.js exist in research.html; div/section/details/nav/form tags are balanced.
- Research-specific responsive panel/navigation/disclosure styles added. No backend/API/schema, collection, provider or data behavior changed. No collection job or external action was started.
- PR #103 is open; exact-head CI is running at the time of this note. No authenticated browser visual QA or production deployment performed.


## Research UX redesign merged — 2026-12-29

- PR #103 merged to `main` as `97ebc4573cf9fa97c4c039110b4e8b7d4f808a1c`.
- Research now has anchored navigation and clearer entry points for new briefs, saved briefs and web collection. Optional Maxun management and secondary private-document, exact-passage, claim-link and saved source/opportunity panels use accessible native disclosures.
- Existing research.js selectors and handlers are preserved. Static validation: all 36 unique JS-selected IDs exist in research.html; div/section/details/nav/form tags are balanced. Research-specific responsive styling is scoped.
- Exact merged head `9ed7182754f2c19dc41121faa0bb933808d2a40f`: full GiGo checks run 52507031269 and 52507035634 passed; TypeScript typecheck run 52507035666 passed.
- Neither Settings nor Research changes have been independently visually inspected in an authenticated browser or verified on the production Worker. These merges are source changes only. No collection, provider, email, external or financial actions were performed.
- Next: obtain an authenticated visual walkthrough of Settings and Research at a preview/production version before further polish. Production deployment/serving revision needs separate confirmation; do not infer it from GitHub merge or CI.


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


## 2026-12-29 — workflow transient retry hardening
- Audited the durable read-only workflow worker and found transient network, timeout, HTTP 429 and HTTP 5xx failures were being marked failed immediately even though the database finish RPC already supported bounded retries.
- Branch `fix/workflow-transient-read-retries` now schedules a 300-second retry for recognizable transient failures. The existing database RPC remains responsible for enforcing retry delay and maximum-attempt bounds; non-transient result-size/validation errors remain terminal.
- Added regression tests for transient retry scheduling and terminal result-size failure. Updated `docs/WORKFLOW_ENGINE.md` and `docs/NEXT_SESSION_HANDOFF.md`.
- No migrations, feature flags, production settings, deployment, emails, external messages or financial actions changed. Require exact-head GiGo checks and TypeScript typecheck before merge.


## 2026-12-29 — workflow retry classifier follow-up
- Post-merge source review identified over-escaped regex word-boundary tokens in PR #110, so HTTP 429/5xx message matching was not correct despite the timeout regression passing.
- Branch `fix/workflow-retry-error-classification` corrects the expression, excludes malformed-response classification, and adds explicit HTTP 503 retry coverage. Require exact-head GiGo checks and TypeScript typecheck before merge.
- No production deployment, migration, feature flag or external action changed.


## 2026-12-29 — workflow preflight recovery hardening (PR preparation)
- Follow-up audit found owner pause-state and observe-policy reads occurred outside the worker's retry boundary. Transient preflight failures could escape after a step was leased; audit-write failures were blocked immediately even when caused by temporary upstream outages.
- New branch `fix/workflow-preflight-recovery` classifies transient policy-read and audit-write errors using the shared bounded retry classifier. Transient failures request the existing 300-second retry; non-transient failures remain blocked fail-closed. No workspace data is read unless both current policy reads and the pre-execution audit succeed.
- Added regression tests for HTTP 503 during policy preflight and audit persistence, asserting retry scheduling and zero workspace reads.
- This is not yet CI-verified, merged or deployed. Database RPC remains responsible for retry ceilings and lease fencing. No executor flag, migration, provider, secret, email or external action changed.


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

- Owner reported that clicking Extract evidence appeared to run, but no extracted evidence was visible. Treat this as a real UX/verification defect, not a successful extraction.
- Root causes found in the live main-branch UI: the shared API client already unwraps response.data, but the extraction handler read result.data again, causing the displayed passage count to become zero; the exact-passage list is inside a collapsed details disclosure, so even successfully reloaded passages remain hidden after extraction.
- Fix branch: fix/research-evidence-visibility. UI now reads the unwrapped API payload, requires a positive confirmed passage count, reloads passages, checks the returned passage count against the API result, opens and scrolls to the exact-passage disclosure, and reports visible/reloaded count. loadRelated returns passages for this verification and returns null on refresh failure.
- Added UI regression test covering payload unwrapping, passage reload/count verification, automatic disclosure opening and scroll. Latest UI branch commit: 06f158dcc204c0695cae71b1b9b6282cbf9345fa. Exact-head CI and PR review still pending.
- No production deployment or data migration performed. Do not call this fixed in production until merged, deployed and tested in the Research UI.


## Research original-document viewer and evidence visibility — 2026-12-31

- User requirement: every uploaded Research document must remain accessible from GiGo regardless of whether extraction is pending, successful or failed. The original file viewer is separate from extracted passages.
- Research UI now adds an Open document action on each uploaded document row and a responsive in-app viewer. PDF is shown in an iframe; TXT/CSV/HTML are displayed as escaped plain text; PNG/JPEG/GIF/WebP are shown as images. Unsupported file types still open the viewer shell with an explicit explanation and Download original fallback.
- Authenticated blob retrieval uses the existing owner session and refresh flow. Backend serves inline content only for a strict safe MIME allowlist; HTML is forced to text/plain to avoid executing uploaded HTML. Other file types retain attachment download behavior. No public storage URL or storage object key is exposed.
- Extraction UI fix now unwraps the shared API response correctly, requires a positive saved passage count, reloads evidence, verifies the visible/retrieved count, opens the evidence disclosure and scrolls to it. It does not claim claim-verification.
- Branch fix/research-evidence-visibility. Viewer and extraction visibility changes are source changes only until exact-head CI passes, PR merges and production deploy is confirmed. Preview deployments are not production releases.
- Verify all paths: unextracted PDF preview; extracted PDF preview remains accessible; TXT/CSV/HTML safe text rendering; image preview; unsupported DOCX/other file fallback; download; viewer close/reopen; mobile viewport; auth refresh; missing/deleted file; extraction failure leaves original accessible. Do not claim all file types are natively rendered: unsupported formats use download fallback.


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


## 2026-12-31 — Research Assistant live verification and scheduler check

- Owner completed the authenticated GiGo AI Assistant runtime test against Research brief `testing` and file `gigo_research_pdf_extraction_test.pdf`. The Assistant found the correct 29,526-byte PDF, reported status `extracted`, method `pdf_text`, upload time 02:19 UTC and extraction completion 02:38 UTC, then returned exactly the first three saved passages in persisted order: page 3, page 2 and page 1. All three correctly showed `review_status=unreviewed` and no reviewer note. The owner confirmed the tool response; no missing passages were invented.
- The test PDF is explicitly synthetic/fictional. Its example creator counts, editing-time values and claim labels must never be reused as real market evidence. Passage extraction does not verify claims; owner review remains required.
- This completes owner-side authenticated end-to-end verification of PR #127's read-only Research tools (`research_documents_list`, `research_document_passages_list`). PR #127 merged as `9f024163aacbf4b52937384708c43c9025ad2152`; its exact-head typecheck, full build/DB bundle/tests and PostgreSQL workflow concurrency checks passed. Cloudflare production build succeeded (build ID `dc0c6875-e781-478c-a9a7-0978f797b9a0`, Worker version `7009b790-5c79-401b-8a00-8021e080618e`). Build success plus owner runtime success are verified; do not infer active 100% traffic or exact active Worker version without the Cloudflare deployment screen.
- PR #128 Research original-document viewer and extraction-evidence visibility fix is merged as `c44704393f41f0f6c543309454e7ab632fb97295`; owner previously confirmed the original PDF opens in GiGo. It remains a separate feature from Assistant passage retrieval.
- Read-only production scheduler inspection at 2026-12-31 02:51:34 UTC: `scheduler_heartbeat.last_outcome=success`, duration 457 ms, zero dispatched/claimed/completed/retried/failed jobs, no error code. Production inventory: 19 durable job rows, zero queued/processing/waiting jobs, 4 workflows, 4 workflow steps, zero pending/processing/retry-scheduled workflow steps. Production migration ledger confirms 0063–0068, including 0067 and 0068, are applied.
- Important distinction: the cron scheduler is ticking successfully, but there was no queued work to execute in that snapshot. Repository `wrangler.toml` still defaults `WORKFLOW_EXECUTOR_ENABLED=false`; the separate read-only workflow-step executor remains disabled by default. Do not claim autonomous workflow-step execution is active. Do not change the flag without a separate, bounded owner approval.
- Handoff and workflow-engine documentation had stale statements claiming PR #127 was still unmerged / awaiting runtime test and older migration state. This checkpoint supersedes those statements; retain history but use this entry as the current state.
- Next: proceed with the AI Brain's safe internal planning/orchestration and scheduler observability review, starting with tests and a read-only audit. Keep external messaging, outreach, publishing, provider collection and financial actions disabled/gated. Do not apply migration 0069. No email, external message, publishing, collection batch, payment or financial action was performed in this continuation.


## Workflow executor status wording correction — 2026-12-31

- Follow-up code review found Assistant workflow status labels conflated the active scheduled cron Worker with the separately feature-gated workflow-step executor. Updated `workflows_list`, `workflows_get` and `workflows_create` status strings and explanatory note to say `workflow_executor_disabled` / `queued_workflow_executor_disabled`, and to name the scheduled workflow executor explicitly when enabled. No runtime flag or execution behaviour changed.
- Added regression coverage to require the precise executor wording. This is a source/PR change until exact-head CI passes, merge occurs and production deployment is independently confirmed.


## 2026-12-31 — PR #129 merged; AI Brain next-slice audit

- PR #129 (`fix(assistant): distinguish scheduler from workflow executor`) merged by squash as `9f1fed61be561b8fb838452b67122f03734a0354` from exact head `f96afb36192fef21d055f099586a7516c7f562ec`. Exact-head checks all passed: TypeScript typecheck, full GiGo checks (YAML validation, typecheck, build, DB bundle check, full tests and high-severity dependency audit gate), and real PostgreSQL workflow lease-concurrency integration. Main push checks for the merge also passed.
- Assistant workflow list/get/create now reports `workflow_executor_disabled` / `queued_workflow_executor_disabled` and explicitly names the scheduled workflow executor, avoiding the false implication that the cron scheduler itself is stopped. This is a terminology correction only; no flag or execution behaviour changed.
- Fresh read-only production Supabase check at 2026-12-31 02:57:34 UTC: scheduler heartbeat `success`, 409 ms, zero dispatched/claimed/completed/retried/failed jobs, no error code. Inventory remains 19 durable jobs (zero queued/active), 4 workflows, 4 workflow steps, zero pending/active steps.
- Config nuance: current main `wrangler.toml` has `WORKFLOW_EXECUTOR_ENABLED="false"`, but `keep_vars=true` preserves dashboard-managed runtime variables. Historical `docs/WORKFLOW_ENGINE.md` records an owner-approved production enablement on 2026-12-28. Therefore repository default alone does not establish the live Cloudflare flag; obtain current Cloudflare active-version/environment evidence before claiming the deployed workflow-step executor is enabled or disabled. The healthy heartbeat proves cron tick, not that a workflow step ran; there was no queued work in the inspected snapshot.
- AI Brain audit: core instruction playbooks already require inspect-before-create, structured decomposition, module handoffs, durable jobs, idempotency/checkpoints, evidence status and completion verification. Assistant exposes task/project/job/workflow tools and a bounded consolidated `workspace_snapshot`. Workflow plans currently support only 8 read-only actions and do not yet execute drafts or internal mutations. This is the next safe engineering seam: improve plan-to-task handoff and completion verification, with tests and no migration or executor toggle until the live flag is confirmed.
- Corrected stale wording below: the PR #129 follow-up is merged, not awaiting CI/review. Production deployment of PR #129 and active Cloudflare serving version remain unverified from available evidence. Migration 0069 remains unapplied. No emails, external messages, publishing, provider collection or financial actions occurred.


## AI Brain task verification slice — 2026-12-31

- Added branch `feat/assistant-task-verification-read-tool` with a new owner-scoped read-only Assistant tool `tasks_get`. It validates the task UUID, reads one exact task through the authenticated owner JWT/RLS, returns the persisted description/status/priority/dates, and returns a clear not-found result. It is classified `observe`; it performs no writes and requires no migration.
- Updated the planning playbook to require exact-ID readback after task creation/status changes and to verify the expected artifact against acceptance criteria before marking a task done. Updated autonomous operating manual and regression tests.
- This improves the plan → persisted task → verify loop. It does not implement autonomous task execution or prove the workflow-step executor is live. PR/CI status must be checked before merge; production deployment must be verified separately.


## 2026-12-31 — PR #130 exact task readback CI passed

- PR #130 opened: `feat(assistant): add exact task verification read tool` (`feat/assistant-task-verification-read-tool`), latest head `02ed74f9b5da1ecb2fbd4f9f58c0a12b842cc616`, based directly on current main with no divergence.
- Added `tasks_get` as a read-only `observe` capability. It validates the UUID and retrieves one exact owner-owned task through the authenticated JWT/RLS path, including description, status, priority and timestamps. Updated Assistant planning instructions to read back exact task IDs after creation/status changes and verify acceptance criteria before marking done.
- Exact-head CI all passed: TypeScript typecheck; full GiGo checks including build, database bundle check, full test suite (including 527 tests), YAML validation and high-severity dependency audit; real PostgreSQL workflow lease-concurrency integration.
- PR #130 remains open and unmerged. No database migration, production setting, workflow executor, external messaging or financial permission changed. Production deployment/runtime verification is separate and not yet confirmed.


## 2026-12-31 — Assistant task writes now self-verify (PR in progress)

- New branch `feat/assistant-task-write-readback` makes `tasks_create` and `tasks_update_status` immediately read the exact task back through the authenticated owner JWT/RLS path after a successful write. Create compares title, description, project, initial status and priority; status update verifies the persisted status.
- If readback fails or mismatches, the tool still returns the write result and exact task ID plus an explicit `verification.verified=false` warning telling GiGo not to retry blindly. This avoids hidden partial success and duplicate tasks. The existing `tasks_get` remains available for later inspection.
- This is a bounded internal workspace improvement: no schema migration, no external action, no workflow executor setting change. Await PR/CI review before merge and verify deployment separately.


## 2026-12-31 — PR #130 merged; PR #131 task-write verification review

- Correction to the earlier PR #130 checkpoint above: PR #130 is now merged into `main` as `fcacc3ca558355231ccc835d7e281251ab09a491` from exact head `c9b83ccd1c86a1914379b7a72211d5c09269ccc5`. Its main-push checks passed. The `tasks_get` read-only exact-ID tool is therefore part of main source.
- PR #131 (`feat/assistant: verify task writes with immediate readback`) is the follow-on change. It adds authenticated owner/RLS readback after task creation and status updates, compares persisted values, and preserves the write result/task ID with `verified:false` if verification fails so GiGo does not blindly retry.
- PR #131's previously tested head was `e4617a465a714491594f006d399b1ec766e9f672`; exact-head checks passed with 528 tests, typecheck/build/database bundle, zero dependency vulnerabilities and PostgreSQL workflow lease-concurrency integration. This documentation correction changes the branch head, so rerun and confirm CI against the new exact head before merging.
- PR #131 is not yet merged at this checkpoint. No schema migration, workflow executor toggle, external messaging, publishing or financial permission change. Production deployment, active Cloudflare traffic/version and live runtime verification remain separate and unconfirmed.


## 2026-12-31 — PR #130 merged; PR #131 task-write verification review

- Correction to the earlier PR #130 checkpoint: PR #130 is merged into `main` as `fcacc3ca558355231ccc835d7e281251ab09a491` from exact head `c9b83ccd1c86a1914379b7a72211d5c09269ccc5`; main-push checks passed. The read-only exact-ID `tasks_get` tool is now in main.
- PR #131 is the follow-on: authenticated owner/JWT/RLS readback after task creation and status updates, persisted-value comparisons, and preservation of the write result/task ID with `verification.verified=false` if readback fails so GiGo does not blindly retry.
- The prior PR #131 exact head passed 528 tests, typecheck/build/database bundle, zero dependency vulnerabilities and PostgreSQL workflow lease-concurrency integration. This docs-only correction requires a fresh exact-head CI pass before merge.
- PR #131 is not yet merged at this checkpoint. No schema migration, workflow executor toggle, external messaging, publishing or financial permission change. Production deployment, active Cloudflare traffic/version and live runtime verification remain unconfirmed.


## 2026-12-31 — PR #131 merged; live scheduler rechecked

- PR #131 merged by squash as `11149b776c0aabfa55a1d673a9dd2b5bf7ebc939`. Its final exact head `44dc4974121fe1d00c02feac8599bc7352119e7c` passed all required PR checks: GiGo checks, TypeScript typecheck and PostgreSQL workflow lease-concurrency integration. The full checks include typecheck/build/database bundle, tests and dependency audit. PR #130 remains merged as `fcacc3ca558355231ccc835d7e281251ab09a491`.
- Task verification pair is now on main: read-only exact task tool `tasks_get`, plus immediate owner/JWT/RLS readback after `tasks_create` and `tasks_update_status`. Failed/mismatched readback preserves the exact task ID and warns against blind retries.
- Fresh production Supabase read-only snapshot at 2026-12-31 03:16:34 UTC: scheduler heartbeat `success`, 689 ms, zero dispatched/claimed/completed/retried/failed jobs, no error code. One enabled `Daily Command Briefing` schedule is set for 07:00 Africa/Lagos; next run recorded as 06:00 UTC. All 19 durable jobs are completed (zero pending/processing/failed); all 4 workflows and all 4 workflow steps are completed.
- Production migration ledger currently includes timestamped entries through migration 0068; migration 0069 remains unapplied. This was a read-only inspection; no database writes or migration applications occurred.
- The heartbeat confirms the scheduled cron is ticking, not that the separate workflow-step executor is enabled. Current Cloudflare active version/traffic and live UI verification after PR #131 merge remain unconfirmed. Do not describe merged source as deployed until independently verified.
- No emails, external messages, publishing, collection batches, payment or financial actions were performed. Financial execution remains prohibited.


## 2026-12-31 — Cloudflare production rollout confirmed from owner dashboard

- Owner-provided Cloudflare Production > Deployments view shows active `gigo-api` deployment Version ID `b984a1fc`, 100% traffic, 0 req/sec and 0% error rate; deployed Dec 31, 2026 at 03:19:09 UTC.
- Deployment history shows the PR #131 task-write verification release as Ready (`282a012e`, 03:16:25 UTC), followed by documentation-only main deployments `6fbf8aad` and active `b984a1fc`. Thus the task verification source was built and the current active deployment is the subsequent main build.
- This confirms production deployment/traffic allocation from the Cloudflare dashboard, not an authenticated live UI test of Assistant task creation/readback. Next perform owner-authenticated smoke tests in GiGo: create one harmless test task, verify the returned ID/readback fields, update its status and verify again, then clean up only if the UI supports safe deletion and owner approves.
- Do not treat 0 req/sec as an error; it is a snapshot. No external messages, publishing, collection batches or financial actions were performed.


## 2026-12-31 — Authenticated production task lifecycle smoke test passed

- Owner ran the GiGo Assistant smoke test in the authenticated production UI after the task verification rollout.
- tasks_create created the requested harmless test task; the Assistant then called tasks_get with the exact returned task ID and confirmed the persisted title, description, status, priority and timestamps matched the creation result.
- tasks_update_status changed that same task from todo to in_progress; a fresh exact-ID tasks_get confirmed the persisted status and unchanged description/priority. This verifies create → exact readback → status update → exact readback in the live Assistant.
- The test task remains in_progress; no deletion or completion transition was performed. Ask the owner before cleanup or any further change.
- This closes the authenticated production runtime smoke-test gate for PRs #130/#131 task verification. It does not prove autonomous workflow-step execution or durable retry/idempotency.
- Follow-on test-only PR #132 adds registry ↔ runtime ↔ autonomy action-class parity checks. PR #132 is open; exact-head CI is pending/in progress. No runtime behavior, schema, migration, feature flag, provider setting, deployment, external action or financial permission changed.
- Financial execution remains permanently prohibited; external outreach, publishing and collection side effects remain separately gated.


## 2026-12-31 — PR #133 merged: Assistant autonomy registry parity

- PR #133 (https://github.com/StanLeeSTT/GiGo/pull/133) merged by squash as 2a7dd832cca1b30181e95f59f7c7437334cd15e5 from exact head 00c6a9e9f13649fb3adbd8ce8538c1c45da92353.
- Adds regression tests requiring every available Assistant registry capability to have an explicit safe autonomy classification, and every model-exposed runtime tool to remain classified as observe/analyse/draft/internal_execute. Existing model-definition ↔ registry ↔ runtime-handler parity remains covered.
- All exact-head required checks passed: GiGo checks (run 52894625133: typecheck, build, DB bundle check, full npm test suite and high-severity dependency audit gate), TypeScript typecheck (run 52894625125) and real PostgreSQL workflow concurrency (run 52894625128).
- The initial PR #132 was closed unmerged after the branch needed to be rebased onto documentation-only main commits; PR #133 replaced it with the same test change on the current main base. No runtime code, database schema, migration, owner policy, feature flag, provider setting or deployment behavior changed.
- No external actions or financial operations were performed. Financial execution remains permanently prohibited.


## 2026-12-31 — durable task-write idempotency design started

- PR #133 is merged as `2a7dd832cca1b30181e95f59f7c7437334cd15e5`; all exact-head checks passed. The live authenticated Assistant task lifecycle smoke test also passed: task create/readback and status update/readback.
- Code inspection found an important remaining retry gap: `tasks_create` performs a direct owner-authenticated insert and immediate exact-ID readback, but has no durable idempotency key. Readback does not prevent duplicate insertion when a committed write's response is lost and the logical call is retried.
- Started branch `feat/task-write-idempotency-mainline` from current main and added `docs/TASK_WRITE_IDEMPOTENCY_DESIGN.md`. This is a design-only checkpoint; no runtime code, migration, database or production setting changed.
- Proposed contract: owner-scoped atomic create; same key + same normalized payload returns the same task ID; same key + different payload fails closed; distinct owners are isolated; exact post-write readback remains mandatory. Do not deduplicate by title or description.
- Proposed DB implementation is additive: nullable task idempotency key + payload fingerprint, unique partial owner/key index, narrowly granted authenticated `SECURITY INVOKER` RPC relying on existing RLS. Verify grants and Data API exposure. Production migration requires separate owner approval; do not apply migration 0069 or any new migration without approval.
- Next: review request identity propagation in the Assistant runtime so retries reuse a stable key; implement migration/RPC, runtime mapping, audit semantics and real PostgreSQL concurrent duplicate/RLS tests. Keep workflow-step executor read-only/gated. No external actions; financial execution remains hard-denied.


## 2027-01-01 — PR #134 task-create idempotency implementation in review

- PR #134: https://github.com/StanLeeSTT/GiGo/pull/134. Branch `feat/task-write-idempotency-mainline`. Current head at checkpoint: `e7cf2ecf61a4ca33d47edcb909a17a6b6a61bf15` (verify latest head before any merge).
- Added migration `0070_task_create_idempotency.sql`: owner-scoped unique task idempotency key, immutable normalized payload snapshot, SECURITY INVOKER task-create RPC, same-key/same-payload replay returns the original row, same-key/different-payload fails closed, and project ownership validation.
- Strengthened retry identity after review found DB-generated message IDs are not stable across retried HTTP submissions. Browser now generates one request UUID outside the auth-refresh retry closure and reuses it. Migration adds a unique owner/request-id index and `gigo_get_or_create_assistant_message` RPC so repeated submissions recover the same user-message row. Assistant task idempotency key is derived from owner + stable request UUID + deterministic tool-call position.
- Assistant tasks_create now uses `gigo_create_task` then independently calls exact-ID readback; result exposes `already_exists` to distinguish replay from first insert. Missing stable request identity fails closed for task creation rather than silently claiming retry safety.
- Added static regression assertions in `tests/assistant-live-workspace.test.mjs` for client request identity, runtime RPC wiring, immutable DB idempotency and grants.
- CI on initial PR head had a GiGo checks failure at collection engine tests (typecheck/build/db bundle succeeded in that run); a later full CI run is queued/in progress for updated head. PostgreSQL concurrency workflow also needs review for this task-specific migration; existing workflow concurrency tests do not by themselves prove task-create concurrency.
- Important remaining verification: inspect CI logs/results; add/run real PostgreSQL task-create concurrency, same-key replay, payload-conflict, cross-owner isolation, RLS and function-grant tests; review migration SQL and RPC index inference. Do not merge until exact-head required checks and task-specific DB tests pass.
- Migration 0070 is not applied to production. No Supabase production writes, Cloudflare deployment, workflow executor flag change, external messaging, publishing or financial operation occurred. Financial execution remains hard-denied; workflow steps remain read-only/gated.


## 2027-01-01 — PR #134 extended with real PostgreSQL task idempotency tests

- PR #134 now includes `tests/task-create-idempotency.integration.sh`, wired into `.github/workflows/workflow-db-concurrency.yml` using a separate fresh PostgreSQL database. It tests same-key replay, different-payload conflict, per-owner key isolation, chat request UUID replay/conflict, narrow function grants, and two-session concurrent task creation.
- Integration runner's first attempt failed before running the test because `createdb` used the local Unix socket; workflow now invokes it with TCP host/user/password. Recheck the latest run for the actual migration/integration result.
- A prior exact-head GiGo checks run passed (typecheck, build, DB bundle, npm test and dependency audit) at commit `4ca7a71503eb76c36c3247091af2bfb7877d1be1`. The separate TypeScript workflow was also green at that head. The task-specific PostgreSQL suite still needs a successful run on the latest commit.
- Latest code/CI workflow change at this checkpoint: `d186217b5c6d5b1016532b7af90af75beb6f2055`; PR #134 remains open and unmerged. No production migration applied and no Cloudflare deploy. Continue only after latest exact-head checks, especially task-specific PostgreSQL integration, pass.


## 2027-01-01 — PR #134 merged; production migrations 0070/0071 applied

- PR #134 merged to main via squash commit `b671ffb784cd0d17315761744a6797155f8f7ff7`. Final tested head `7a9c6b4c3ffa4c3f925ae79cbf03181ce85c66ca`; PR merge commit contains it plus final CI-only metadata update.
- Production Supabase project `evluebrvgleewebddhjl`: migrations `0070_task_create_idempotency` (version `20270101191902`) and `0071_restrict_task_idempotency_function_grants` (version `20270101192026`) successfully applied.
- 0070 adds owner-scoped unique task idempotency key and immutable payload, atomic `gigo_create_task` RPC, stable chat request UUID storage/recovery RPC, and immutable identity trigger. Browser sends request_id; runtime derives task operation identity from owner/request/tool-call position and independently reads back the exact task.
- 0071 corrects direct grants inherited from project default privileges. Production ACL verification: `gigo_create_task` and `gigo_get_or_create_assistant_message` are SECURITY INVOKER; anon=false, authenticated=true, service_role=false. Trigger function is not executable by anon/authenticated/service_role. Production task columns `idempotency_key` (text) and `idempotency_payload` (jsonb) verified present.
- Real PostgreSQL integration passed on final PR head and again on main: same-key replay, payload conflict rejection, owner isolation, stable chat request replay/conflict, restricted function grants and two-session concurrent task creation; existing workflow lease concurrency also passed.
- Main branch CI for merge commit: GiGo checks passed (typecheck, build, DB bundle, npm tests, dependency audit); Workflow database concurrency passed.
- Supabase security advisors after migration show no new findings for these RPCs. Existing unrelated baseline warnings remain (11 authenticated SECURITY DEFINER functions, six RLS-enabled tables without policies, leaked-password protection disabled); do not claim a clean overall security audit.
- Cloudflare Worker deployment is NOT yet confirmed. Main merge should trigger the linked Workers build, but no Cloudflare connector is available in this session. Require a fresh Workers & Pages deployment screenshot showing the new active version before claiming production Worker rollout. Authenticated live Assistant smoke test after that deployment is still required.
- Important runtime configuration: `wrangler.toml` contains `WORKFLOW_EXECUTOR_ENABLED = "false"` but `keep_vars = true` preserves dashboard-managed variables. Do not infer the production value from wrangler.toml; inspect Cloudflare dashboard after deployment. Scheduler heartbeat and workflow-step executor are separate.
- Tool inventory from `src/assistant/registry.ts`: 62 registered tool entries, 59 marked available and 3 planned (`outreach.send`, `launch.publish`, `commerce.manage_payments`). "Available" is registry state, not proof that every external credential/provider is connected or live. External connectors and credentials still need separate readiness checks. Financial execution remains hard-denied.
- No outbound email, publishing, payment, or other external side effect was triggered. Financial execution remains prohibited; consequential external actions remain approval-gated.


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


## 2027-01-02 — Whop course publishing and image-generation checkpoint

- Verified the connected Whop seller account biz_pagcSD5ID907lo is active through the Whop connector; it currently has zero products and variants. The ChatGPT Whop connector identity is separate from GiGo's Cloudflare Worker WHOP_API_KEY; the Worker key's publishing scopes still need a live check.
- Verified Whop's native Courses app ID app_0vPZThfBpAwLo. Current Whop docs still support the legacy course-authoring endpoints POST /experiences, POST /courses, POST /course_chapters, POST /course_lessons, and PATCH /courses/{id}. Required scopes include experience:create and courses:update.
- Added pure Whop course-content manifest builder and tests. It maps GiGo's reviewed guided course into a private Courses experience, hidden course, chapters and original text lessons with partner video links and exact timecodes; it does not copy/download third-party source footage.
- Added durable-approval-gated backend actions for creating a private Whop experience, hidden course, chapters and text lessons, plus a separately approved visibility change. Product creation validates experience IDs. This is not yet a complete end-to-end upload: orchestration, persisted provider-ID reconciliation, Products UI upload action, product/variant/checkout sequence, partner email handoff and sandbox tests remain.
- CI checkpoint c5f5969 had one test failure because the implementation rejected is_public:true before it could force the provider request private. The implementation was corrected at 8ef58cd to normalize boolean input and always send is_public:false and notifications_enabled:false. Recheck CI on the latest branch head; no merge/deploy while checks are missing or failing.
- Whop webhook verification: signed webhook handler and read-only configuration/delivery diagnostics exist in GiGo. The actual webhook endpoint, enabled state, subscribed events and latest delivery outcome were not verified in this session because an authenticated owner Worker session was unavailable.
- Gmail: GiGo already has a gmail.send-only OAuth integration, encrypted token storage, owner self-test and sender identity confirmation. It does not yet send partner/campaign email; campaign sending is explicitly disabled. The ChatGPT Gmail connector is separate from GiGo's OAuth setup.
- Image generation: current Image Studio uses Cloudflare Workers AI FLUX.1 schnell text-to-image, fixed 4 steps, 400 Neuron reservation per attempt and 8,000 Neuron daily owner budget. FLUX.2 klein 4B is a candidate for image-to-image/reference edits (up to four input images, multipart) without a separate API key; test availability, real charges and quality before enabling. Preserve original property photos and do not promise generative geometry fidelity.
- Cloudflare Workers AI currently documents 10,000 free Neurons/day on Workers Free. Kaggle is an optional manually started batch GPU environment, not an always-on GiGo backend. Comfy Cloud's free trial is limited and production API requires paid plan.
- The three site-hustle projects are GiGo Property Studio (enhance authentic Airbnb/property photos, descriptions and promos while never fabricating rooms/furniture/amenities), GiGo Ad Studio (analyse and improve existing business ads; create concepts, graphics, copy, variants, social formats and video ads using authorised source material), and GiGo Shorts Studio (turn owned/authorised long videos into short clips with transcription, highlight detection, captions/subtitles and thumbnails). Use a shared image-generation service; Property Studio requires the strictest preservation safeguards, Ad Studio is the primary generative creative use case, and Shorts Studio mainly uses image generation for thumbnails.
- Next: verify latest CI; test Worker Whop API key scopes/read-only experiences; implement the full owner-approved Whop course upload orchestrator and durable provider ID/checkout reconciliation; then connect the partner link handoff to Gmail only after sender verification, suppression, shared quota, audit and owner approval; test FLUX.2 klein under the free allocation; recover the three site-hustle briefs.


2027-01-02 follow-up: added a pure resumable Whop native Courses upload-stage planner. It emits exactly one action at a time (private experience, hidden course, module chapter, text lesson), uses stable per-distribution idempotency keys, validates provider ID prefixes and resumes from persisted provider IDs. Unit tests cover stage order, resume state and malformed IDs. This planner is not yet wired into the authenticated Worker route or database reconciliation, so it does not upload anything by itself. PR #151 was subsequently verified with all three required checks passing and squash-merged into main as c24f1ec89557e83c93f0ac24bceff060795c6fc6. The merge did not deploy the Worker or apply production migrations.

2027-01-02 follow-up after merge: PR #151 is merged. New branch `feat/whop-course-upload-orchestration` starts from the merge commit. Added `buildNextWhopCourseUploadStage` in `src/product-factory/whop-course-content.ts`; it emits one deterministic idempotent Whop authoring step at a time and resumes from persisted exp_/cors_/chap_/less_ IDs. Still a pure planner, not a live uploader.
- Added `docs/SIDE_HUSTLE_STUDIOS_AND_IMAGE_ENGINE.md`, defining Property Studio, Ad Studio, Shorts Studio and creator-course image use cases, customer deliverables, rights/quality gates, shared image pipeline, model strategy and roadmap.
- Added studio classification to image-generation input and asset records; Creative Studio now lets the owner classify output as general, property, ad, shorts thumbnail, course cover or course illustration. Migration `0081_creative_studio_asset_lineage.sql` adds studio, asset role, parent asset lineage, rights status and optional actual Neuron usage. Apply migration before deploying this code.
- Added FLUX.2 Klein 4B tile-based Neuron estimator and tests. Current runtime remains FLUX.1 schnell with 400-Neuron reservations; Klein 4B remains disabled pending verified multipart/reference-image input, account availability and actual usage tests. A 1024x1024 output plus one 511x511 reference estimates 110 Neurons before safety margin using published rates; Cloudflare requires each reference to be smaller than 512x512.
- PR #153 now wires the resumable planner into owner-only Worker stage endpoints and Product Studio controls. Its current CI and PostgreSQL concurrency checks are passing; final merge/deploy state must be verified at session end.
- No real Whop product, plan, checkout, public listing, partner email, payment, paid image model or production deployment has been executed.

2027-01-02 Whop course stage API checkpoint:
- Added `POST /api/v1/creator/course-distributions/:id/next-stage`, `/prepare-approval`, and `/execute-approved` behind the verified owner and configured WHOP_OWNER_USER_ID checks.
- Each stage is created/executed through the existing immutable Whop approval ledger. The execution endpoint requires the exact saved pending approval ID and idempotency key; 202 responses and ambiguous provider outcomes remain pending for manual reconciliation, not blind retry.
- Course upload sequence is private experience -> hidden course -> module chapters -> text lessons. After authoring, the distribution planner creates a hidden Whop product linked via `experience_ids`, a hidden one-time plan, checkout, then separately approved course visibility and product visibility.
- Provider IDs for experience/course/product/variant and chapter/lesson checkpoints are persisted to the distribution row/provider_result. Migration `0082_whop_course_distribution_provider_ids.sql` adds experience/course IDs and course_published_at. Product Studio exposes Prepare next approval, Review in Operations, and Execute approved stage.
- Partner authorisation and source video evidence are rechecked both when preparing and executing a stage. Distribution status fails closed for paused/failed/reconciliation_required states. No real Whop mutations or partner emails have been made.
- PR #153 checks: GiGo checks and TypeScript typecheck passed; PostgreSQL workflow concurrency tests passed. Confirm latest run completion and merge state before proceeding. Migration 0082 must be validated/applied before production deployment.
- Next: add recovery/retry flow for rejected/expired approvals and provider reconciliation UI; verify Whop API scopes and exact course ID/response shapes in a safe test environment; add the approved partner checkout-link email draft/send flow only after sender verification and suppression/quota/audit controls; then build actual Property/Ad/Shorts service workflows and enable FLUX.2 Klein only after measured reference-image tests. GiGo sender `thegreatmind601@gmail.com` remains unconfigured until implementation review and explicit activation approval.


2027-01-02 update: PR #153 was merged to main as `c7c25f91c25709bf147f4439d4098a67622c1fbe` after GiGo checks, TypeScript typecheck and PostgreSQL workflow concurrency all passed on head `65885710d6ce0cdc0c85c9e7558866ed4d3b2541`.
- Whop course distribution is now wired to Product Studio through owner-only `next-stage`, `prepare-approval`, and `execute-approved` endpoints. It rechecks partner authorization and source video permission before prepare and execution, persists provider IDs and chapter/lesson progress, links the product to the Courses experience, creates a hidden one-time plan and checkout, and requires separate approvals for course and product visibility. This is code-level only; no Whop mutation was executed.
- Migration 0082 adds Whop experience/course IDs and course publication timestamp. Migrations 0081/0082 are merged but have not been applied to production or independently validated against the live database. Do not deploy code that uses them until database validation and migration application are completed.
- Corrected FLUX.2 Klein 4B reference constraint: each input reference must be smaller than 512x512 (up to four). A 1024x1024 output plus one 511x511 reference estimates 110 Neurons. Klein 4B uses multipart input even for text-only requests; code/runtime still uses FLUX.1 schnell until the reference-upload path and real account usage are verified.
- Side-hustle architecture doc `docs/SIDE_HUSTLE_STUDIOS_AND_IMAGE_ENGINE.md` remains the product spec. Current UI supports studio classification, not complete customer-facing service delivery. Next build actual Ad Studio workflow first, then Property and Shorts; preserve authenticity/rights rules.
- Next technical gates: test SQL migrations 0081/0082 in an isolated DB, verify Whop Worker key scopes and exact provider ID response shapes in a safe test environment, add approval rejection/expiry recovery and reconciliation UI, then complete partner email handoff with GiGo Gmail only after sender verification and explicit send approval. Sender `thegreatmind601@gmail.com` remains unconfigured. No production deploy, migration application, partner email or payment was performed.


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

- GiGo's creative image retention design is 14 days from confirmed delivery, not 14 days from generation.
- Migration 0083 adds delivery_confirmed_at, delete_after, and storage_deleted_at to creative_assets. Owner confirmation starts the exact 14-day window.
- The Worker scheduled handler is extended to remove expired objects from the private gigo-creative-private bucket in batches, using the server-side Supabase credential. It writes the deletion tombstone only after Storage confirms deletion (or reports the object already absent), so failures remain retryable.
- Image metadata is retained for audit; deleted image content is no longer readable and is omitted from normal image listings.
- Branch feat/creative-image-retention contains the implementation. It is not merged, deployed, or applied to production yet. The Image Generation UI now has an explicit Mark as delivered action and a visible expiry timestamp. Pass CI and verify cleanup before claiming it is live.


## Creative image retention — production database migration applied (2027-01-02)

- PR #158 merged to main at `06905eb572f5351a38c8a08a013a30d3fc5f33b7`; exact-head TypeScript typecheck, GiGo checks (including all 580 tests, Worker dry-run and Supabase bundle parity), and workflow DB concurrency checks passed.
- Production Supabase migration `20270102083632_creative_image_delivery_retention` was applied to project `evluebrvgleewebddhjl` and verified. The `creative_assets` table now has `delivery_confirmed_at`, `delete_after`, and `storage_deleted_at`; the 14-day consistency constraint and partial due-cleanup index exist. There were zero creative assets and zero delivered assets at verification, so no existing files were affected.
- Worker source includes the delivery confirmation UI/API and scheduled Storage cleanup, but the merged Worker code has not yet been deployed to Cloudflare. Therefore automatic deletion is not active in production until the new Worker version is deployed and a harmless authenticated smoke test confirms the route and cron cleanup. Do not claim production auto-deletion is active yet.
- No Cloudflare deployment connector or authenticated Wrangler deployment session was available in this session. Continue with Worker deployment via the configured Cloudflare release path, then verify `/api/v1/creative/assets` and cron execution. Never expose or request the Worker secrets in chat.
