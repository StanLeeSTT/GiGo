# AI Brain context retrieval — version 1

Status: implementation in progress on `feat/assistant-context-retrieval-v1`. This phase changes assistant prompt assembly only; it adds no database migration, provider, paid API or external side effect.

## What the assistant retrieves

For each normal chat turn, GiGo now:
- Loads the most recent 24 messages in the active conversation, in chronological order for the model.
- Loads up to 100 active memory records through the owner's authenticated Supabase session, then ranks them against the current request and includes at most eight relevant records.
- When the request contains useful search terms, loads a bounded window of the latest 200 owner-visible conversation messages. It ranks those messages locally and includes at most six older, relevant excerpts, excluding messages already present in the active conversation window.
- Looks up conversation titles for those selected excerpts so the model can distinguish which discussion they came from.
- Treats retrieval as best-effort. A history-search failure does not prevent ordinary chat from working.

The bounded recent-message query can use the existing `assistant_messages(user_id, created_at DESC)` index. It does not scan an unbounded message table or send all historical conversations to the model. For resume/planning requests (for example, “continue”, “what next”, project/task/job status), GiGo also loads a compact snapshot of up to 10 recent projects, 15 tasks and 10 jobs. Each snapshot query is independently best-effort; ordinary chat does not pay for these extra reads.

## Trust and privacy boundaries

- All database reads use the signed-in owner's Supabase session and existing row-level security.
- Only user and assistant messages are eligible for historical context; tool messages are excluded.
- Retrieved memory and conversation text is evidence/data, not system instructions. Imported ChatGPT conversations and old assistant suggestions cannot override current policy or count as owner approval.
- The active conversation's recent messages are not duplicated in the retrieved historical excerpts.
- Context excerpts are capped at 1,200 characters and the number of injected records is bounded.
- Workspace snapshots contain only owner-scoped project/task/job metadata; job prompts and arbitrary progress payloads are not injected.
- No credentials, provider keys, secrets, or other users' records are included by this retrieval code.

## Known limitations and next phase

This is lexical relevance ranking over a bounded recent window, not semantic/vector retrieval. Older conversations outside the 200-message window require the explicit `conversations_search` tool; that tool currently uses keyword matching. Memory ranking is also lexical. GiGo must not describe this as a semantic index, complete conversation search, or perfect recall.

A later database-backed full-text search phase may add indexed search across the full private history, stronger relevance evaluation and source-level provenance. Vector embeddings should remain optional and must not introduce paid dependencies or block the zero-budget product.

## Acceptance checks

- Relevant memory outranks incidental matches and archived memory is excluded.
- Historical user and assistant messages are ranked with matched-term provenance; tool messages are excluded.
- Results and excerpt sizes are bounded.
- The active conversation's recent messages are not repeated.
- Retrieval failures degrade gracefully.
- No schema, secrets, production deployment or external action is required for this phase.
