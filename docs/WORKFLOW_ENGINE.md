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


## Fourth implementation slice: scheduled read-only worker

`src/operations/workflow-worker.ts` now implements one bounded step per scheduler tick. It uses the atomic claim RPC and then re-reads the owning user's global pause state and `observe` policy for every step. Missing pause state, a paused owner, missing/disabled policy, approval-required policy, or an action outside the explicit read-only allowlist blocks the step. The worker writes an idempotent autonomy audit decision before reading owner data, scopes every data query by the claimed `user_id`, stores a bounded result plus SHA-256 evidence, and finalizes only through the lease-token RPC. A stale lease is never reported as successful.

Supported worker actions: `projects_list`, `tasks_list`, `research_list`, `products_list`, `partners_list`, `leads_list`, `offers_list`, and `workspace_snapshot`. The workspace snapshot records per-module availability and truncation and derives Learning-prefixed projects rather than duplicating the whole Projects module. No AI tool calls, draft writes, internal mutations, external messages, publishing, account changes, or financial operations are executed by this worker.

The scheduled integration is fail-closed behind `WORKFLOW_EXECUTOR_ENABLED=true`. The default is disabled; `wrangler.toml` does not enable it. This is deliberate because migrations 0063 and 0064 are committed but have not been applied. The owner must separately review/apply both migrations and explicitly enable the Worker flag before any queued workflow can execute. If the flag is off, plans remain queued. If the schema is missing after the flag is enabled, the scheduler logs the failure and continues its existing work.

Tests cover paused-owner denial, audit-before-read ordering, owner filtering, unsupported-action denial, result evidence, and stale lease rejection. This worker is read-only and bounded to one step per cron tick.


## Fifth implementation slice: pause-aware claim eligibility

Standalone migration `0065_pause_aware_workflow_claims.sql` tightens the claim RPC itself. It joins the current owner control row and observe policy before selecting a candidate. A paused owner, missing governance row, disabled observe scope, or approval-required observe scope is not claimed, so a paused workflow does not burn retry attempts or leases. The Worker still re-reads the same policy after claim to handle a pause/policy change racing with the claim.

Migration order is 0063, 0064, then 0065. None is applied to production by this branch.

The production Wrangler config explicitly sets `WORKFLOW_EXECUTOR_ENABLED = "false"`. The scheduler exits before attempting a claim unless the variable is explicitly changed to `"true"`. This flag is intentionally not enabled by this PR. Enabling requires the owner to review/apply migrations 0063, 0064 and 0065 in order, then separately approve the production flag change.


## 2026-12-28 — production workflow executor checkpoint

- PR #98 merged to main as `c7945bdea84f1d5e726d836a820e2c2b52f91a18`; exact-head CI and TypeScript checks passed.
- Supabase production project `evluebrvgleewebddhjl`: applied migrations 0063, 0064 and 0065 in order. The migration history records `20261228094702`, `20261228094705`, and `20261228094706`. Verified workflow tables, three RPCs, and RLS on both workflow tables.
- Production `WORKFLOW_EXECUTOR_ENABLED=false` remains unchanged. No workflow execution, email, external message or financial action was performed.
- PR #99 (`feat/workflow-lifecycle-controls`) adds owner-only workflow pause/resume/cancel API and Operations Centre progress UI plus migration 0066. It is open; migration 0066 is not applied. The PR must remain unmerged until the owner separately authorizes migration 0066 and the RPC is verified.

## Sixth implementation slice: owner workflow lifecycle controls

PR #99 (`feat/workflow-lifecycle-controls`) adds an owner-authenticated `GET/PATCH /api/v1/operations/workflows` API and Operations Centre progress UI. The page shows workflow status, step progress, errors and owner-only Pause, Resume and Cancel actions.

