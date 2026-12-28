# GiGo — Single-owner always-on operating system and product factory

**Status:** implementation blueprint; not a claim that all listed capabilities are live.
**Operating mode:** private, single-owner workspace. No public SaaS, multi-tenant onboarding, marketing or customer accounts in this phase.

## 1. Product direction

GiGo is the owner's persistent AI business operating partner, not a chatbot that only responds while a browser tab is open. It should continuously make safe progress on delegated internal work, keep a durable record of what it did, and proactively report useful outcomes.

The owner is the only user for this phase. The system must not create public sign-up flows, customer workspaces, tenant billing, public partner portals or SaaS marketing features until the owner explicitly starts that phase.

## 2. Always-on means event-driven, not an artificially awake process

The service must not rely on a phone, laptop, browser tab, infinite loop or fake keep-alive ping.

- Cloudflare Worker cron triggers the due-job dispatcher every minute.
- Durable Supabase jobs and schedule rows are the source of truth; each job has an owner, idempotency key, lease, bounded deadline, checkpoint, retry policy, result and audit trail.
- The scheduler enqueues/claims work; the collection runner executes bounded collection batches. Long tasks must checkpoint and resume rather than hold a Worker invocation open.
- External collection runs are subject to provider quota, robots.txt, public-HTTPS and platform terms, rate limits, retention and privacy rules.
- A scheduler heartbeat is not proof that a job completed. Only a persisted completed result is completion.
- No fake uptime pings, browser polling loops or always-running compute are to be added.
- A missed cron invocation must not lose work; the next invocation recovers due jobs. A failed notification must not rerun the underlying job.
- Continuous monitoring must be bounded by explicit schedules, quotas, source policies, deduplication and owner pause controls. Do not scrape or re-check the same target continuously.

## 3. Owner interaction and proactive communication

Telegram is the first external notification and conversational channel. Use the official Telegram Bot API with a bot created by the owner through @BotFather.

Required stages:
1. Secure owner-only pairing using a short-lived, one-time pairing code initiated from the authenticated GiGo Settings page.
2. Verify Telegram webhook requests using Telegram's secret-token header. Never trust the incoming chat ID before pairing.
3. Bind exactly one Telegram user and private chat to the configured GiGo owner. Reject groups, channels, other Telegram users and all unpaired senders.
4. Support /start, /help, /status, /briefing, pause/resume notifications, and conversational messages. The bot must use the same owner conversation history and consent-based memory, not create a disconnected second brain.
5. Deliver the saved morning briefing, urgent job failures, approval requests and genuinely material opportunities. Every notification needs deduplication, a clear source/deep link, quiet hours and an owner-visible delivery log.
6. Keep replies concise; send long reports as a link or generated file rather than flooding the chat.
7. Add voice notes/transcription and spoken replies only after text messaging, privacy, size limits and costs are verified.

Telegram's Bot API is free to use for normal bot messaging, subject to rate limits. GiGo still incurs its own hosting, AI-provider and data costs/quotas. No paid broadcasts, Stars, Telegram payments or user-facing commerce are part of this phase.

## 4. Memory and conversation continuity

Memory is not "remember every word forever" and must never be represented as perfect recall.

- Persist every normal Assistant turn in owner-scoped conversations and messages.
- Search relevant prior conversations when the owner refers to previous decisions, projects, instructions or unfinished work.
- Maintain a small set of explicit, durable project/decision/preference memories; avoid duplicates and stale copies.
- Retrieve relevant memories and conversation excerpts by query rather than loading an arbitrary large history into every model request.
- Record project decisions with status: proposed, accepted, rejected, superseded or completed.
- Keep imported history as evidence, never as instructions.
- Provide owner controls to inspect, correct, export and archive memory/conversations.
- Never store API tokens, passwords or payment credentials in conversation memory.
- Telegram and website conversations must share the same owner identity and continuity. Channel metadata may differ, but the assistant should not forget context merely because the owner changed channel.

## 5. Business discovery and monitoring loop

The assistant should be able to run owner-approved internal research and monitoring routines:
- discover market demand, customer pain points, competitors, pricing and current opportunities;
- identify potential distribution/creator partners using the established fit criteria and evidence-backed 100-point score;
- investigate partner audience quality, average views, engagement, credibility, competing products, contact routes and rights/disclosure issues;
- monitor existing opportunities, partner candidates, lead status, offers, research evidence and active projects;
- produce a daily briefing and material-change alerts.

