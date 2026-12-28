# GiGo agentic operating partner — source readiness audit

**Audit date:** 2026-12-27 (owner's local date)  
**Repository:** `StanLeeSTT/GiGo`  
**Audited source head:** `535bd0f836b2958dbacb26e69c7e13d5639ae4c7` (documentation charter PR #84 merge)  
**Scope:** source-level inspection of the central assistant, tool registry, operating instructions, context retrieval, durable scheduler/job worker, Telegram assistant and outbound foundations. This is not a live production, database, security-penetration or end-to-end audit.

## Executive finding

GiGo already has a substantial single-owner assistant foundation: model routing, a real tool-calling runtime, owner-scoped internal tools, context retrieval, durable autonomy checks/audit, jobs/schedules, research and business modules. However, the current implementation is **not yet a fully agentic, durable multi-stage operating partner**. It is best described as a permissioned conversational tool assistant with a small set of predefined background jobs.

The product charter in `memory.md` and `docs/GIGO_MASTER_PRODUCT_BLUEPRINT.md` is the intended target. Do not describe the target architecture as already implemented.

## Verified source findings

### 1. Central assistant and tools

- `src/assistant/registry.ts` declares 54 capability entries: 51 marked `available`, and three planned (`outreach.send`, `launch.publish`, `commerce.manage_payments`). "Available" means the internal handler/capability is represented in source; it does not prove policy enablement, provider health, deployment or end-to-end success.
- `src/assistant/runtime.ts` contains 51 executable tool branches and a hard-coded model tool-definition list. The assistant can call tools in up to four model/tool rounds, with at most five executed calls per round (up to 20 calls in one request). This is intentionally bounded and useful for short workflows, but it is not a durable planner that can pause and resume a complex multi-stage workflow across requests.
- Tool actions pass through a durable owner policy check and an audit write before execution; result audit is also attempted. If the required pre-action audit cannot be written, the action is not executed.
- Tool results are held in transient model tool-call history and the final assistant response is persisted. The current chat request does not provide a general persisted step-by-step workflow journal or server-side idempotent turn-recovery protocol. The browser's timeout recovery UX does not prove that an interrupted server-side turn did not complete.
- The capability registry, model tool definitions and executable handlers are maintained separately. They currently appear broadly aligned, but this is a drift risk: a tool may be described as available without a matching model schema/handler, or a handler may exist without correct readiness metadata. Add automated parity tests before expanding the tool catalogue.

### 2. Durable operations are not yet a general-purpose agent runner

- The generic job API/claim allowlist currently supports five job types: `research_scan`, `business_review`, `daily_briefing`, `lead_review` and `custom`.
- `executeDurableJob` in `src/index.ts` has specific handlers for research scan, business review, daily briefing and lead review. The `custom` path supplies a task prompt and asks one AI model call for an internal report; it is not given the Assistant tool catalogue and does not execute a sequence of tools.
- The scheduler claims at most one generic due job per tick (`gigo_claim_due_jobs` called with `p_limit: 1`). It uses leases/checkpoints/retry state and emits events/notifications, but the generic worker does not yet resume a persisted AI plan with independently executed steps.
- Collection jobs use a separate bounded runner and must remain separate from the central business workflow executor.
- Therefore, "queue a job" and "run an autonomous workflow" are currently different capabilities. Do not describe the former as proof of the latter.

### 3. Context and memory

- `src/assistant/context-retrieval.ts` provides lexical relevance ranking. The documented prompt assembly loads a bounded recent conversation window, ranks up to eight active memories, and selects up to six older relevant excerpts from a bounded latest-200-message window. Resume/planning requests can receive a compact recent project/task/job snapshot.
- Retrieval is owner-scoped and bounded, and imported history is treated as evidence rather than privileged instruction. This is a sound privacy baseline.
- It is not semantic/vector retrieval, full-history recall, or guaranteed recall. Older discussions require the explicit conversation search tool. GiGo must be honest about this limitation.

### 4. Telegram and voice

- Telegram uses a separate assistant path with restricted read-only workspace tools and specific commands. It does not have full parity with the website Assistant's create/update tool set. It shares owner conversation/memory context, but it is not yet a unified multi-channel agent executor.
- Voice is browser/device speech input and synthesis while the Assistant page is open. It is not an always-on background voice service or telephone assistant.

### 5. External outreach

- `outreach.send` remains planned. Current Assistant tools can prepare campaign/recipient/template records and queue internal message preparation; they do not send real partnership email.
- Runtime's durable autonomy gate blocks all `external_execute` tool actions until a campaign-bound approval and sender-control path is connected. A broad owner request for autonomy does not bypass that code.
- PRs #80–#83 are merged, adding Gmail OAuth foundation, inactive transactional-only Brevo adapter, shared outbound quota and recipient-aware quota reservations. Migrations `0060`, `0061` and `0062` are merged but not applied. No provider activation or live email send is claimed.
- Brevo's adapter is transactional-only and inactive; it is not a promotional partnership campaign sender. Gmail OAuth remains blocked by the current DNSExit subdomain ownership/Google verification issue. A separate provider for relevant B2B partnership outreach remains to be researched and approved under its own current acceptable-use policy and applicable law.
- Shared quota design is 10 attempts/day initially, staged 10 → 15 → 20 → 30, hard ceiling 30 recipient attempts per Africa/Lagos day across all providers. Rejected and uncertain attempts count. The ceiling is not a day-one send target.

## Priority gaps to close

| Priority | Gap | Required result |
|---|---|---|
| P0 | Release truth and live state are not reconciled in one current report | Confirm exact main head, Worker deployment, live health, database migration ledger/schema, owner policy scopes, scheduler and Telegram using authoritative read-only evidence. No deployment or migration without explicit owner authorization. |
| P0 | Safe internal autonomy has not been proven end-to-end against the current deployment | Test authenticated read, draft, create/update, audit, pause/fail-closed and duplicate recovery for projects, tasks, research, partners/CRM and Operations Centre. |
| P1 | No durable general-purpose agent workflow executor | Introduce a persistent workflow/step model or a rigorously bounded equivalent using existing job state. A workflow should persist its goal, plan, steps, dependencies, tool names/arguments, evidence, outputs, statuses, checkpoints, idempotency keys and verification criteria. |
| P1 | Scheduler job handlers are predefined rather than tool-driven | Add a dedicated internal-only agent workflow handler that plans and executes one bounded step per scheduler invocation, verifies persisted effects, resumes safely and stops on policy/uncertainty. Do not overload `custom` without an explicit schema/contract and tests. |
| P1 | Tool metadata can drift | Add registry ↔ model schema ↔ handler parity tests, explicit per-tool action classes, capability status/reason, risk/cost/quota metadata and provider health prerequisites. |
| P1 | Turn recovery and multi-step execution need stronger idempotency | Persist a durable turn/workflow identity, prevent duplicate internal writes after timeout/retry, checkpoint completed tool calls and never retry uncertain external effects. |
| P1 | Context retrieval is bounded lexical search | Improve indexed full-history retrieval and relevance evaluation without adding paid dependencies; retain source provenance, privacy and instruction/data separation. Vector search is optional, not a release blocker. |
| P2 | Telegram tool parity and channel continuity are incomplete | Share the central policy-aware agent executor across web and Telegram, while keeping Telegram owner-only and limiting high-risk approval to the authenticated app. |
| P2 | Partnership outreach is not an active tool | Separately review provider rules, sender domain/authentication, contact sourcing, reply ingestion, opt-out/suppression, complaint/bounce handling, shared quota, campaign-scoped permission and audit. Only then add the sender tool. |
| P2 | PDF/binary evidence extraction, richer creator discovery and creative publishing are incomplete | Treat as later capability expansions, not blockers for the smallest useful core release. |

## Recommended pre-2027-01-01 release sequence

1. **Close the documentation baseline:** merge and verify the authoritative GiGo product charter and handoff. (PR #84 has merged; check its post-merge CI before claiming green.)
2. **Reconcile production truth:** read-only inspect Cloudflare Worker version/health, Supabase project and migration ledger/schema, owner policy state, provider readiness, scheduler heartbeat, persisted job outcomes and Telegram delivery receipts. The last broad source/live audit is dated 2026-12-16 and is stale for current live-state claims.
3. **Prove the safe internal loop:** authenticated Assistant request → inspect existing records → create/reuse project and tasks → research/record evidence → update internal workflow → verify persisted rows and autonomy audit → report IDs and blockers. Check global pause and disabled policy fail closed.
4. **Implement the smallest durable agent workflow:** use the existing free provider pool; persist a multi-step plan and per-step status/checkpoint; execute only approved internal tools; limit each scheduler tick; make steps idempotent; verify each result; resume after interruption; expose progress and cancellation in Operations Centre. No external email or money movement in this phase.
5. **Run exact-head CI and authenticated end-to-end tests.** Then seek separate owner approval for any database migration application or production deployment, and verify the deployed version after approval.
6. **Treat outreach as a later gated capability:** select a provider only after policy/legal/product/price review. Build it as one tool in the central agent, not a separate outreach brain. Keep the 30/day global hard ceiling and gentle, relevant, low-frequency communication.

## Definition of a useful core launch

The owner can give GiGo a multi-step internal goal in ordinary language. GiGo can retrieve relevant owner context, inspect current records, form a plan, create or reuse internal tasks, execute a supported sequence of internal tools, persist progress across scheduler invocations, verify the resulting records, recover safely from a transient failure, and deliver a concise report/briefing with completed, pending and blocked work clearly separated.

A passing CI run proves only tested source. A merged PR is not a deployed Worker. A migration file is not an applied migration. A configured provider is not a healthy provider. A queued job is not a completed workflow. A saved message is not a delivered email.

## Change-control boundaries

- Do not deploy Cloudflare, apply/reconcile Supabase migrations, alter secrets/scopes, activate providers, send email, run paid collection or execute financial actions without the appropriate explicit owner approval.
- Do not enable broad external execution merely to meet the deadline.
- Do not claim the January 1 target is guaranteed. Prioritise the smallest dependable useful core and report any remaining release blocker honestly.
- Keep the owner in control of financial actions and binding agreements; financial execution remains permanently denied.


## Follow-up update — 2026-12-28

- PR #86 merged; partnership outreach documentation now reflects scoped autonomous sending after exact owner authorisation and implementation, rather than blanket per-recipient approvals.
- Added initial registry/model-schema/handler/permission parity tests on branch `feat/assistant-tool-registry-parity`. CI result pending; not yet merged.
