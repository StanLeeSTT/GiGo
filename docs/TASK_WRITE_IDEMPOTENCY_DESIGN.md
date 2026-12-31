# Task write idempotency — implementation design

Status: design checkpoint on branch `feat/task-write-idempotency-mainline` (2026-12-31). This document is not a migration and changes no production data or runtime behavior.

## Problem

The Assistant currently creates tasks with a direct authenticated PostgREST insert and then reads the returned exact task ID back. This verifies persistence when the response arrives. It does not prevent duplicate task rows if the insert commits but the HTTP/tool response is lost and the same logical operation is retried.

Workflow-plan creation already has a database-enforced owner-scoped idempotency key. Task creation does not. Do not use title/description matching as deduplication: two intentionally distinct tasks may have identical text.

## Desired contract

1. First request with key K and payload P inserts exactly one task and returns its ID plus `already_exists=false`.
2. A retry by the same owner with K and the same normalized payload returns the same task ID and persisted row with `already_exists=true`; it does not insert another row.
3. Reuse of K by the same owner with a different normalized payload is a hard conflict. Never silently return a task for a different request.
4. Different owners may use the same key without seeing or colliding with each other's rows.
5. A missing/invalid key fails closed for the idempotent create path. No title-based deduplication fallback.
6. The Assistant still performs an independent exact-ID readback after the RPC and compares persisted fields. Idempotency and readback solve different failure modes and both are required.

## Database approach

- Add nullable `idempotency_key` and a payload fingerprint (or equivalent immutable request snapshot) to `public.tasks` for backward compatibility with existing rows.
- Add a unique partial index on `(user_id, idempotency_key)` where the key is not null.
- Add a narrowly scoped owner-authenticated RPC such as `public.gigo_create_task(...)`.
- Prefer `SECURITY INVOKER` so existing task RLS remains authoritative. The function derives owner identity from `auth.uid()`; it never accepts an owner ID from the caller.
- Normalize accepted fields in one place, compute a stable fingerprint from the normalized payload, insert with conflict-safe semantics, and on conflict select the existing owner-visible row.
- If the existing fingerprint differs, raise a stable conflict error. If it matches, return the original task ID and current persisted row.
- Revoke function execution from `PUBLIC` and `anon`; grant only the authenticated role required by the application. Verify function grants, RLS behavior, and Data API exposure explicitly.
- Keep the migration forward-only and additive. Do not apply it to production without separate owner approval.

## Runtime and audit contract

- Add an idempotency key to the Assistant task-create input or derive it server-side from a durable immutable request/tool-call identity. It must remain stable across retries of the same logical call; a fresh random key on every retry defeats the design.
- Never derive keys from titles, descriptions, timestamps, or mutable UI text.
- Preserve the existing durable autonomy policy check and required pre-action audit. Record whether the operation was newly created or an idempotent replay without logging secrets.
- After the RPC returns, call the exact-ID read path and compare title, description, project, initial status, priority, due date and completion state.
- If readback fails, preserve the task ID and return `verification.verified=false` with a clear instruction to inspect that ID rather than retry with a new key.
- A payload/key mismatch is a terminal conflict requiring inspection, not an automatic retry.
- Status updates remain separate. Preserve exact readback and ensure repeated `done` updates do not create misleading completion timestamps. Evaluate a dedicated operation ledger only if retry semantics require it.

## Required tests before merge

1. First create inserts one task and returns exact persisted values.
2. Same owner + same key + same payload returns the same task ID; row count remains one.
3. Same owner + same key + different payload is rejected and leaves the original row unchanged.
4. Different owners can reuse the same key without cross-owner visibility or collision.
5. Missing/invalid key is rejected by the new path.
6. Concurrent requests with the same owner/key/payload produce exactly one row and the same ID for all callers (real PostgreSQL, two independent sessions).
7. RLS and function grants prevent anonymous, unauthenticated, and cross-owner access.
8. Runtime tests prove the key remains stable for a retried logical tool call and exact readback still runs.
9. Audit failure prevents the write; readback failure preserves the ID and reports unverified state.
10. Existing task behavior and legacy rows remain compatible.

## Rollout gates

- Exact-head TypeScript, full GiGo test/build/DB-bundle/dependency checks, and real PostgreSQL concurrency/RLS integration must pass.
- Review migration SQL and function grants before merge.
- Merge does not authorize applying the migration. Production migration application requires explicit owner approval, followed by read-only schema/grant verification.
- Deploy Worker code only after the migration is applied in the correct order; verify active Cloudflare version and authenticated live retry behavior.
- Keep `WORKFLOW_EXECUTOR_ENABLED` unchanged and keep the workflow-step allowlist read-only throughout this slice.
- No external messages, outreach, publishing, payments or financial execution. Financial execution remains hard-denied.

## Current checkpoint

The authenticated production Assistant smoke test for create → exact readback → status update → exact readback passed on 2026-12-31. The test task ID `47bf899f-c987-4619-ad4d-ca5686132646` remains `in_progress` pending the owner's cleanup decision. PR #133 is merged. This branch currently contains the design document only; implementation and exact-head CI are not yet complete.
