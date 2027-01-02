# GiGo Internal Workflow Engine — implementation boundary

## First implementation slice: deterministic plan validation

The workflow-plan module validates a bounded dependency graph before persistence or execution. It enforces:

- Versioned plans with 1–20 steps.
- Unique step identifiers and stable per-step idempotency keys.
- Valid action names and object inputs.
- Dependency references that exist, do not repeat, and are acyclic.
- Fail-closed action classification: only observe, analyse, draft and internal_execute actions are eligible for an internal workflow.
- Explicit denial of external_execute, financial and unknown actions.
- Deterministic topological ordering and selection of steps whose dependencies are durably completed.

The selector is intentionally pure. It does not claim to provide distributed locking, leases, persistence, retries, checkpoint recovery or side-effect verification. A production runner must re-read and re-authorize each action against the current owner policy, claim a step atomically in the database, enforce a lease and idempotency constraint, persist evidence/checkpoints, and verify the resulting state before marking a step completed.

## Next implementation stages

1. Persist workflow and step records with owner foreign keys, unique workflow/step idempotency constraints, status checks and RLS.
2. Add atomic claim/lease/recovery RPCs and concurrency tests.
3. Add a dedicated bounded internal worker that invokes only registered assistant tools and re-authorizes immediately before each call.
4. Persist checkpoints and tool results; on ambiguous side effects, stop and mark the step for owner review rather than replaying.
5. Add pause/resume/cancel and Operations Centre progress/history.
6. Keep email, partner contact, publishing, account changes and financial execution outside the internal worker. External actions require their separate explicit approval path; financial execution remains hard-denied.

No database migration is applied by this implementation slice. No workflow is enqueued or executed by this module.


## Second implementation slice: durable storage and lease RPCs

Standalone migration `0063_durable_workflows.sql` adds owner-scoped `workflows` and `workflow_steps` tables. Steps store their registered action name/class, validated input, dependencies, workflow-scoped idempotency key (up to 280 characters to accommodate the workflow UUID and step identifier), attempt bounds, lease token/expiry, result, evidence and error state. A composite foreign key ties every step's `workflow_id` and `user_id` to the same parent workflow.

- Authenticated owners receive read-only RLS access; direct client writes are revoked. The trusted service role receives table CRUD and is the only role allowed to execute the workflow claim/finish RPCs.
- `gigo_claim_workflow_step` atomically claims one dependency-ready step with `FOR UPDATE SKIP LOCKED`, a new random lease token and a bounded lease duration. Expired leases can be reclaimed with a new token; exhausted attempts become failed; dependants of failed steps become blocked.
- `gigo_finish_workflow_step` accepts only the current, unexpired lease token. It can complete, fail, block or retry a step; retry delay and attempts are bounded. Stale workers cannot finalize a step after another worker has reclaimed its lease.
- External, financial and unknown action classes are excluded by the database constraint as a second boundary behind plan validation.

This was the storage-only boundary at the time PR #96 was merged. Follow-on owner creation tools and the bounded read-only scheduled Worker are now on main. Migrations 0063–0065 were applied to production on 2026-12-28 after explicit owner authorization and verified in migration history. The Worker remains disabled by the production feature flag pending a separate activation decision.


## Third implementation slice: owner workflow creation and read tools

Standalone migration `0064_owner_workflow_creation.sql` adds `gigo_create_workflow`. It is a narrowly granted SECURITY DEFINER RPC because workflow tables are not directly writable by browser roles. The function derives the owner from `auth.uid()`, rejects unauthenticated callers, validates the bounded plan and dependency graph, enforces an explicit read-only action allowlist, and atomically inserts the parent workflow and all steps. It rejects reused idempotency keys when the submitted plan differs.

GiGo now exposes `workflows_create`, `workflows_list` and `workflows_get` assistant tools. Creation is restricted to `projects_list`, `tasks_list`, `research_list`, `products_list`, `partners_list`, `leads_list` and `offers_list` (plus `workspace_snapshot`) with empty input objects. The tool uses the current durable autonomy gate and a message-scoped idempotency key when the model does not supply one.

**Important:** plan creation stores a validated workflow; the scheduled read-only Worker now exists on main. It is still inert while `WORKFLOW_EXECUTOR_ENABLED=false`. The assistant must inspect persisted workflow and step status before claiming work has started or completed.


## Fourth implementation slice: scheduled policy-gated workflow worker

