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

This is storage and concurrency control only. The Worker does not yet create workflow rows, call these RPCs, execute step tools, re-authorize against live autonomy settings, verify tool side effects, or expose workflow controls in Operations Centre. Migration 0063 is a standalone incremental migration and is not applied by CI or included in the historical one-file baseline bundle. Apply it only after a separate live schema review and explicit owner approval.


## Third implementation slice: owner workflow creation and read tools

Standalone migration `0064_owner_workflow_creation.sql` adds `gigo_create_workflow`. It is a narrowly granted SECURITY DEFINER RPC because workflow tables are not directly writable by browser roles. The function derives the owner from `auth.uid()`, rejects unauthenticated callers, validates the bounded plan and dependency graph, enforces an explicit read-only action allowlist, and atomically inserts the parent workflow and all steps. It rejects reused idempotency keys when the submitted plan differs.

GiGo now exposes `workflows_create`, `workflows_list` and `workflows_get` assistant tools. Creation is restricted to `projects_list`, `tasks_list`, `research_list`, `products_list`, `partners_list`, `leads_list` and `offers_list` (plus `workspace_snapshot`) with empty input objects. The tool uses the current durable autonomy gate and a message-scoped idempotency key when the model does not supply one.

**Important:** these tools save and inspect workflow plans only. The worker executor has not yet been connected, so newly created workflows remain queued and no step has run. The next slice must implement a bounded worker that re-authorizes each step against current owner policy, writes an audit decision before execution, uses the lease-token RPCs, stores results/evidence and verifies completion. Until then, the assistant must not say a workflow is running or completed.


## Fourth implementation slice: scheduled read-only worker

`src/operations/workflow-worker.ts` now implements one bounded step per scheduler tick. It uses the atomic claim RPC and then re-reads the owning user's global pause state and `observe` policy for every step. Missing pause state, a paused owner, missing/disabled policy, approval-required policy, or an action outside the explicit read-only allowlist blocks the step. The worker writes an idempotent autonomy audit decision before reading owner data, scopes every data query by the claimed `user_id`, stores a bounded result plus SHA-256 evidence, and finalizes only through the lease-token RPC. A stale lease is never reported as successful.

Supported worker actions: `projects_list`, `tasks_list`, `research_list`, `products_list`, `partners_list`, `leads_list`, `offers_list`, and `workspace_snapshot`. The workspace snapshot records per-module availability and truncation and derives Learning-prefixed projects rather than duplicating the whole Projects module. No AI tool calls, draft writes, internal mutations, external messages, publishing, account changes, or financial operations are executed by this worker.

The scheduled integration is fail-closed behind `WORKFLOW_EXECUTOR_ENABLED=true`. The default is disabled; `wrangler.toml` does not enable it. This is deliberate because migrations 0063 and 0064 are committed but have not been applied. The owner must separately review/apply both migrations and explicitly enable the Worker flag before any queued workflow can execute. If the flag is off, plans remain queued. If the schema is missing after the flag is enabled, the scheduler logs the failure and continues its existing work.

Tests cover paused-owner denial, audit-before-read ordering, owner filtering, unsupported-action denial, result evidence, and stale lease rejection. This worker is read-only and bounded to one step per cron tick.


## Fifth implementation slice: pause-aware claim eligibility

Standalone migration `0065_pause_aware_workflow_claims.sql` tightens the claim RPC itself. It joins the current owner control row and observe policy before selecting a candidate. A paused owner, missing governance row, disabled observe scope, or approval-required observe scope is not claimed, so a paused workflow does not burn retry attempts or leases. The Worker still re-reads the same policy after claim to handle a pause/policy change racing with the claim.

Migration order is 0063, 0064, then 0065. None is applied to production by this branch.

The production Wrangler config explicitly sets `WORKFLOW_EXECUTOR_ENABLED = "false"`. The scheduler exits before attempting a claim unless the variable is explicitly changed to `"true"`. This flag is intentionally not enabled by this PR. Enabling requires the owner to review/apply migrations 0063, 0064 and 0065 in order, then separately approve the production flag change.


## Sixth implementation slice: owner workflow lifecycle controls and Operations Centre progress

Migration `0066_workflow_owner_controls.sql` adds an authenticated, owner-bound `gigo_control_workflow` RPC for pause, resume and cancel. It locks the owner-owned workflow row, validates state transitions, writes a durable autonomy audit event and never permits a browser role to write workflow tables directly. Resume is rejected when any step has failed, blocked or been cancelled; those plans need an explicit repair/replan rather than silently skipping work. Cancel marks pending steps cancelled and leaves any already-processing read-only step visible because it cannot be safely interrupted mid-query.

The Operations Centre adds a durable workflow list with per-step progress, status, errors and owner controls. The API uses the signed-in owner's JWT for RLS-protected reads and the authenticated RPC for transitions. It does not expose service-role credentials. This feature is gated by migration 0066; do not enable the controls until that migration is applied and CI passes. The scheduled executor remains disabled by `WORKFLOW_EXECUTOR_ENABLED=false`.
