# GiGo — Next ChatGPT Session Handoff

> Read this file and `memory.md` before doing any work. Then inspect the live GitHub branch and relevant source files. This document is a checkpoint, not a substitute for verification.

**Repository:** https://github.com/StanLeeSTT/GiGo
**Branch:** `feat/universal-collection-engine`
**Branch URL:** https://github.com/StanLeeSTT/GiGo/tree/feat/universal-collection-engine
**Latest checkpoint (2026-11-29):**
- Current feature HEAD: `cad9b38fefb557d7bb48fd18b8e115af3d551e5d`; last code-affecting commit: `2378bbb8dd3162badcf39b1bb43ccb4dca98ecd3` (Operations Centre security test correction). Subsequent commits updated only memory/handoff and PR metadata.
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

The user explicitly asked to verify whether recent feature-branch work is present on `main` and integrate it if missing. **Verified: the recent work is not on `main`.** Keep using the existing PR #1; do not create a duplicate PR.

- PR: https://github.com/StanLeeSTT/GiGo/pull/1
- Base: `main`; latest verified main HEAD: `01fd34d5bd76c94f3d77cb5437806c3f02c59a46`
- Head: `feat/universal-collection-engine`; latest verified feature HEAD: `cad9b38fefb557d7bb48fd18b8e115af3d551e5d`
- PR #1 is OPEN and DRAFT, reported mergeable=true, mergeable_state=`unstable`.
- Branch comparison: feature is 704 commits ahead and 6 commits behind main; 149 files differ in the PR comparison.
- The latest main-only commits are mostly temporary add/remove pairs for a test, provider contract and migration 0049. Main does not contain migration 0049. The feature branch does.
- Feature branch includes the Research Engine evidence/document workflows, Universal Collection Engine, Apify/Decodo adapters and quota controls, Whop read-only sales ledger, autonomy governance, outreach safeguards, workspace modules, migrations 0010–0049, one-file SQL bundle, tests, CI and project handoff documents.
- The feature README now explicitly warns the owner not to rerun the old SQL bundle through 0048; apply migration 0049 separately only after review.

### Latest CI verification

For code head `2378bbb8dd3162badcf39b1bb43ccb4dca98ecd3` and docs checkpoint `68687001c826c24d418da2db16fc421a32efb2b3`, all four GitHub Actions runs completed successfully:
- `GiGo checks` push run 46242969689: success (typecheck, SQL bundle parity, full Node tests).
- `TypeScript typecheck` push run 46242969685: success (typecheck, browser JavaScript syntax, collection tests).
- `GiGo checks` pull-request run 46242971834: success.
- `TypeScript typecheck` pull-request run 46242971836: success.
The previous 0043 bundle drift and Operations test issue are corrected. GitHub Actions are green for this exact head. The later docs-only head `cad9b38fefb557d7bb48fd18b8e115af3d551e5d` triggered new GitHub Actions reruns; fetch current check-runs before merge. This does **not** establish Cloudflare deployment success.

### Deployment gate — do not merge yet

- The PR is still draft. Its feature-branch Cloudflare Workers Build was previously reported as a failed Preview Deployment with no preview URL; the detailed build log is available only in the Cloudflare dashboard.
- Cloudflare Workers Builds can deploy automatically when the configured production branch receives a push. The default is commonly `main`, but the repository's actual production branch setting has not been verified.
- Merging PR #1 could therefore trigger a production deployment. The user has not explicitly authorized that deployment. **Do not merge, push to main, or change production-branch settings until the user confirms the Cloudflare production branch and explicitly authorizes the merge/deployment, or confirms automatic deployment has been disabled.**
- Keep PR #1 open and draft while waiting. Do not force-push, rebase destructively, or bypass checks.

### Next steps

1. Ask the owner to check Cloudflare Dashboard → Workers & Pages → `gigo-api` → Settings → Builds → Branch control and report the configured production branch / whether automatic deployment is enabled. Also request the failed Preview Deployment build log if available.
2. If production deployment is enabled on `main`, obtain explicit authorization before merging; alternatively the owner may disable automatic deployment first.
3. Once authorized, re-fetch both refs, PR state and diff; preserve any main-only changes, then merge existing PR #1 and verify `main` contains the latest feature files.
4. Update `memory.md` and this handoff after integration.
5. Do not deploy manually, run live SQL, configure secrets, activate providers, send outreach or perform financial actions without explicit authorization. The old one-file SQL bundle was already run through 0048; never rerun it. Migration 0049 remains source-only and requires separate owner-approved application.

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
