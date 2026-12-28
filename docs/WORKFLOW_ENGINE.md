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
