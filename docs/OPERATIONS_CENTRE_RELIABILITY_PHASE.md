# Operations Centre Reliability Phase

Status: implementation merged to main at `d0703f80f0f6fbd2129a96361678240f454e99cb`; production activation remains pending. Migration 0056 has not been applied and no Worker deployment has been performed.

Baseline reviewed: `main` at `d0703f80f0f6fbd2129a96361678240f454e99cb` (2026-12-15), including planning/orchestration, reviewed research claims, integration readiness, scheduler health and browser voice improvements.

## Existing implementation verified

- Cloudflare Worker has a one-minute Cron trigger in `wrangler.toml`.
- The durable scheduler dispatches due schedules and claims jobs through database RPCs.
- `gigo_claim_due_jobs` is intentionally allowlisted to `research_scan`, `business_review`, `daily_briefing`, `lead_review`, and `custom`.
- The documented worker uses a server-only Supabase elevated key (`SUPABASE_SECRET_KEY`, with legacy `SUPABASE_SERVICE_ROLE_KEY` compatibility).
- The worker is bounded to one AI job per tick, has five attempts, recovers jobs left processing for 20 minutes, and applies delayed retries for quota/transient failures.
- Owner-facing Operations APIs authenticate the session and route mutations through `gigo_operations_mutate`; audit events are read-only to authenticated clients and appended by the trusted Worker.
- Existing tests cover owner scoping, mutation RPC security, schedule validation, cancellation/approval behavior, and evidence quality of briefing/review jobs.

## Verified gaps and unknowns

- The production database currently has no enabled schedules. Existing completed jobs do not prove that the Cron-triggered worker is currently running.
- The presence of the Cron declaration in source does not prove that the latest code is deployed or that the required elevated Worker secret is configured.
- The current UI and API need an explicit, evidence-backed scheduler health state; avoid presenting configuration as operational health.
- The current runner is an internal-work runner. It is not a general external-action dispatcher.
- No new migration should be introduced until the implementation's schema needs and current migration history are reconciled.

## Phase objectives

### 1. Scheduler health and observability

Implement an owner-authenticated health view with distinct states:
- `ready`: required configuration is present and a recent successful scheduler heartbeat is persisted.
- `degraded`: configured, but last run failed or is stale beyond the documented threshold.
- `not_configured`: required server-side scheduler credential or database RPC is unavailable.
- `unknown`: health cannot be established; never infer success from a Cron declaration alone.

Persist only non-secret operational metadata: heartbeat timestamp, run outcome, claimed/completed/failed counts, duration, and a bounded error code. Never return credential values, authorization headers, raw provider responses, or stack traces to the browser.

### 2. Durable job lifecycle

For each job, make the lifecycle observable: pending, claimed/processing, waiting for quota, waiting for worker, awaiting approval (where supported), completed, failed, or cancelled. Preserve atomic claiming and owner scoping. Every retry must remain idempotent and bounded.

Add tests for:
- duplicate Cron invocations and concurrent claims;
- worker interruption and stale processing recovery;
- retry delay and maximum attempts;
- quota exhaustion without tight retry loops;
- cancellation racing with claim/finish;
- malformed or unsupported job types failing closed;
- notification deduplication and accurate final status.

### 3. Schedule reliability

Verify interval/daily/weekly due-time calculation across time zones and daylight-saving transitions. Ensure disabled schedules never dispatch, duplicate schedule ticks do not create duplicate jobs, and schedule edits validate the complete resulting row. Surface next due time and last successful run from persisted records, not client calculations alone.

### 4. Notifications and operator controls

Verify that notifications are deduplicated, owner-scoped, and reflect persisted job outcomes. Keep global pause, per-schedule disable, job cancellation, and approval decisions auditable. A pause must prevent new work from being claimed without silently discarding already persisted work.

### 5. Safe capability boundary

Do not add external dispatch or financial execution as part of scheduler reliability. Outreach, publishing, and money movement remain separate capability projects with explicit policy, consent, limits, idempotency, audit, kill switches, and end-to-end provider tests. Unknown tool/job types remain denied.

## Implementation sequence

1. Add pure scheduler-health state derivation and unit tests.
2. Add a server-side heartbeat/health record using the existing trusted Worker path; reconcile schema and migration history first.
3. Expose a minimal owner-authenticated health API that reports status and safe metadata only.
4. Add Operations Centre UI for scheduler health, last heartbeat, last outcome, and actionable configuration guidance.
5. Add lifecycle/concurrency/retry/schedule tests above.
6. Update `docs/DURABLE_JOB_SCHEDULER.md`, `memory.md`, and `docs/NEXT_SESSION_HANDOFF.md` with exact shipped behavior and activation state.
7. Run the complete test suite, TypeScript, Worker build, SQL bundle parity, and exact-head CI. Do not deploy or activate production execution until the user explicitly authorizes it and production prerequisites are verified.

## Acceptance criteria

