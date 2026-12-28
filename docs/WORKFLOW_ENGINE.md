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