Migration `0066_workflow_owner_controls.sql` adds the authenticated, owner-bound `gigo_control_workflow` RPC. It locks the owner-owned workflow row, validates state transitions and writes an autonomy audit event. Resume is rejected if a step has failed, blocked or been cancelled; those plans need explicit repair/replanning. Cancel marks pending steps cancelled and leaves any already-processing read-only step visible because it cannot be safely interrupted mid-query. Pause prevents future claims while an already-processing step may finish. Migration 0066 is not applied and needs separate owner approval before merge/application.

The migration also adds `workflow_steps_parent_owner_idx(workflow_id,user_id)` to cover the composite parent/owner FK flagged by the Supabase performance advisor. Production `WORKFLOW_EXECUTOR_ENABLED=false` remains unchanged.


## Seventh implementation slice: owner lifecycle controls and executor activation

PR #99 merged to main as `3175679adc88ae56e2d09528d185593f62a6dff2`. Migration `0066_workflow_owner_controls` was applied to production on 2026-12-28 (history version `20261228095945`). It adds owner-authenticated pause/resume/cancel controls, writes autonomy audit events for transitions, and adds `workflow_steps_parent_owner_idx`. Verified the SECURITY DEFINER RPC `gigo_control_workflow(uuid,text)` is executable by `authenticated` only; `anon` and `service_role` cannot execute it.

The owner explicitly approved enabling the scheduled read-only workflow executor. `wrangler.toml` was changed to `WORKFLOW_EXECUTOR_ENABLED = "true"` in commit `85ed0d818395e23f9cd5c1a18a1b7a14fe131ad8`. This flag only enables the already-bounded workflow tick inside the existing scheduled Worker. The tick executes at most one step and only from the read-only allowlist, rechecks current owner pause state and enabled non-approval `observe` policy, writes an autonomy audit decision before owner-scoped data reads, and finalizes using the lease token. No AI calls, drafts, internal writes, external messages, publishing, account changes or financial actions are in scope.

At the time of this documentation update, GitHub push CI for `85ed0d8` is still being checked and Cloudflare production deployment plus the first post-deploy tick/heartbeat have not yet been independently verified. Do not claim runtime activation until both are confirmed. No emails, external messages or financial actions were executed.


### Production activation verification — 2026-12-28

The Cloudflare Workers production build for `gigo-api` on commit `85ed0d818395e23f9cd5c1a18a1b7a14fe131ad8` succeeded and returned deployed Version ID `2c46846e-9a2d-4a79-858f-5d86453f5974`. The deployed `wrangler.toml` sets `WORKFLOW_EXECUTOR_ENABLED = "true"`. A post-deployment Supabase scheduler heartbeat was observed at `2026-12-28 10:01:35.670 UTC` with `last_outcome=success` and no error code. The scheduled runtime is therefore active. No workflows were queued at the time of verification, so no workflow step ran. The executor remains bounded to one eligible read-only allowlisted step per cron tick and checks the current owner pause state and observe policy before reads. GitHub `GiGo checks` and `typecheck` passed on the follow-up test update commit `a3e9dfce8fabc4fa0b8d9dbbbf274fa68bc30182`. No email, external message, publishing or financial action was performed.
\n\n## Workflow transient retry hardening — 2026-12-29\n\nThe bounded read-only workflow worker now schedules a database-backed retry for clearly transient read failures (timeouts, network failures, HTTP 429 and HTTP 5xx) instead of immediately failing the step. The existing finish RPC enforces the 5–3600 second retry-delay bounds and max-attempt ceiling; this change uses the existing 300-second delay. Non-transient validation, unsupported-action and result-size failures remain terminal. A stale lease still cannot finalize a step. Regression tests cover transient retry scheduling and terminal result-size errors.\n\nBranch `fix/workflow-transient-read-retries` is open for exact-head CI. No migration, feature flag, provider setting, production deployment or external action changed.

### Retry classifier precision follow-up — 2026-12-29
A follow-up regression review found the transient-error regular expression had over-escaped word-boundary tokens, preventing numeric HTTP 429/5xx matching. Corrected the expression and removed malformed-response classification from the transient set. Added an explicit HTTP 503 retry test. Timeout/network retry coverage remains. This follow-up must pass exact-head CI before merge.