`src/operations/workflow-worker.ts` implements a bounded step on each scheduled tick. It uses the atomic claim RPC and re-reads the owner pause state and current autonomy policies for every step. Missing policy, a paused owner, approval-required policy, invalid input, or an action outside the explicit allowlist blocks the step. The worker persists an autonomy audit decision before data access, scopes every data query and mutation by the claimed `user_id`, stores bounded results plus SHA-256 evidence, and finalizes only through the lease-token RPC. A stale lease is never reported as successful.

Supported observation actions: `projects_list`, `tasks_list`, `research_list`, `products_list`, `partners_list`, `leads_list`, `offers_list`, and `workspace_snapshot`.

Supported internal execution action: `tasks_update_status`. It accepts exactly a task UUID and one of the allowed task statuses, requires the owner's current `internal_execute` policy to be enabled without approval, writes an autonomy audit record first, performs an owner-scoped state assignment, and reads the exact task back before marking the step complete. Replays are safe because the action sets a target state rather than creating a new record; completion timestamps are preserved on a repeated `done` request.

Migration `0072_allow_idempotent_internal_task_workflows` extends the owner-authenticated workflow-creation RPC with this exact input schema and stores the step's action class as `internal_execute`. It must be applied to production before the new internal action can be created there. The Worker repository setting now enables the minute scheduler; production activation still depends on the deployed Worker configuration and available Supabase service credential. External sends, publishing, account changes and financial operations remain outside this executor.
## Fifth implementation slice: pause-aware claim eligibility

Standalone migration `0065_pause_aware_workflow_claims.sql` tightens the claim RPC itself. It joins the current owner control row and observe policy before selecting a candidate. A paused owner, missing governance row, disabled observe scope, or approval-required observe scope is not claimed, so a paused workflow does not burn retry attempts or leases. The Worker still re-reads the same policy after claim to handle a pause/policy change racing with the claim.

Migration order is 0063, 0064, then 0065. All three were applied to production on 2026-12-28 after explicit owner authorization and verified in migration history.

The production Wrangler config explicitly sets `WORKFLOW_EXECUTOR_ENABLED = "false"`. The scheduler exits before attempting a claim unless the variable is explicitly changed to `"true"`. This flag is intentionally not enabled by this PR. Enabling requires the owner to review/apply migrations 0063, 0064 and 0065 in order, then separately approve the production flag change.


## 2026-12-28 — production workflow executor checkpoint

- PR #98 merged to main as `c7945bdea84f1d5e726d836a820e2c2b52f91a18`; exact-head CI and TypeScript checks passed.
- Supabase production project `evluebrvgleewebddhjl`: applied migrations 0063, 0064 and 0065 in order. The migration history records `20261228094702`, `20261228094705`, and `20261228094706`. Verified workflow tables, three RPCs, and RLS on both workflow tables.
- Production `WORKFLOW_EXECUTOR_ENABLED=false` remains unchanged. No workflow execution, email, external message or financial action was performed.
- PR #99 (`feat/workflow-lifecycle-controls`) subsequently merged as `3175679adc88ae56e2d09528d185593f62a6dff2`; migration 0066 was applied to production on 2026-12-28 (history version `20261228095945`) and its owner-only RPC grants were verified.

## Sixth implementation slice: owner workflow lifecycle controls

PR #99 (`feat/workflow-lifecycle-controls`) adds an owner-authenticated `GET/PATCH /api/v1/operations/workflows` API and Operations Centre progress UI. The page shows workflow status, step progress, errors and owner-only Pause, Resume and Cancel actions.

Migration `0066_workflow_owner_controls.sql` adds the authenticated, owner-bound `gigo_control_workflow` RPC. It locks the owner-owned workflow row, validates state transitions and writes an autonomy audit event. Resume is rejected if a step has failed, blocked or been cancelled; those plans need explicit repair/replanning. Cancel marks pending steps cancelled and leaves any already-processing read-only step visible because it cannot be safely interrupted mid-query. Pause prevents future claims while an already-processing step may finish. Migration 0066 was applied to production on 2026-12-28 after separate owner approval.

The migration also adds `workflow_steps_parent_owner_idx(workflow_id,user_id)` to cover the composite parent/owner FK flagged by the Supabase performance advisor. Production `WORKFLOW_EXECUTOR_ENABLED=false` remains unchanged.


## Seventh implementation slice: owner lifecycle controls and executor activation

