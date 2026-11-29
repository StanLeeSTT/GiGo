# GiGo — Next ChatGPT Session Handoff

> Read this file and `memory.md` before doing any work. Then inspect the live GitHub branch and relevant source files. This document is a checkpoint, not a substitute for verification.

**Repository:** https://github.com/StanLeeSTT/GiGo
**Branch:** `feat/universal-collection-engine`
**Branch URL:** https://github.com/StanLeeSTT/GiGo/tree/feat/universal-collection-engine
**Last known documentation commits (2026-11-29):**
- `f6b93532fc7ad722a698194bca0092a858debb82` — memory refresh
- `37e775a5eb619ce758ec303271d3a1042c4ffb0b` — Decode candidate restored to blueprint
- `d6ca22bd91b6f1d15799710d9fa255a6d98b51b9` — memory records blueprint update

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

The current active task is a read-only Supabase security review of four tables:
- `jobs`
- `approval_requests`
- `notification_events`
- `operation_schedules`

The user was already given a read-only SQL diagnostic to return:
- column definitions from `information_schema.columns`
- non-internal trigger definitions from `pg_trigger`

**Wait for the user's results if they have not supplied them.** Do not ask them to repeat previous grants/RLS audits. After receiving results, inspect the corresponding API routes, worker handlers, SQL function definitions and source migrations. Only make a narrowly targeted change if a concrete privilege/policy gap is demonstrated. Preserve service-role worker operations and owner isolation.

Do not rerun `supabase/GIGO_ONE_FILE_SETUP.sql`. The user reported it was successfully run in Supabase SQL Editor. SQL Editor execution does not necessarily update `supabase_migrations.schema_migrations`. Keep canonical migration files; do not delete them. Distinguish live Supabase facts reported by the user from GitHub source state.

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
