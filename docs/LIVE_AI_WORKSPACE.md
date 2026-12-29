# GiGo Live AI Workspace

## Purpose

Give the owner a live, visual representation of what GiGo is doing while an assistant request is in progress, while replacing the AI Assistant's tall, text-heavy layout with a compact command workspace.

## Implemented in the first slice

- The assistant runtime emits progress events when an actual tool starts, finishes, fails, or is skipped by the per-round tool budget.
- A new authenticated POST /api/v1/assistant/chat/stream endpoint streams those events as Server-Sent Events (SSE). It reuses the same owner authentication, autonomy gate, audit-before-execution checks, and tool execution path as the existing chat endpoint.
- The client renders events as they arrive rather than waiting for the final chat response.
- Tool names are mapped to a known GiGo module and activate the matching module tile.
- A same-origin, sandboxed module preview iframe displays the corresponding module page during the tool activity. This is a view of the module UI, not a claim that the backend tool itself is navigating a browser.
- The execution panel shows the active module, current tool, tool sequence, and recent event states. It deliberately does not expose tool arguments, private result payloads, credentials, or raw backend traces.
- The assistant page is reorganized into a compact conversation panel and a live execution panel, with history import and voice explanations moved behind disclosure controls.
- The layout collapses to a stacked, mobile-friendly view.

## Event contract

Events are short JSON records sent as SSE data frames:

- tool_started: tool name, mapped module, round number, timestamp.
- tool_finished: tool name, mapped module, completed/failed state, bounded failure reason when relevant.
- tool_skipped: tool name, mapped module and explicit skip reason when a call is deferred by the per-round batch budget or rejected because its arguments are invalid.
- assistant_completed: selected provider/model and count of reported tool operations.
- final: final chat response and conversation metadata.
- error: safe error code and message.

Progress callbacks are best-effort: a UI telemetry failure must never interrupt tool execution. The stream is owner-authenticated. It does not persist a separate event log; the existing conversation and autonomy audit records remain the durable records.

## Safety and truthfulness

- The visualization is driven by events emitted from the real runtime, not simulated timers or decorative progress.
- No tool arguments, returned business data, secrets, or access tokens are streamed to the browser.
- Existing durable autonomy policies and audit writes remain authoritative.
- A module preview is a visual context aid; it does not imply that a tool has opened or interacted with that page.
- An interrupted stream is shown as an unconfirmed outcome. The UI directs the owner to check saved activity before retrying.
- This feature does not expand the workflow executor's read-only allowlist or authorize email, external messaging, publishing, financial actions, or other external side effects.

## Next implementation slices

1. Run exact-head CI, inspect the UI and stream behavior, and open a PR only after checks pass.
2. Add an owner-scoped durable activity feed if the owner wants to inspect execution after navigation or reload. Use bounded event records and retention; do not store raw tool payloads by default.
3. Improve module mapping by associating registered tools with explicit capability/module metadata instead of relying on tool-name patterns.
4. Add a visual workflow graph for multi-step durable workflows, using the persisted workflow/step state as the source of truth.
5. Conduct a module-by-module UX audit. Reduce long descriptions, move secondary explanations into disclosure panels, standardize page headers, compact cards, improve empty states and forms, and prioritize key metrics/actions over prose. Keep detailed operational evidence available on demand rather than deleting it.
6. Review each module on desktop and mobile before broad rollout. Avoid a single CSS-only rewrite that hides important business or safety information.

## Verification

The first implementation is on branch feat/live-ai-workspace. The final exact-head GitHub checks are the merge gate. No production deployment or merge is implied by this design/implementation document.


## Initial site-wide content-density audit
A first HTML-only sample (text extracted after removing scripts/styles/markup) found: Settings 4,709 visible text characters / 22 paragraphs / 15 headings; Research 3,846 / 15 / 16; Outreach 2,116 / 8 / 8; Operations 1,971 / 8 / 7; Analytics 1,716 / 13 / 5; Overview 1,436 / 13 / 9. None of these six pages used a details/disclosure element in the sampled HTML. This is a first-pass content signal, not a complete visual/accessibility audit. Prioritize Settings and Research for the next design slice, then standardize page headers, compact data cards, and move secondary explanations into expandable help without hiding critical status, safety or provenance information.


## Verification checkpoint — 2026-12-28
- Exact source commit 4847c5bb680f46472e07ee693cfa46b047e97e91 passed GitHub typecheck, Worker dry-run build, Supabase bundle check, full npm test suite and the high-severity dependency audit gate.
- Cloudflare Workers preview build completed and deployed for branch feat/live-ai-workspace. Preview URL: https://2780d08b-gigo-api.thegreatmind601.workers.dev
- The preview endpoint is owner-authenticated; an unauthenticated external page inspection was not possible, so do not claim a manual visual/browser walkthrough. The preview build status is verified.
- PR #100 remains a draft. No merge or production deployment has occurred.