PR #99 merged to main as `3175679adc88ae56e2d09528d185593f62a6dff2`. Migration `0066_workflow_owner_controls` was applied to production on 2026-12-28 (history version `20261228095945`). It adds owner-authenticated pause/resume/cancel controls, writes autonomy audit events for transitions, and adds `workflow_steps_parent_owner_idx`. Verified the SECURITY DEFINER RPC `gigo_control_workflow(uuid,text)` is executable by `authenticated` only; `anon` and `service_role` cannot execute it.

The owner explicitly approved enabling the scheduled read-only workflow executor. `wrangler.toml` was changed to `WORKFLOW_EXECUTOR_ENABLED = "true"` in commit `85ed0d818395e23f9cd5c1a18a1b7a14fe131ad8`. This flag only enables the already-bounded workflow tick inside the existing scheduled Worker. The tick executes at most one step and only from the read-only allowlist, rechecks current owner pause state and enabled non-approval `observe` policy, writes an autonomy audit decision before owner-scoped data reads, and finalizes using the lease token. No AI calls, drafts, internal writes, external messages, publishing, account changes or financial actions are in scope.

At the time of this documentation update, GitHub push CI for `85ed0d8` is still being checked and Cloudflare production deployment plus the first post-deploy tick/heartbeat have not yet been independently verified. Do not claim runtime activation until both are confirmed. No emails, external messages or financial actions were executed.


### Production activation verification — 2026-12-28

The Cloudflare Workers production build for `gigo-api` on commit `85ed0d818395e23f9cd5c1a18a1b7a14fe131ad8` succeeded and returned deployed Version ID `2c46846e-9a2d-4a79-858f-5d86453f5974`. The deployed `wrangler.toml` sets `WORKFLOW_EXECUTOR_ENABLED = "true"`. A post-deployment Supabase scheduler heartbeat was observed at `2026-12-28 10:01:35.670 UTC` with `last_outcome=success` and no error code. The scheduled runtime is therefore active. No workflows were queued at the time of verification, so no workflow step ran. The executor remains bounded to one eligible read-only allowlisted step per cron tick and checks the current owner pause state and observe policy before reads. GitHub `GiGo checks` and `typecheck` passed on the follow-up test update commit `a3e9dfce8fabc4fa0b8d9dbbbf274fa68bc30182`. No email, external message, publishing or financial action was performed.


## Workflow transient retry and preflight recovery — merged

The bounded read-only workflow worker now schedules database-backed retries for recognizable transient read, owner-policy preflight, and pre-execution audit-write failures. The database finish RPC enforces bounded retry delays and maximum attempts; the worker requests a 300-second delay. Non-transient validation, unsupported-action and result-size failures remain terminal or blocked fail-closed. No workspace data is read before current policy checks and pre-execution audit persistence succeed.

PR #110 added transient read retries, PR #111 corrected HTTP 429/5xx classification, and PR #112 added transient policy/audit preflight recovery. Each was merged after exact-head CI. No external or financial actions were added.

### Retry classifier precision follow-up — 2026-12-29
A follow-up regression review found the transient-error regular expression had over-escaped word-boundary tokens, preventing numeric HTTP 429/5xx matching. Corrected the expression and removed malformed-response classification from the transient set. Added an explicit HTTP 503 retry test. Timeout/network retry coverage remains. This follow-up must pass exact-head CI before merge.


## Current canonical state — 2026-12-30