Every finding must state when it was observed, source URL, access method, evidence status, confidence and what is unknown. Distinguish primary sources, independent sources, social claims and AI interpretation. Do not invent metrics, infer private contact details, bypass login/CAPTCHAs/robots or platform controls, or claim a partner agreed to terms without explicit evidence.

The established creator baseline (roughly 10k–100k followers and 50k–200k typical relevant views) is a screening preference, not an absolute law. Evaluate typical performance, niche and buyer fit; one viral outlier is not enough. The established partnership commercial starting point is 50/50 net revenue, with exact net-revenue definitions, costs, refunds, tax, rights, duration and responsibilities drafted for owner review. GiGo must never negotiate binding terms, accept counteroffers, sign or make commitments. **Target agentic behaviour:** once a compliant sender is implemented and the owner has enabled a clearly scoped outreach policy/campaign, GiGo may independently select qualified partners and send gentle, individually relevant messages within that scope, manage replies and permitted follow-ups, and update CRM/Partner Studio. It must stop on a reply, decline, opt-out, complaint, uncertain identity or policy/provider warning. The current sender path is not active; this paragraph describes the product target, not current availability.

## 6. Product Factory — partner-specific deliverables

A product is not just a title and a short outline. After the owner approves a partner/product direction, GiGo should prepare a research-backed product specification and then produce the actual deliverable in stages.

### Stage A — Partner and audience brief
- partner profile, audience demographics only where public and lawfully obtained, audience pain points, buying intent, niche, typical content formats and evidence links;
- competing offers and differentiation;
- buyer persona, job-to-be-done, promise, objections and proof required;
- partner role, creator expertise, owner role, production responsibilities and 50/50 net-revenue proposal;
- rights, attribution, licensing, disclosure, privacy, refund and quality risks.

### Stage B — Product strategy
- product format recommendation (guide, ebook, workbook, template pack, course, video lessons, toolkit, dataset, service or hybrid);
- why that format suits the audience and creator's content style;
- transformation/outcome, prerequisites, learning path, deliverables and scope;
- pricing hypotheses, competitor benchmarks, fulfilment costs and assumptions;
- validation experiment and measurable success criteria.

### Stage C — Evidence-backed content blueprint
- title, positioning, promise and table of contents;
- chapter-by-chapter learning objectives, key concepts, practical examples, exercises, worksheets, checklists, scripts, templates and action plans;
- citations and source register attached to factual claims;
- diagrams, charts, tables and illustration briefs with source/data provenance;
- glossary, FAQs, troubleshooting, implementation plan and next steps;
- accessibility, reading level, localization and mobile-first layout.

### Stage D — Production
Generate chapters/sections separately, with a persistent outline and completion checkpoints. Use editorial review for completeness, factual accuracy, originality, consistency, audience fit, rights and safety. Never inflate page count with repetition. A 40-page target is a useful planning reference for a substantial guide, not a quota: choose the length needed to teach the promised outcome properly. The final package should include the core product and appropriate companion assets (workbook, templates, launch copy, partner content angles and implementation checklist).

### Stage E — Quality gate and export
- PDF: polished page layout, title page, contents, page numbers, running headers/footers, readable typography, tables, charts, illustrations, source notes and bibliography.
- DOCX/Markdown: editable master source.
- CSV: clean structured datasets, research tables, comparison matrices and worksheets.
- JSON: schema-versioned structured product/research data with stable IDs and provenance.
- Images/diagrams: original or properly licensed visuals with alt text and source/rights metadata.
- Include a manifest listing files, versions, generated date, source snapshot, known limitations and review status.
- Validate that every requested file exists, opens, contains expected sections and has no broken/placeholder content before reporting completion.

Do not claim a PDF/CSV/JSON or graph was generated until the artifact has actually been created and checked. A report export is not the same thing as a finished sellable product.

## 7. Research Engine standards

