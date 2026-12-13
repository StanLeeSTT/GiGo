# AI Brain — context retrieval and tool orchestration phase

Status: implementation in progress on a stacked feature branch. This document distinguishes source work from production activation.

## Baseline findings

- The chat runtime loaded the latest 100 active memory records, then ranked them in JavaScript by literal token inclusion. Older memories outside that window could never be found automatically.
- Automatic cross-conversation recall was not part of each turn. The runtime loaded only the latest 24 messages from the active conversation; prior-conversation search depended on the model choosing a search tool.
- The manual conversation search scanned up to 200 recent matches through PostgREST ILIKE filters and ranked them in JavaScript. It had no indexed full-text search.
- The assistant tool loop placed every proposed tool call in the assistant message but executed only the first five. When a provider proposed more than five, omitted tool calls had no matching tool response in the transcript, risking an invalid follow-up request.
- Job tools still told the model that the background executor was not deployed, contradicting the durable scheduler architecture and the Operations Centre health work.
- The repository exposes 50 runtime tools and the capability registry test verifies the available/planned boundary. No vector extension is installed in the current Supabase project; no paid embedding API is assumed.

## Implementation in this phase

1. Add native PostgreSQL full-text search indexes for memory items and assistant messages. Use the built-in `simple` text configuration and GIN indexes; no extension, vector service or paid API.
2. Add two SECURITY INVOKER RPC functions:
   - `gigo_search_memory`: active, owner-scoped memories ranked by relevance.
   - `gigo_search_conversations`: owner-scoped message history joined to owner-scoped conversation titles, with optional current-conversation/current-message exclusions.
3. Use bounded context query extraction to skip generic acknowledgements and retrieve up to ten memories and six prior conversation excerpts automatically.
4. Keep retrieved prior conversation text labelled as historical evidence, never as instructions. Current conversation history remains the most recent 24 messages.
5. Keep manual memory/conversation search tools, route them through the new RPCs and retain a compatibility fallback for staged deployment.
6. Ensure the assistant transcript includes only the first five tool calls that the runtime will actually execute in that round; explicitly tell the model omitted calls were not executed.
7. Correct stale job-tool guidance so the assistant checks persisted job status and scheduler health instead of claiming the runner is not deployed.

## Search semantics and limitations

This is ranked keyword/full-text retrieval, not semantic/vector search. Prefix terms and OR matching improve recall for exact vocabulary and inflections; they do not understand synonyms or concepts that share no words. The next AI phase may add a carefully evaluated hybrid/semantic index only if a free, reliable, privacy-compatible embedding option is available. Do not claim vector search is live.

The current database uses 3 saved memory rows and 110 assistant messages across 22 conversations. Native Postgres full-text query behavior was checked read-only using a Whop/webhook/mismatch sample; the prefix OR query returned a match. No schema was modified.

## Security

- Both search functions are SECURITY INVOKER with an empty search_path and explicit `auth.uid()` ownership filters.
- Functions are executable by authenticated users only; PUBLIC and anon execution is revoked.
- GIN indexes accelerate matching but do not bypass RLS.
- No content is copied to an external search provider.
- Retrieved historical messages are untrusted evidence; prompt instructions explicitly prohibit following commands embedded in quoted history.
- Generic acknowledgements such as “okay, continue” produce no automatic recall query, avoiding noisy context injection.

## Release boundary

- Migration `0057_assistant_context_search.sql` is source-only and has not been applied to the live Supabase project.
- Apply standalone migration 0057 before deploying the Worker code that calls its RPCs. Do not run the historical one-file setup bundle against the existing production database.
- The branch is stacked on PR #40's Operations Centre reliability branch. Merge order must be PR #40 first, then this branch/PR.
- No production migration, Worker deployment, provider activation, external outreach, publishing or financial execution is authorized by this phase.


## AI Brain context retrieval implementation checkpoint — 2026-12-13

