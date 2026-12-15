# GiGo Durable Job Scheduler

## Current architecture

GiGo uses one Cloudflare Worker with a one-minute Cron Trigger. The trigger is event-driven; it does not keep a process running continuously. Supabase is the durable source of truth for schedules, jobs, approvals, notifications and operation events.

The scheduled handler performs these bounded steps:

1. Dispatch due interval, daily and weekly schedules into durable jobs.
2. Atomically claim at most one due job through the database RPC.
3. Load only the owner's relevant workspace context for the job category.
4. Use the existing free-only AI provider router to prepare an internal report.
5. Save the report, provider metadata, token usage, operation event and an in-app notification.
6. Retry transient failures with a delay, or mark a job failed after five attempts.

The one-minute trigger reduces the normal polling delay for newly queued jobs to approximately one minute or less, plus execution time. It is not instant event delivery and does not keep GiGo running as a permanent process. We deliberately keep the worker to one AI job per tick until real usage and free-tier limits have been measured.

The job runner supports internal work only. It cannot send email, contact partners or leads, publish content, spend money, enter agreements or change account settings. Those capabilities remain approval-gated and are not implemented by this worker.

## Required activation steps

The scheduler needs the Supabase database migration and a backend-only elevated API key:

1. Apply `supabase/migrations/0009_durable_job_scheduler.sql` in the Supabase SQL Editor. It creates two SECURITY DEFINER RPC functions and grants execution only to the `service_role`.
2. In Cloudflare Worker `gigo-api`, configure the Supabase secret API key as a Worker secret named `SUPABASE_SECRET_KEY`. The code also retains compatibility with the legacy `service_role` JWT under `SUPABASE_SERVICE_ROLE_KEY`. Do not use the anon/publishable key. Never put an elevated key in GitHub, browser code, a normal Worker variable, screenshots or chat.

Supabase secret API keys authenticate as the `service_role` Postgres role and bypass RLS. They must remain server-side. The worker explicitly filters owner data by `user_id` before loading it.

After the migration and secret are configured, deploy the Worker so Wrangler applies the Cron Trigger in `wrangler.toml`. The trigger runs every minute in UTC; daily and weekly schedule calculations use each schedule's configured timezone (the Operations Centre currently saves Africa/Lagos).

## Recovery and limits

- Only one job is claimed per one-minute run to keep free-tier work bounded and avoid consuming several provider calls at once.
- Jobs are claimed atomically with `FOR UPDATE SKIP LOCKED` to avoid two worker invocations taking the same job.
- Jobs abandoned in processing for more than 20 minutes are recovered.
- A job gets at most five attempts.
- Provider quota/rate-limit failures wait one hour before retrying; other transient failures wait five minutes.
- A completed report is saved in the job's `progress.result` field and surfaced through an in-app notification.
- Crossref and OpenAlex results are metadata discovery only. They are not full-text verification.
- A saved schedule is not proof of execution. The Operations Centre should show actual job records and events before reporting that a routine ran.

Cloudflare documents Cron Triggers at one-minute granularity. Its Free Workers plan has a 10 ms CPU limit per Cron invocation and a limit of five Cron Triggers per account; GiGo uses one trigger. Network wait time is not CPU time, but the worker must still remain within the platform's execution limits.

## Supported job categories

- `research_scan`: fetches public Crossref and OpenAlex metadata, saves discovered records to a new Research Engine brief as unreviewed evidence, and asks the configured model to assess the metadata. It does not verify full text or automatically validate claims.
- `business_review`: reads the owner's saved research, products, offers and CRM leads.
- `daily_briefing`: reads the owner's tasks, pending approvals, recent jobs and operation events.
- `lead_review`: reviews the owner's CRM leads and must respect every do-not-contact flag.
- `custom`: performs an internal task described by the owner.

This first runner stores reports for owner review. It does not automatically turn recommendations into external actions.


## Runtime health and heartbeat

The Worker persists one non-secret heartbeat row in `public.scheduler_heartbeat` after each configured Cron tick. It records the tick timestamp and outcome, duration, dispatched/claimed/completed/retried/failed job counts, and a bounded error code. It never stores credentials, authorization headers, raw provider payloads or stack traces.

Migration `0056_scheduler_runtime_heartbeat.sql` creates the singleton table and grants access only to the service role. The Worker uses its server-side Supabase secret key to update and read the row. The owner-authenticated endpoint `GET /api/v1/operations/health` returns safe health metadata; the browser never receives the elevated key.

The Operations Centre derives four states:
- `ready`: database probe and credential are available and the latest persisted tick succeeded within five minutes.
- `degraded`: the latest tick failed or the heartbeat is older than five minutes.
- `not_configured`: the server credential or heartbeat-table database probe is unavailable.
- `unknown`: the database is reachable but no valid persisted heartbeat exists.

A missing or unapplied migration will appear as an unavailable health probe, not as a healthy scheduler. A missing Worker credential is reported as not configured. The one-minute Cron declaration alone is never treated as runtime evidence.

Migration 0056 is source-only on the current feature branch and has not been applied to the live Supabase project. Do not run the historical one-file setup bundle against the existing database. Apply the standalone migration once, only after explicit owner approval and a live schema check.

## Reliability regression coverage

The test suite now asserts that schedule dispatch locks enabled due rows, computes daily/weekly runs in the configured IANA timezone, and uses an idempotency key; generic claims use `FOR UPDATE SKIP LOCKED`, a strict job-type allowlist and a five-attempt ceiling; stale processing jobs recover after 20 minutes; retries are delayed; and cancellation does not claim to interrupt a job already in processing. These are source/SQL invariant tests, not a substitute for a live concurrent database load test.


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