- Production Supabase migration history confirms migrations 0063, 0064, 0065 and 0066 were applied on 2026-12-28 after explicit owner approval. Migrations 0067 (`0067_resume_completed_workflows.sql`) and 0068 (`0068_serialize_workflow_claims_with_lifecycle.sql`) are in GitHub main but remain unapplied pending separate explicit owner approval.
- PR #114 merged the 0067 resume-state correction as `3d50b351344ee590aa95741f5f617edc8364d94c`. Resume now derives `running` when a step is still processing, `queued` when pending work remains, and `completed` when every step is already complete. Do not apply 0067 without the owner's separate approval.
- PR #115 merged a real PostgreSQL 16 integration suite as `2d7cd9d836b2cabdbb5afc65f21f6f55ee03d063`. It uses two independent database sessions to test concurrent claim exclusion, expired-lease reclaim, stale-token fencing and current-token completion against actual migrations 0063 and 0065.
- PR #116 extended that suite and merged as `4bcfc4c49e5e65c239cc95dd6939994dfbb85b61`. It verifies owner pause, approval-required observe policy and disabled observe policy prevent claims, and expired leases at the attempt ceiling become terminal failed. Re-enabling unpaused, enabled, non-approval observe policy allows a pending step to be claimed.
- Both PRs #115 and #116 passed exact-head checks and post-merge main checks, including PostgreSQL integration, full GiGo checks, TypeScript typecheck, Worker build, SQL bundle check, unit tests and dependency audit gate.
- Current repository `wrangler.toml` sets `WORKFLOW_EXECUTOR_ENABLED = "false"`. This is the safe default. Do not infer the live Cloudflare flag or active serving version from GitHub configuration alone.
- The owner's latest supplied Cloudflare screenshot showed active version `9e959f5a` (commit `5055bb8a5d112ae1ab3af40aeb8ed83401eea240`, PR #113), 100% traffic and 0% errors; it also showed manual deployment `eb7dca91` as Ready but not active. No later dashboard evidence confirms PRs #114–#119 are deployed. The screenshot showed 0 req/sec at capture time, which is not a workflow execution test.
- The worker remains limited to the internal read-only allowlist and one step per scheduler tick. These tests do not establish exactly-once semantics for future writes, emails, publishing, external integrations or financial actions. Those remain outside the executor and require separate design and approval.
- No workflow was created or run as part of PRs #114–#119. No production migration, flag, secret, email, external message, publishing or financial action was changed by those PRs.

## Next verification

1. Continue review of remaining lifecycle edge cases; the PostgreSQL CI suite now covers pause/claim serialization, owner pause/policy gating, retry exhaustion, resume and cancellation against real PostgreSQL.
2. The CI suite applies migration 0067 and exercises the already-complete resume state in an ephemeral database; this is not production migration verification.
3. Keep migrations 0067 and 0068 and any executor activation as separate approval gates.
4. Obtain fresh Cloudflare active-version evidence before describing the newest workflow code as production-live.
5. Preserve the read-only action allowlist, owner policy re-check, pre-read audit, lease fencing and bounded retry ceiling. Do not broaden to external or financial execution.


## 2026-12-30 — workflow progress visibility and pause/claim race hardening

- PR #117 reconciled this document's rollout history and merged as `042f2dbcefea787c7a6e4d476a9bbb9817f204d8`.
- PR #118 merged as `3006c38f708abb2755e2c38412ecbcd1f6a029e6`. The Operations Centre workflow view now shows pending, processing, retry-scheduled, failed, blocked and cancelled counts, plus per-step attempt budgets and persisted retry times. The owner-authenticated API exposes `run_after` but does not expose lease tokens.
- Lifecycle race review found claim selection locked the step row but not its parent workflow row, while pause/resume/cancel RPCs lock the workflow row. A claim could race through a per-workflow pause.
- PR #119 merged as `fd058bf28615377cffb879a3901795527d5ba00f` and adds forward-only migration `0068_serialize_workflow_claims_with_lifecycle.sql`. The claim candidate now uses `FOR UPDATE OF step, workflow SKIP LOCKED`, serializing claim acquisition against lifecycle RPC row locks.
- The PostgreSQL 16 CI integration now applies migrations 0066, 0067 and 0068 after the existing workflow migrations. It tests the real pause/claim race with two sessions and verifies no step attempt is consumed while pause holds the parent row lock; it also tests resume of pending work, resume of an all-complete paused workflow to completed with `finished_at`, and cancellation preserving an in-flight read-only step while cancelling pending steps.
- PR #119 exact-head GiGo, typecheck, PostgreSQL integration and Cloudflare Worker build passed. Post-merge main GiGo, PostgreSQL integration and Cloudflare Worker build passed.
- Production migrations 0063–0066 remain the applied set. Migrations 0067 and 0068 are source-only in main and have not been applied to production; each requires separate explicit owner approval.
- The repository executor default remains `WORKFLOW_EXECUTOR_ENABLED = "false"`. The active Cloudflare version after PRs #114–#119 is not confirmed by a fresh owner dashboard screenshot. Do not infer production rollout from successful preview/build checks.
- The worker remains restricted to the internal read-only allowlist. No workflow was created or run, and no email, external message, publishing or financial action occurred in these changes.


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


## 2026-12-31 — Production scheduler heartbeat and current executor state

