# GiGo — Next ChatGPT Session Handoff

> Read this file and `memory.md` before doing any work. Then inspect the live GitHub branch and relevant source files. This document is a checkpoint, not a substitute for verification.

**Repository:** https://github.com/StanLeeSTT/GiGo
**Branch:** `feat/universal-collection-engine`
**Branch URL:** https://github.com/StanLeeSTT/GiGo/tree/feat/universal-collection-engine
**Latest checkpoint (2026-11-29):**
- Last verified code/test checkpoint before this paired update: `2f11c06e4ed3a7930a16ef110d8f1ca97e353a87` (Apify/Decodo onboarding, credential verification and migration 0050).
- `memory.md` and this handoff are updated together in one documentation commit; fetch current HEAD before acting.

**Important:** Fetch current branch HEAD before editing. These SHAs are last-known checkpoint references, not a guarantee that no newer commits exist.

## User's immediate goal

The user wants GiGo brought to a safe, usable MVP by tomorrow or the following day (2026-11-30/2026-12-01), with no extension beyond that. Work autonomously where safe; don't ask routine questions. Do not sacrifice security or claim unfinished work is complete to meet the deadline.

The user is working from a Free ChatGPT account and regularly hits context-window limits. This handoff system exists so a fresh chat can continue without relying on the previous chat's context.

## Read first

1. `memory.md` — authoritative long-term product, architecture, decisions, safety constraints, database state, integration status and chronological work log.
2. `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md` — full product scope and intended capabilities.
3. `README.md` — setup, current implementation boundaries and user-facing instructions.
4. Then inspect actual source/tests/migrations for the task at hand. Never assume documentation alone proves runtime state.

## Exact next task — build first, integrate/deploy later

The user explicitly instructed: continue building GiGo; if PR #1 is not ready, finish the build first and wait before deployment. **Do not merge PR #1, push to main, or deploy.** Keep PR #1 open and draft until the user says the build is ready.

### Verified branch state

- Repository: `StanLeeSTT/GiGo`.
- Working branch: `feat/universal-collection-engine`.
- Latest verified feature HEAD before this paired docs update: `6befb165ee5bde2d364b8b00434bf4c9086335ac`.
- Main HEAD: `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`.
- Branch comparison: feature 748 commits ahead, 6 behind; merge base `1152261abad6d2eadfd4530bd7cafda5dad801d3`.
- Existing PR #1: https://github.com/StanLeeSTT/GiGo/pull/1 — OPEN, DRAFT, unmerged, base main, head feature, 158 changed files, 21,113 additions, 209 deletions, mergeable=true/clean at last check.
- Main remains unchanged. Recent feature work remains absent from main. Do not create a duplicate PR.

### Latest build completed: Research Collection workspace

- Research page now contains an owner-facing GiGo Safe Collection panel: provider registration, healthy provider selection, bounded HTTPS URL input, server-side planning, run creation, status/counter/error review, item inspection and cooperative cancellation.
- Supported actor in this UI is only `public_page_metadata`. It collects basic metadata from explicitly supplied public HTTPS pages where access is permitted; it is not a general social scraper and never logs in or bypasses controls.
- `src/collection/dispatch.ts` dispatches only the fixed `StanLeeSTT/GiGo` `collection-batch.yml` workflow on **main**. The optional Worker secret is `GITHUB_COLLECTION_DISPATCH_TOKEN`; it is not in source/browser/runner env. API reports `dispatched`, `not_configured` or `failed`; a failed dispatch leaves the durable job queued and does not claim execution.
- The GitHub workflow supports manual dispatch on the feature branch for testing and main; it defines five-minute scheduled recovery on main only when the owner sets repository variable `GIGO_COLLECTION_WORKER_ENABLED=true`. That schedule remains dormant by default.
- GitHub REST workflow dispatch requires the workflow file to exist on the repository's default branch. Since PR #1 has not been merged and main does not yet contain this workflow, the immediate dispatch path may fail until integration. This is expected/documented; do not try to work around it by dispatching unreviewed feature code.
- Missing worker actor/provider adapters now fail deterministically with a clear error rather than wasting repeated retry attempts.
- Docs updated to correct previous stale claims about module placeholders and assistant tool calling.

### Latest incremental hardening (2026-11-29)

- Feature code head tested: `058a38cbb7d3c8cde012febbea01aa9e3f0e6557`; docs-only checkpoint afterward: `4b881e1f0909d1ddb916b77bebcc860bad6ff38f`.
- `src/collection/decodo.ts`: validate provider-returned source URLs and HTML canonical URLs as public HTTPS; unsafe values are dropped/fall back to the validated submitted URL.
- `tests/collection-decodo.test.mjs`: added malicious provider URL/canonical URL regression test.
- `.github/workflows/collection-provider-health.yml`: manual health check is restricted to feature branch or main and checks out the selected allowed branch.
- `tests/collection-provider-secrets.test.mjs`: asserts the health workflow branch restriction, checkout ref and absence of paid scraper credentials.
- Four GitHub Actions checks on code HEAD `058a38cbb7d3c8cde012febbea01aa9e3f0e6557` succeeded; both full-suite logs reported 213 passed, 0 failed. The later memory/handoff-only commits are docs-only; fetch and verify fresh checks for the latest docs head before any future integration.
- The Cloudflare Workers Builds check remains failed from an earlier preview build. No preview URL, deployment or production change is confirmed. Inspect the Cloudflare dashboard build log; do not claim this issue fixed.
- PR #1 remains open/draft and unmerged. User instruction remains build-first; no merge, deployment, live SQL, secrets or provider activation.

