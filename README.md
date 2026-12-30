# GiGo

**GiGo is a private, single-owner AI assistant and business operating system.**

It is being built as a cloud-first, mobile-first personal workspace that can research opportunities, organise work, build products and offers, manage leads and partners, prepare compliant outreach, support customers, create marketing/creative briefs and report on saved business activity.

The long-term direction is a Jarvis-like conversational assistant with persistent context, natural voice interaction and coordinated workflows. The current product is a guarded web application and API; it is not yet a fully autonomous production service.

## Product principles

- Single owner and private workspace first.
- Zero-budget-first: free/open-source tiers only unless the owner explicitly approves a cost.
- Evidence before claims: preserve source URLs and provenance; never fabricate leads, facts, prices, delivery or earnings.
- Separate drafts, internal actions, owner approvals and external side effects.
- Durable jobs, checkpoints, retries and audit history for background work.
- Never bypass platform access controls, authentication, CAPTCHAs, robots policies or provider terms.
- Whop business management is an approved product direction, including payment operations, refunds, payouts, withdrawals and transfers where the Whop API, account eligibility and granted scopes permit them. GiGo must enforce owner authentication, explicit per-action authorization policies, durable audit records, idempotency and risk-based approval gates; no operation may be described as available until its route, tests and live provider permissions are verified.
- Never claim a task succeeded without confirmation from its authoritative system.

## Current modules

- Personal workspace: overview, projects, tasks and AI Assistant.
- Research Engine: research runs, source discovery, exact evidence passages, owner-reviewed claims, claim/evidence links, private document uploads, bounded text-layer PDF extraction with page citations, and Markdown/JSON/CSV/print-ready HTML evidence reports. Scanned-image OCR is not yet available.
- Product/Partner Studio: product ideas, partner candidates and proposals.
- Leads & CRM: prospect records and evidence.
- Offers: offer drafts and unit-economics notes.
- Marketing and Creative Studio: campaign/creative briefs and saved draft assets.
- Outreach Studio: draft campaigns, recipient eligibility review, approved templates, partnership 50/50 net-revenue terms and message queue preparation. **No live sender is connected; messages are not delivered.**
- Customers: internal support cases and unsent response drafts.
- Analytics: counts and workflow status from saved workspace records. It does not claim revenue, profit, conversion, cost or ROI without transaction data.
- Learning: private learning plans and milestones.
- Settings: AI provider pool, outbound signature and autonomy controls.

## Architecture

- Frontend: responsive static web app in `public/`.
- API/runtime: Cloudflare Worker in `src/index.ts`.
- Database/auth: Supabase Postgres and Auth, with owner-scoped access and row-level security.
- AI: provider router in `src/assistant/providers.ts`; credentials stay in Worker secrets.
- Durable background work: Supabase job tables/RPCs and Worker scheduled trigger.
- Collection engine: provider catalogue, actor schemas, provider planner, bounded runner and durable worker/store contracts. The adapter registry is intentionally empty until a provider passes verification and network-safety review. Social-platform collection is not live.

## Local development

Requirements: Node.js 22+, npm, a Supabase project, and (for Worker preview) Wrangler.

```bash
npm install
npm run typecheck
npm run build # Wrangler dry-run bundle validation; does not deploy
npm test
find public -maxdepth 1 -type f -name '*.js' -print0 | xargs -0 -n1 node --check
```

Create local Worker secrets in `.dev.vars` (do not commit this file):

```ini
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
SUPABASE_SECRET_KEY=YOUR_SUPABASE_SECRET_KEY
OWNER_EMAIL=YOUR_OWNER_EMAIL
ALLOWED_ORIGINS=http://localhost:8787
APP_ENV=development
```

Then run:

```bash
npm run dev
```

For production, configure Worker variables/secrets using Cloudflare's dashboard or `wrangler secret put NAME`. Never put real API keys in Git, browser JavaScript, issue comments or chat. The AI router accepts a server-side `AI_PROVIDER_POOL` JSON secret; only explicitly enabled free-tier provider entries should be used. Do not rotate keys to bypass provider rate limits.