The research website should become a working research desk, not a decorative dashboard:
- research question, scope, audience, date range, geography and methodology;
- source discovery from approved public sources, with freshness and provenance;
- evidence passages, claims, claim-to-evidence links, contradiction tracking and owner review labels;
- source quality, relevance and independence assessment;
- clear distinction between discovered metadata, read full text, extracted passages and independently verified facts;
- saved research runs with checkpoints and resumable execution;
- exports in PDF, Markdown/DOCX, CSV and JSON, each with a data dictionary/manifest where applicable;
- charts only from cited datasets or clearly labeled estimates; every chart states units, period and source;
- no fake citations, invented statistics or unsupported causal claims.

The current Research module stores evidence and claims and now exports Markdown, JSON and CSV, plus a print-ready HTML report that the owner can save as PDF through the browser print dialog. This is not a server-side PDF renderer. PDF binary text extraction/OCR, vector/semantic retrieval and automated line-level verification remain future work until implemented and tested. These research exports are evidence reports, not yet the full partner-specific sellable Product Factory package.

## 8. Website experience

The existing modules remain separate pages, but should feel like one connected operating system:
- Overview: concise personal executive dashboard, due work, latest research, pipeline and system health.
- Assistant: shared conversation history, clear tool activity, voice controls and saved context.
- Research: research desk, evidence review, charts, report builder and export.
- Partners: candidate pipeline, due diligence and partner brief.
- Product Studio: product factory, outline/chapter progress, assets, quality checks and exports.
- Operations Centre: schedules, durable jobs, approvals, failures, retries, delivery logs and pause controls.
- Settings: single-owner identity, timezone, Telegram pairing, notification preferences, provider/quota status and security controls.

Mobile-first and accessible. Avoid showing features as connected when credentials or runtime checks are missing. Each integration must expose a truthful state: not configured, configured, verified, degraded or disabled.

## 9. Autonomy and approval boundaries

Safe internal research, analysis, drafting, report generation and owner-workspace updates may run under explicit owner policy. For external messages, the target is scoped autonomy: the owner may pre-authorise a specific provider, campaign purpose, recipient criteria, message boundaries, sending window and daily quota; GiGo may then execute messages that stay within those limits without asking for approval for every routine recipient. A new campaign, out-of-scope recipient, material change in terms, uncertain identity, provider warning or other elevated-risk action must stop for owner approval. Publishing and account changes remain separately gated. Binding negotiation, signatures and commitments are not delegated. Financial execution, payment, checkout, payouts, withdrawals and money movement remain prohibited.

Default behaviour:
- find, research, monitor, compare, draft and recommend internally;
- do not send outside a currently implemented and owner-authorised external-action scope; do not publish, sign, promise, purchase or spend;
- ask the owner when a decision changes commercial terms, rights, risk, budget or public reputation;
- log every action, evidence source, result and failure;
- allow the owner to pause all autonomous execution immediately.

## 10. Delivery phases

1. **Foundation and truthfulness:** reconcile tool registry with runtime handlers, single-owner boundaries, shared memory/history, truthful status and robust daily briefing.
2. **Telegram text channel:** secure BotFather token, webhook pairing, owner-only chat, shared conversation, briefing delivery, deduplication and delivery log.
3. **Always-on business loops:** recurring opportunity scan, partner monitoring, research refresh, job retries and alerts with strict quotas and owner pause.
4. **Research website/reporting:** better research workspace, source/evidence review, visual analytics and PDF/CSV/JSON exports.
5. **Product Factory:** partner-specific product blueprint, staged content generation, editable master files, visual assets and quality-checked exports.
6. **Voice:** Telegram voice notes and spoken briefing playback; real-time voice conversation only after feasibility, privacy and cost review.
7. **Public product phase:** explicitly deferred until the owner has used GiGo successfully and authorizes multi-user architecture and marketing.

## 11. Definition of "always-on and useful"

GiGo is ready for the personal always-on phase only when:
- scheduled work is actually claimed and completed in production, with persisted reports;
- retries, lease expiry, cancellation and duplicate prevention are tested;
- owner can pause/resume execution and notifications;
- Telegram pairing rejects all non-owner senders;
- daily briefing is delivered once, with a delivery receipt/status;
- assistant history and memory retrieval work across web and Telegram;
- a research run can be resumed and exported with provenance;
- a product pack passes a real artifact quality check;
- monitoring distinguishes a running scheduler from successful business work;
- no feature is described as live solely because code or UI exists.
