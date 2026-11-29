# GiGo — Next ChatGPT Session Handoff

> Read this file and `memory.md` before doing any work. Then inspect the live GitHub branch and relevant source files. This document is a checkpoint, not a substitute for verification.

**Repository:** https://github.com/StanLeeSTT/GiGo
**Branch:** `feat/universal-collection-engine`
**Branch URL:** https://github.com/StanLeeSTT/GiGo/tree/feat/universal-collection-engine
**Latest checkpoint (2026-11-29):**
- Final feature HEAD: `68687001c826c24d418da2db16fc421a32efb2b3`; last code-affecting commit: `2378bbb8dd3162badcf39b1bb43ccb4dca98ecd3` (Operations Centre security test correction). Subsequent commits updated only memory/handoff docs.
- `memory.md` and this handoff are updated after the current CI/Cloudflare review; fetch current HEAD before acting.

**Important:** Fetch current branch HEAD before editing. These SHAs are last-known checkpoint references, not a guarantee that no newer commits exist.

## User's immediate goal

The user wants GiGo brought to a safe, usable MVP by tomorrow or the following day (2026-11-30/2026-12-01), with no extension beyond that. Work autonomously where safe; don't ask routine questions. Do not sacrifice security or claim unfinished work is complete to meet the deadline.

The user is working from a Free ChatGPT account and regularly hits context-window limits. This handoff system exists so a fresh chat can continue without relying on the previous chat's context.

## Read first

1. `memory.md` — authoritative long-term product, architecture, decisions, safety constraints, database state, integration status and chronological work log.
2. `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md` — full product scope and intended capabilities.
3. `README.md` — setup, current implementation boundaries and user-facing instructions.
4. Then inspect actual source/tests/migrations for the task at hand. Never assume documentation alone proves runtime state.

## Exact next task

The user explicitly asked to verify whether recent feature-branch work is present on `main` and integrate it if missing. The current integration path is the existing draft PR #1:
- PR: https://github.com/StanLeeSTT/GiGo/pull/1
- Base: `main`
- Head: `feat/universal-collection-engine`
- At the last review, the PR head was the latest feature commit and GitHub reported it mergeable, but CI was failing. Do not merge while CI is red.

The feature branch contains the substantial recent product work absent from `main`: Research Engine evidence/document workflows, Universal Collection Engine, migrations 0010–0049, one-file SQL bundle, Apify/Decodo quota enforcement, Whop read-only sales ledger, autonomy governance, outreach safeguards, new workspace modules, tests, CI and project handoff docs. The four commits unique to main at the first comparison were add/remove pairs for `tests/collection-apify.test.mjs` and `src/outreach/providers.ts`; inspect the current diff again because refs have moved since that comparison.

### Operations Centre security hardening (source committed, SQL unapplied)

- Live Supabase diagnostic supplied by the owner confirmed RLS enabled on `jobs`, `approval_requests`, `notification_events`, and `operation_schedules`, with owner policies and authenticated CRUD grants. This allows direct same-owner table writes to bypass API-level restrictions.
- Added `supabase/migrations/0049_operations_mutation_rpc_and_privileges.sql`. It creates `gigo_operations_mutate`, a SECURITY DEFINER RPC bound to `auth.uid()`; supports only bounded job creation/cancellation, schedule create/update with full resulting-row validation, approval create/one-way decision, and in-app notification creation.
- Migration 0049 replaces owner ALL policies with owner SELECT-only policies, revokes direct authenticated writes, retains authenticated SELECT, and narrows service_role table grants to SELECT/INSERT/UPDATE.
- `src/index.ts` routes protected Operations Centre POST/PATCH writes through the RPC and verifies the caller session for mutations. Operation event insertion remains on the existing owner-scoped authenticated path.
- Added `tests/operations-security.test.mjs`.
- Updated `scripts/build-supabase-bundle.mjs`, bundle parity test and `supabase/GIGO_ONE_FILE_SETUP.sql` through migration 0049.
- The user already ran the prior one-file bundle through 0048. **Never ask them to rerun it.** Migration 0049 must be reviewed and applied separately once. It has not been applied or deployed.

### CI status to verify

At feature HEAD `fa887001946e42e60e5ad421497822f65c2d4d2e`, TypeScript typecheck passed, but the collection test failed because the embedded 0043 SQL block was stale; `db:bundle:check` failed for the same parity drift. The bundle was regenerated and 0049 added after that run. Fetch the latest branch HEAD and latest PR workflow runs; verify the new operations security test, full Node suite, browser syntax, typecheck and bundle parity. A Cloudflare Workers Builds check also reported failure; inspect if possible and do not assume a deployment succeeded.

### Integration sequence

1. Fetch current `main`, feature branch HEAD, PR #1 state, and compare refs again.
2. Verify all latest CI checks are green and inspect any remaining failure logs.
3. Review PR #1's current diff for unintended files/conflicts and ensure the latest main-only changes are preserved.
4. PR #1 body is updated; keep it open and draft. GitHub Actions are green (typecheck, browser syntax, full Node suite and bundle parity), but the Cloudflare Workers Builds preview for head `2378bbb8dd3162badcf39b1bb43ccb4dca98ecd3` failed and produced no preview URL. Inspect the Cloudflare dashboard log if the owner can provide it.
5. Cloudflare's Workers Builds docs say pushes to the configured production branch trigger build/deploy; `main` is usually the default production branch but can be changed. A merge may deploy. The user has not authorized deployment. Do not merge PR #1 until the owner confirms the production-branch setting and explicitly authorizes the merge/deployment or disables automatic production deployment.
6. Once authorized, re-fetch main/feature refs and PR diff, then merge the existing PR #1 (no duplicate PR) and verify main contains the latest files. Update memory and handoff.
7. Do not run live SQL, configure secrets, activate providers, send outreach or perform financial actions. The owner already applied the old one-file bundle through 0048; apply only standalone migration 0049 after review, never rerun the updated bundle.

## Current high-priority known boundaries

- GiGo is a unified personal AI/business operating system, not just a scraper or CRM. Preserve the scope in the master blueprint.
- The current collection engine is not universal social scraping. Authorized platform APIs/public data only; no bypassing login, CAPTCHA, access controls, rate limits or terms.
- Decodo has an adapter scaffold/integration, but no key/request/live provider activation is confirmed. Its internal 10k monthly quota ledger is still a gap.
- Apify, Decode and other listed tools must be described according to verified integration status. Decode is an unverified candidate, not an operational provider.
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