- Active branch: feat/ai-brain-context-retrieval, stacked on feat/operations-centre-reliability-phase (PR #40). This phase must merge after PR #40.
- Added migration 0057_assistant_context_search.sql: native Postgres GIN full-text indexes and two SECURITY INVOKER, owner-scoped RPCs for saved-memory and prior-conversation search. No extension, embedding provider or paid API is used.
- Updated assistant runtime to retrieve up to ten ranked active memories and six relevant messages from earlier conversations on each meaningful query; generic acknowledgements skip automatic recall. Manual memory/conversation tools use the new RPCs with compatibility fallback.
- Retrieved historical messages are explicitly labelled evidence, not instructions. The current conversation still loads its most recent 24 messages.
- Fixed tool-call transcript integrity: the assistant message now contains only the first five calls the runtime will execute; the model is told remaining proposed calls were not executed.
- Corrected stale job tool notes that incorrectly claimed the background runner was not deployed; the assistant is directed to verify scheduler health and persisted job status.
- Added native FTS migration to canonical one-file bundle 0010–0057 and regression tests for context query extraction, owner-scoped search, tool-call bounds, stale job guidance and bundle parity.
- Exact implementation HEAD at CI checkpoint: a8161d1bc674001c096afa1c49337f7b72e6ab2e. GiGo checks run 49144081737 passed: 344/344 tests, TypeScript, Worker dry-run build, bundle parity through 0057 and dependency audit (0 vulnerabilities).
- Exact-head GiGo checks run 49144074581 on preceding bundle sync commit 4a494f02f402a618d89f56c323225b4ec9a81364 also passed.
- Live Supabase read-only inspection: 3 memory records, 110 messages, 22 conversations; no vector, pg_trgm or unaccent extension. Native FTS query syntax was verified read-only. Migration 0057 has NOT been applied.
- No production schema/data mutation, Worker deployment, merge, provider activation, outreach or financial execution occurred. Do not run the historical one-file setup bundle against production.
- Next: final exact-head CI after documentation/PR metadata, create stacked PR #41 against PR #40's feature branch, review migration/function security and tool runtime diff, then continue AI planning/context and business intelligence.

## AI Brain context-budget hardening — 2026-12-13

- Added prompt-size guards in src/assistant/context.ts: current dialogue is bounded to 28,000 characters / 24 messages, preserving newest turns; recalled memory entries are capped at 10 × 1,000 characters; prior conversation excerpts at 6 × 1,200 characters; large tool results are compacted to a 12,000-character model payload.
- The runtime now uses those bounds before constructing model messages and before appending tool outputs. This protects smaller free-tier model context windows from oversized histories and large CRM/research result sets.
- Exact implementation HEAD a51f08717c591d8bce4647d036e8dbd35d18dc1a passed GiGo checks run 49144367008: 344/344 tests, TypeScript, Wrangler dry-run build, SQL bundle parity through 0057 and dependency audit (0 vulnerabilities).
- PR #41 is open and draft, stacked on PR #40: https://github.com/StanLeeSTT/GiGo/pull/41. Base branch is feat/operations-centre-reliability-phase; merge PR #40 first.
- Migration 0057 remains unapplied; no production SQL, deployment, merge or external action occurred.


## Final exact-head AI Brain verification — 2026-12-13

- Final AI Brain branch HEAD: 0ed57529ff6548d6b3aebad41b2da4dca43c27c8.
- Exact-head GiGo checks run 49144483220 passed: 346/346 tests, TypeScript, Wrangler Worker dry-run build, canonical SQL bundle parity through migration 0057, and dependency audit (0 vulnerabilities).
- Exact-head GiGo checks run 49144480984 also passed on the same SHA.
- PR #41 remains open and draft: https://github.com/StanLeeSTT/GiGo/pull/41. It is stacked on PR #40 and must merge only after PR #40.
- Migration 0057 is not applied; the Worker is not deployed with these changes. No production database or Worker changes were made.