## Database migrations

The canonical, versioned source of truth remains `supabase/migrations/`. Keep every individual migration file; do not delete or replace that history with a generated bundle.

For the **existing GiGo Supabase project only**, the convenience one-file SQL bundle is at `supabase/GIGO_ONE_FILE_SETUP.sql`. It includes canonical migrations `0010` through `0055` in order, plus the timestamped trigger-privilege and RLS policy performance migrations and idempotent repairs for `0002` and `0003`, with preflight and postflight checks. The current bundle is maintained for source parity and future setup references; it is **not** an instruction to replay migrations on the existing database.

**Existing-project status:** the owner confirmed that migrations `0052_supabase_private_research_storage.sql` and `0053_allow_all_research_file_types.sql` were successfully applied, and previously reported applying `0049`–`0051`; those older SQL Editor runs have not been independently introspected in the migration ledger. The live ledger independently records migration 0055 (`whop_durable_action_approvals`) plus `20261206081143_harden_trigger_function_privileges` and `20261206081350_optimize_rls_auth_initplans` as applied. Do not rerun 0055, either timestamped hardening migration, or the one-file bundle against this existing project. Manual SQL Editor runs do not automatically populate the Supabase migration ledger.

The bundle creates database objects only. It does not configure Cloudflare/R2, secrets, API providers, sender domains or deployments. CI verifies exact bundle parity for canonical migrations `0010`–`0056` plus the two timestamped security/performance migrations; the later durable-workflow migrations `0063`–`0068` are separate canonical files and are not embedded in the one-file bundle. This is not proof of live database state or deployment.
## Production readiness — important

The source code and CI are not the same as a live deployment. Before calling GiGo production-ready:

1. Confirm the exact Supabase project and migration history; apply/reconcile pending migrations deliberately.
- **Production workflow database status (2026-12-30):** Supabase project `evluebrvgleewebddhjl` has migrations `0063`–`0068` applied in order. Migrations `0067` and `0068` were applied and their RPC definitions/grants were verified. The scheduler heartbeat most recently reported `success` with zero dispatched/claimed/completed/retried/failed jobs. The Worker repository default remains `WORKFLOW_EXECUTOR_ENABLED = false`; this means the workflow executor is not activated by default.
- **Production deployment boundary:** do not infer that the latest `main` commit is serving from CI alone. Verify the active Cloudflare Worker version and traffic in the dashboard before certifying the latest UI/API changes as live.

2. Configure and verify Cloudflare Worker secrets and allowed browser origins.
3. Deploy the Worker and static assets, then verify health, authentication and every owner-scoped API.
4. Initialize the owner autonomy state. It must start globally paused; test pause and fail-closed behavior.
5. Save and verify the owner's outbound signature (`STANLEE`) after its migration is applied.
6. Run end-to-end checks for Research, CRM, offers, projects, support cases, learning, analytics and assistant tool calls.
7. Keep outbound sending disabled until provider policy, sender authentication, registered audience, lawful basis, signed inbound webhooks, suppression checks and explicit owner approvals are all implemented and tested.
8. Keep Universal Collection Engine adapters disabled until each integration has verified permissions, quota accounting, DNS/IP and redirect protections, rate limits and provenance tests.
9. Verify backups, recovery, monitoring, secrets rotation and a rollback plan.

## Outreach terms and controls

Partnership proposals must state a 50/50 split of net revenue attributable to the agreed partnership, after only direct costs both parties approve and document in advance. This is not a split of gross revenue or all company revenue. Attribution, eligible revenue, costs, responsibilities, payment records/timing, refunds, duration and exit terms must be defined before a binding agreement. GiGo cannot accept counteroffers, sign contracts, promise earnings or make financial commitments.

Automatic outreach is not enabled. Campaign preparation does not send messages. A guarded Resend adapter exists as unregistered code only; there is no send worker, webhook route or configured sender. Publicly visible contact details do not automatically create marketing permission. See [outbound provider adapter readiness](docs/OUTBOUND_PROVIDER_ADAPTER_READINESS.md) for the implementation safeguards and activation checklist.