### Latest build: Apify/Decodo registration and health verification

- Research UI can register GiGo Safe HTTP Batch, Apify or Decodo. The API accepts only a one-key allowlisted provider request and stores no credentials. New records start configured, not healthy.
- Provider health workflow is manual only. It verifies Apify with read-only `GET /v2/users/me`; Decodo with one official `POST /v1/scrape` request to `https://ip.decodo.com/json` (one request consumed). It only probes an external provider when both its provider record and matching GitHub Actions secret exist.
- Migration 0050 expands the service-role-only health promotion RPC with exact Apify/Decodo config checks. One-file SQL bundle and builder now include canonical migrations 0010–0050 (41 files).
- Exact code/test head: `2f11c06e4ed3a7930a16ef110d8f1ca97e353a87`; CI passed: 221 tests, 221 passed, 0 failed; TypeScript, SQL bundle parity, browser syntax and collection tests passed.
- Cloudflare Workers Builds preview failed for this head, build ID `3f0524da-2b49-41b9-b805-f59ffa30c6b8`; no preview URL. Dashboard logs require owner inspection.
- PR #1 remains open/draft/unmerged, 158 files, 21,113 additions, 209 deletions. Main unchanged. Feature branch 781 ahead, 6 behind.
- No live SQL or secrets were configured. Migration 0050 remains unapplied; user previously applied bundle through 0048. Never rerun bundle; later apply standalone 0049 then 0050 once each, only after owner approval.
- Next: inspect Cloudflare build log, then continue official YouTube Data API discovery and live smoke-test design. Keep build-first hold; no merge or deployment.

### Final verification and PR checkpoint (2026-11-29)

- Exact code/test checkpoint `058a38cbb7d3c8cde012febbea01aa9e3f0e6557`: four GitHub Actions checks passed; full test suite 213/213.
- Exact source checkpoint `c6487824f343a778a5852de8ab732a55ecab56bc`: four GitHub Actions checks passed; full test suite 213/213, SQL bundle parity, typecheck, browser JavaScript syntax and collection tests. Cloudflare Workers Builds preview for this head failed (build ID `f2cb9e56-815c-4a42-939d-19d87a32221a`); no preview URL was produced. Inspect the dashboard log; do not merge or deploy until resolved and owner-authorized.
- PR #1 description was refreshed to document current feature scope, 0049 standalone-only SQL warning, 213 passing tests, Cloudflare preview caveat and build-first hold. PR remains open/draft/unmerged, 156 files, 20,658 additions, 209 deletions.
- Cloudflare Workers Builds failed on an earlier preview attempt; no preview URL or deployment was confirmed. Do not treat GitHub CI as Cloudflare deployment verification.
- User explicitly instructed to finish building before deployment. Do not merge, deploy, update main, apply SQL or activate secrets/providers without separate authorization.

### Exact files changed in this build

- New: `src/collection/dispatch.ts`, `tests/collection-dispatch.test.mjs`, `tests/collection-dispatch-route.test.mjs`, `tests/collection-ui.test.mjs`.
- Updated: `src/index.ts`, `src/collection/worker.ts`, `public/research.html`, `public/research.js`, `public/styles.css`, `.github/workflows/collection-batch.yml`, `tests/collection-provider-secrets.test.mjs`, `tests/collection-worker.test.mjs`.
- Docs: `docs/PRODUCTION_READINESS.md`, `docs/UNIVERSAL_COLLECTION_ENGINE.md`, `docs/PRODUCT_PARITY_AND_PARTNER_POLICY.md`, `docs/AI_PROVIDER_POOL_AND_WORKSPACE_UX.md`, `memory.md`, this handoff.

### CI at exact feature HEAD

For `058a38cbb7d3c8cde012febbea01aa9e3f0e6557`:
- Full CI run 46288270432: success (typecheck, bundle parity, full tests).
- Typecheck/browser/collection run 46288270451: success.
- Corresponding other branch/PR runs 46288265662 and 46288265640: success.
- Full suite: 212 tests passed, 0 failed.
- The previous test run had two failing static assertions; they were corrected and the latest exact head is green.
- A Cloudflare Workers Builds preview failed on an earlier code commit and produced no preview URL. Do not claim the Cloudflare preview or deployment is fixed. GitHub Actions green is not Cloudflare deployment verification.

### Live state — do not assume

- No live Supabase SQL was run in this task.
- No Cloudflare Worker secret was configured; no GitHub PAT was created or added.
- No GitHub Actions repository variable was set.
- No collection provider was activated and no collection run was created/executed.
- Migration 0049 is committed source only, not applied to Supabase.
- User already ran the previous one-file bundle through migration 0048. Never rerun the updated bundle; after separate review/approval, apply only standalone migration 0049 once.
- PR #1 remains open/draft; no merge, main update or deployment.

### Next engineering priorities

1. Continue build-first on feature branch; fetch current HEAD and inspect code before edits.
2. Investigate the prior Cloudflare Workers Builds preview failure if the Cloudflare dashboard log is available; do not deploy.
3. Review high-value MVP gaps and implement safe source-level work: official social-platform APIs (only after verifying current permissions/terms/quotas), full Apify/Decodo provider onboarding and health checks, PDF extraction/OCR, and authenticated live smoke-test coverage.
4. Preserve all current safeguards: no login/CAPTCHA/access-control/rate-limit bypass; no real outreach; no outbound email activation; no publishing; no financial actions/money movement.
5. Keep PR #1 draft/open. Only after user confirms build readiness should integration into main and deployment be reviewed separately.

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