- The UI never labels the scheduler healthy merely because Cron is declared.
- A fresh successful heartbeat is required for `ready`.
- Missing secrets/configuration are reported without exposing values.
- Health endpoints are owner-authenticated and do not use the service-role key in browser requests.
- Concurrent invocations cannot claim the same job.
- Failed/quota-limited jobs retry only within the bounded policy.
- All operations remain owner-scoped, auditable, cancellable, and fail-closed.
- No external outreach, publishing, or financial side effect is enabled by this phase.


## Implementation checkpoint — 2026-12-13

- Added pure health derivation and six deterministic unit tests.
- Added standalone migration `0056_scheduler_runtime_heartbeat.sql`: singleton heartbeat row, non-negative counters, bounded error-code format, RLS enabled, and table privileges restricted to `service_role`.
- Added Worker heartbeat persistence after configured scheduler ticks and owner-authenticated `GET /api/v1/operations/health`; response contains only safe status/counters/timestamps.
- Replaced the fixed “Background runner active” banner with live health states. The UI no longer treats a configured Cron trigger or a completed historical test job as proof of current health.
- Added structural regression tests for the endpoint, table privileges, heartbeat metadata and UI.
- The migration is not applied to production. The feature branch is not merged or deployed. Continue with exact-head CI, integration and concurrency/retry/schedule coverage before release.


## Verification update

The branch now includes regression tests for the existing scheduler's atomic dispatch/claim, retry, recovery, cancellation and schedule-validation invariants. Exact-head CI at `39bfc0dd96ff9669e5aab68d906bb8a47cc0882d` passed: 334/334 tests, typecheck, Worker dry-run build, SQL bundle parity and the high-severity dependency audit gate (0 vulnerabilities). PR #40 remains draft; migration 0056 is unapplied and no production deployment has occurred.


## Scheduler heartbeat regression-test correction — 2026-12-13

- A CI run on intermediate commit `54ee1316cc395e5673ae2e2ed064f266dd2249b6` exposed escaped-newline syntax errors in the new `tests/scheduler-heartbeat.test.mjs`. Corrected the test file; no production source change was required for that failure.
- Current branch HEAD: `45960e613bf2351a9434ae1c44b3950b011e9cc6`.
- Exact-head GiGo checks run `49142920005`: success — 335/335 tests, TypeScript, Wrangler Worker dry-run build, canonical Supabase bundle parity (migrations 0010–0056 plus timestamped migrations), and high-severity dependency audit gate (0 vulnerabilities).
- Exact-head TypeScript typecheck run `49142919986`: success.
- PR #40 remains open and draft; no merge, deploy, or live migration. Migration 0056 is source-only and unapplied.
- Continue by reviewing full diff, then next operations lifecycle and UI improvements. Preserve no external execution and no production changes absent explicit approval.

## Operations Centre UI refinement and exact-head verification — 2026-12-13

- Operations Centre schedule form no longer offers event-driven schedules because the current dispatcher does not execute event schedules. Weekly routines now expose a weekday selector instead of silently defaulting to Monday. Schedule cards show both next and last run times.
- Removed the static “background runner available” queue label; the page now directs the owner to the evidence-backed scheduler health status.
- Added `tests/operations-schedule-ui.test.mjs` for supported schedule choices, weekday selection and run-history display.
- Exact branch HEAD: `184685b5d50a82e894f838c6641539c6e5f78b96`.
- Exact-head GitHub Actions:
  - GiGo checks run `49143262227`: success — 338/338 tests, Worker Wrangler dry-run build, TypeScript within the full checks, canonical Supabase bundle parity through migration 0056, and dependency audit gate (0 vulnerabilities).
  - TypeScript typecheck run `49143262259`: success.
- Live Supabase read-only check: `public.scheduler_heartbeat` does not exist; enabled schedules = 0; processing jobs = 0. No live SQL mutation was run.
- PR #40 remains open, draft and unmerged. No Worker deployment or production migration. The heartbeat migration remains unapplied. Whop remains parked and unchanged.
- Known verification boundary: SQL tests assert source invariants, not real concurrent database load or Cloudflare Cron execution. After separate explicit approval, the release path is standalone migration 0056, then Worker deployment, then confirm the first persisted heartbeat and health API before enabling any schedules. Do not run the historical one-file setup bundle against the existing Supabase project.


## Operations Centre scheduler heartbeat carried onto current main — 2026-12-15

- Replacement branch `feat/operations-centre-reliability-v2` carries the scheduler heartbeat and health endpoint from original PR #40 onto current main after the assistant intelligence merges. Original PR #40 remains a stale draft and will be superseded once the replacement is verified.
- Includes migration `0056_scheduler_runtime_heartbeat.sql`, canonical one-file bundle regeneration through migration 0056, worker heartbeat persistence, authenticated `GET /api/v1/operations/health`, health-state derivation, Operations Centre UI and tests.
- Health is derived only from server-side credential presence, a successful private heartbeat-table probe and a recent persisted tick. Cron declaration alone is never treated as proof of execution.
- Migration 0056 is source-only and NOT applied to the live Supabase project. This branch must not be deployed as a fully healthy scheduler until migration 0056 is separately applied and the Worker has its server-side Supabase credential. No live SQL, secret mutation, merge or deployment.