## Decodo Web Data API (optional)

GiGo includes an opt-in Decodo adapter for public-page metadata collection. Add `DECODO_API_KEY` as a trusted GitHub Actions/worker secret; never place it in Supabase tables, source code, browser settings or chat. The batch workflow reads optional `DECODO_API_KEY` and `APIFY_API_TOKEN` from GitHub Actions repository secrets (never Cloudflare/browser variables). Register Decodo from the Research Collection panel. Registration stores only fixed non-secret metadata and starts `configured`; add `DECODO_API_KEY` as a GitHub Actions repository secret, enable an owner-scoped monthly quota policy in Settings, then manually run the provider health workflow. Its credential check makes one Decodo `/scrape` request to `https://ip.decodo.com/json` and consumes one request from the provider allowance before marking the provider healthy. Each outbound scrape reserves one request atomically before leaving GiGo. The other official endpoints (`/search`, `/map`, `/crawl`) are not yet exposed as separate GiGo actors. Respect site terms, privacy rules and access restrictions. Decodo advertises up to 10,000 free requests per month; verify the actual account allowance in its dashboard.

## CI and one-file SQL bundle

GitHub Actions runs TypeScript typecheck, the Node test suite, browser JavaScript syntax checks and exact migration-bundle parity checks on development branches. After adding a migration, run `npm run db:bundle` to rebuild `supabase/GIGO_ONE_FILE_SETUP.sql`; run `npm run db:bundle:check` to verify that canonical migrations 0010-0056 and the two timestamped security/performance migrations are embedded exactly once and in order. Keep every individual migration file: those files remain canonical.

## License and deployment

No production deployment, third-party sender, or external social collector should be assumed from repository contents alone. Review each dependency's licence, current free-tier limits, privacy terms and acceptable-use policy before enabling it.


## Whop and Apify integration status

Whop is an approved full-business-management integration direction. Merged main provides owner-authenticated read access to products, plans, memberships and payment history, plus read-only transfer and withdrawal detail retrieval. Migration 0055 is applied and verified in the connected Supabase project. A guarded approval bridge supports product create/update/delete and membership cancel/pause/resume/uncancel through exact owner-approved requests, single-use consumption, idempotency and durable audit/reconciliation. Production Worker deployment and authenticated live Whop verification are still unconfirmed, so do not treat these routes as live until the deployed Worker is verified. Payment mutations, payouts, withdrawals, transfers, balance/ledger changes, affiliate/partner administration, disputes and API-key/webhook administration remain unsupported or disabled. Build them only against verified current Whop API documentation and the exact scopes granted to the account key. Keep all credentials server-side. Account-level eligibility and Whop's own permission checks remain authoritative. The Apify Web Scraper and Decodo Web Data API adapters are registered only when their GitHub Actions repository secrets are configured; both require an enabled monthly quota policy and a successful provider-specific health check. Register either provider in the Research Collection panel. Apify health verification uses its read-only `GET /v2/users/me` endpoint; Decodo health verification uses one billable `/scrape` request. Neither credential is stored in Supabase or browser code. Apify also requires a provider-enforced `maxTotalChargeUsd` ceiling. Both quota policies default to disabled. See [the integration handover](docs/WHOP_APIFY_INTEGRATION.md) before configuring either service.


## Product direction and private Telegram

- [Single-owner always-on operating system and Product Factory blueprint](docs/GIGO_PERSONAL_AUTONOMY_AND_PRODUCT_FACTORY.md)
- [AI Brain context retrieval status and limitations](docs/AI_BRAIN_CONTEXT_RETRIEVAL.md)
- [Private Telegram bot setup and commands](docs/TELEGRAM_BOT_SETUP.md)
- [Daily briefing and notification architecture](docs/DAILY_BRIEFING_VOICE_AND_WHATSAPP.md)

GiGo is currently built for one private owner. Its scheduled Worker is event-driven; it does not require an always-open browser or a machine kept awake. The Telegram implementation is feature-branch source only until approved deployment and migration setup.