- Read-only production query at 2026-12-31 02:51:34 UTC returned scheduler heartbeat `last_outcome=success`, `duration_ms=457`, zero dispatched/claimed/completed/retried/failed jobs and `error_code=null`.
- Production inventory at the same check: 19 durable job rows, zero queued/processing/waiting jobs; 4 workflow rows, 4 workflow steps, zero pending/processing/retry-scheduled steps. The heartbeat verifies the scheduled Worker tick, not a workflow execution (there was no eligible queued work).
- Production Supabase migration ledger independently confirms migrations 0063, 0064, 0065, 0066, 0067 and 0068 are applied. This supersedes older historical bullets in this document that list only 0063–0066 as the applied set.
- Current repository `wrangler.toml` sets `WORKFLOW_EXECUTOR_ENABLED = "false"`. The durable scheduler still runs its scheduled operations/heartbeat, but the separate bounded read-only workflow-step executor returns without claiming work unless that flag is explicitly enabled in the deployed environment. Do not conflate healthy cron heartbeat with active autonomous workflow-step execution.
- Keep the executor disabled by default. Any future enablement requires separate explicit owner approval, confirmed active Worker configuration, a narrowly scoped read-only test workflow, verified owner pause/policy gates, pre-read audit, lease fencing, retry ceiling, and a rollback plan. Never expand this executor to external messaging, publishing, financial actions or provider collection without a separate design and approval.


### Assistant status terminology clarification — 2026-12-31

The cron scheduler and workflow-step executor are separate. The cron continues scheduled operations and heartbeat persistence; `WORKFLOW_EXECUTOR_ENABLED=false` gates only the bounded workflow-step claim/execute path. Assistant tool responses should therefore say `workflow_executor_disabled` (not `worker_disabled`) and explicitly identify the scheduled workflow executor. This is a terminology correction only; it does not enable execution.


### PR #129 merged; current deployment-state interpretation — 2026-12-31

PR #129 merged as `9f1fed61be561b8fb838452b67122f03734a0354`; exact-head TypeScript, full GiGo checks and PostgreSQL lease-concurrency checks passed, as did main push checks. Assistant status strings now accurately name the workflow-step executor rather than saying the scheduled worker is disabled. No execution flag changed.

The current repository `wrangler.toml` sets `WORKFLOW_EXECUTOR_ENABLED="false"`, and `keep_vars=true` preserves dashboard-managed variables. Historical production notes record a prior owner-approved enablement on 2026-12-28. These facts are not sufficient to infer the present live Cloudflare variable: confirm the active production version and deployed variable in the dashboard before claiming the workflow-step executor is currently enabled or disabled. The 2026-12-31 02:57:34 UTC Supabase heartbeat succeeded in 409 ms with zero jobs dispatched; there were no queued workflow steps. This verifies the scheduled cron tick, not execution of a workflow step.

The next AI Brain engineering seam is a tested plan-to-task handoff and internal completion-verification loop. Existing playbooks already specify decomposition, module handoffs, inspect-before-create, checkpoints, evidence and acceptance checks. Existing durable workflow runner is limited to eight read-only actions. Do not expand it to draft writes or internal mutations without explicit design, owner-policy checks, audit, idempotency and tests; no migration 0069 or executor toggle is authorized by this documentation update.


## Backend lifecycle telemetry — 2027-01-02

- PR #155 merged to `main` as `9632a05a56921861d6999c72970088c46ff1a051` after exact-head GitHub Actions run 53270485665 passed TypeScript, Worker dry-run build, DB bundle check, full tests, YAML validation and dependency audit.
- The durable workflow Worker now emits owner-scoped `operation_events` lifecycle records for step claimed, authorized, blocked, retry scheduled, completed, failed and lease lost. Events contain workflow/step IDs, action name, attempt and a fixed source label; they deliberately exclude step inputs, result payloads, credentials and raw exception text.
- Telemetry is best-effort: a logging failure cannot weaken the existing owner policy re-check, autonomy audit-before-access, lease fencing, idempotency, or readback verification.
- Operations Centre's Backend execution monitor now includes these Worker-emitted lifecycle events alongside persisted job/workflow state and refreshes every 15 seconds while visible. This is genuine persisted Worker lifecycle telemetry, but not a general Cloudflare console-log stream or tracing for every provider/HTTP/storage operation.
- No new migration was required; events reuse the existing owner-scoped `operation_events` table.
