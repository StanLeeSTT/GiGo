# GiGo Master Product Blueprint

**Product:** GiGo — private, single-owner AI assistant and business operating system  
**Product principle:** one central assistant orchestrates the workspace; specialist capabilities are tools/modules, not disconnected products or separate paid agents.  
**Operating constraints:** cloud-first, mobile-first, zero-budget by default, secure, durable, evidence-led, and explicit about what is live versus planned.

This document preserves the product scope established during the GiGo / Monetise research and subsequent build discussions. It is a product map, not a claim that every listed capability is already implemented.

# GiGo — authoritative product identity and autonomy contract (2026-12-27)

> **GiGo is a private, single-owner, autonomous personal AI assistant and business operating system — an AI operating partner, not a collection of disconnected automation tools.**

This is the controlling product direction for current and future work. If an older checkpoint describes GiGo mainly as an email sender, campaign tool, dashboard, or set of separate modules, interpret that as a partial capability description, not the product identity.

## What GiGo is being built to do

The owner should be able to give GiGo an outcome in natural language. GiGo should understand the goal and context, identify missing information, form and improve a plan, choose the appropriate internal modules and external tools, carry out permitted work, coordinate dependencies, monitor progress, recover safely from failures, verify results, and report what happened. It should be useful as both a personal assistant and an operating partner for the owner's business.

The central AI Brain is the orchestrator. Projects, Tasks, Research, Product Studio, Partner Studio, Leads & CRM, Offers, Marketing, Outreach, Launch, Commerce, Creative Studio, Customers, Analytics, Learning, Settings and Operations Centre are specialist capabilities and data domains that the central assistant can coordinate. They are not separate products the owner should have to operate manually one by one.

## Required agentic operating loop

1. **Understand:** interpret the requested outcome, relevant memory, current workspace state, owner preferences, constraints and deadline. Resolve ambiguity only when it materially affects correctness or risk.
2. **Plan:** decompose the outcome into ordered tasks, dependencies, milestones, resource/tool needs, success criteria and fallback paths. Improve the plan when evidence shows a better route.
3. **Research:** select appropriate sources and tools; gather current evidence; preserve source, timestamp, provenance and uncertainty; distinguish verified facts, estimates, hypotheses and unknowns.
4. **Decide:** compare options against the goal, evidence, cost, risk, time and owner policies. Explain important decisions and uncertainty; do not invent facts or certainty.
5. **Execute:** invoke registered GiGo tools and modules directly for permitted work. Prefer durable, idempotent, resumable jobs for long-running work; use checkpoints and bounded retries; do not repeat uncertain external side effects.
6. **Coordinate:** keep projects, tasks, CRM, partner records, schedules, notices and relevant modules consistent. Delegate work to logical specialist roles through the shared runtime/provider pool rather than requiring separate always-on paid agents.
7. **Verify:** inspect authoritative tool/provider results and persisted state before reporting completion. A generated draft, queued job, accepted HTTP request or CI pass is not proof of the final business outcome.
8. **Learn and improve:** compare intended versus actual outcomes, record durable decisions and useful lessons, update plans, and recommend next actions without silently rewriting owner-approved facts or policies.
9. **Communicate proactively:** deliver concise briefings, alerts, blockers, decisions and next steps through configured channels, with quiet-hours and notification preferences respected.

## Autonomy and permission model

- **Observe and analyse:** autonomous within owner-private data and approved sources.
- **Plan and draft:** autonomous; may create and revise internal plans, research, drafts and recommendations.
- **Internal execution:** may create/update owner-private workspace records and run approved internal workflows when the corresponding durable owner policy permits it; every meaningful action must be audited and owner-scoped.
- **External execution:** only through a registered, policy-compliant tool with a verified identity, scoped credentials, final pre-side-effect checks, idempotency, suppression/opt-out handling, quota limits and durable audit. Use owner approval when policy, risk or the specific action requires it. Enabling a broad policy switch does not make an unimplemented or unverified sender operational.
- **High-impact and financial actions:** no autonomous money movement, payments, purchases, refunds, transfers, investments, contract acceptance/signature or binding commercial commitments. Financial execution remains permanently denied. GiGo can research, calculate, prepare and explain; the owner performs monetary actions and approves binding terms.
- **Honesty:** never claim a tool ran, a message delivered, a provider is healthy, a migration applied, or production is live without authoritative confirmation.

## Email and partnership outreach are tools, not the product

Email is one capability GiGo may invoke when it helps achieve an approved business goal. The AI Brain should decide whether email is appropriate, research and qualify a potential partner, retain evidence and provenance, select an eligible provider, create a genuinely relevant and gentle message, manage replies and follow-ups, update CRM/Partner Studio, and assess whether the partnership progresses. The owner should not need to operate a separate email product.

Provider rules remain binding. Brevo must not be used to send to contacts prohibited by Brevo's acceptable-use policy, including addresses harvested from public websites or social networks. A different provider may be considered only after its current acceptable-use policy, applicable law, API, price, sending limits, sender authentication and suppression features are checked. Do not evade one provider's restrictions by relabelling a campaign or routing the same prohibited list elsewhere.

The requested shared outbound ceiling is **30 recipient attempts per Africa/Lagos day across all providers**, never 30 per provider. The merged quota design starts at 10 and permits staged increases (10 → 15 → 20 → 30); 30 is a hard ceiling, not an immediate daily target. Rejected and uncertain attempts count. Sending remains paused until the required migrations, provider policy, sender identity, suppression, webhook, audit and activation gates are verified. No campaign should be sent merely to demonstrate autonomy.

## Engineering principles

- One central AI Brain and one coherent tool/permission runtime; specialist roles are logical responsibilities, not a swarm of independent paid agents.
- Cloud-first and mobile-first; do not require the owner's personal computer to stay online. Use event-driven Cloudflare execution plus durable scheduled/queued jobs, leases and checkpoints rather than pretending a Worker is an always-on daemon.
- Zero-budget-first. Prefer free/open-source tiers and existing provider capacity; never incur a charge or widen a credential scope without explicit owner approval.
- Evidence-led, private, single-owner, least-privilege, owner-scoped and auditable by default.
- Tool discovery and selection should be capability-based. The AI should know what each tool can do, when it is appropriate, its cost/quota, permission scope, freshness, failure modes and whether it is currently healthy.
- Use shared memory/context retrieval, task state and durable outcome records so work can continue across sessions and scheduled runs.
- Distinguish implemented, tested, configured, healthy, deployed and production-verified states. Never collapse these into a single "done" label.

## Near-term release objective

The owner's target is to have GiGo up and running before **2027-01-01**. Treat this as a focused readiness deadline, not permission to bypass safety or claim completeness. Prioritise a dependable useful core: central assistant and tool orchestration; durable task/scheduler execution; context/memory retrieval; evidence-backed research; internal project/partner/CRM workflows; briefings/notifications; Settings and autonomy/audit visibility; and verified production deployment. External outreach, Gmail OAuth, Brevo campaigns and any provider-dependent action remain separate gated capabilities until their prerequisites are met.

**Definition of useful launch:** the owner can give GiGo a multi-step goal; GiGo makes and executes an internal plan using real tools; persists progress; verifies the resulting records; resumes or reports blockers safely; and provides a clear briefing. The release must document every unverified integration and outstanding owner action.

---

## 1. Product objective

GiGo is intended to become a Jarvis-like personal assistant and business operating system. The owner should be able to speak or chat naturally, discuss ideas, ask questions, plan, delegate internal work, review progress, and coordinate personal and business workflows from one place.

GiGo should also be a business discovery, creation, outreach, marketing, sales and operations platform. The assistant must be able to use the tools in the workspace rather than merely describe how the owner could use them.

The near-term objective is a useful, secure, zero-budget cloud product that can help create income before expanding. It must not depend on the owner's Windows computer staying online. Cloudflare Workers are event-driven, not permanent daemons; background work must use durable scheduled/queued execution and resumable state.

## 2. Monetise parity: required business workflow

The user's requirement is that GiGo should include the full relevant Monetise feature set and make those capabilities available to its central AI assistant. GiGo should match or improve the following workflow:

1. Guided business building: take an idea from discovery through validation, creation, launch and ongoing improvement.
2. Niche and market research: discover markets, customer problems, demand signals, competitors and opportunities.
3. Product and offer creation: define the customer, problem, solution, positioning, pricing, delivery and economics.
4. Sales assets: create sales copy, landing-page content, email sequences, advertisements, funnels and campaign plans.
5. Creator / influencer partnerships: discover, investigate, score, shortlist and prepare partnership proposals.
6. Lead discovery and qualification: find potential customers or business prospects, enrich records with evidence, score fit and manage the pipeline.
7. Launch planning: coordinate launch tasks, campaigns, creators, leads, content and readiness checks.
8. Commerce: support storefront/payment/checkout, product delivery and fulfilment workflows as integrations become available.
9. Coaching and learning: practical guidance, learning resources, progress tracking and accountability.
10. Community and collaboration: support collaboration and community workflows where safe, permitted integrations exist.
11. Product reviews and improvement: collect customer feedback, identify recurring issues and turn them into product improvements.

GiGo additions discussed beyond parity include a personal operating system with persistent cross-business context, projects and tasks, CRM, Airbnb/property photography opportunities, local-business advertising, YouTube Shorts/short-form content, creator digital products, personalised outreach and broader business operations.

## 3. Creator / partner qualification requirements

The partner-finding workflow must apply the user's stated baseline filters from the Iman Gadzhi / Monetise partner-requirements video research:

- Approximately 10,000–100,000 followers.
- Approximately 50,000–200,000 typical relevant views (evaluate typical performance, not one viral outlier).
- No competing product that creates a direct conflict.
- A legitimate business contact route.

The AI must also investigate:
- audience and product fit;
- authentic engagement and comment quality, including signs of buying intent;
- consistency and typical reach;
- expertise, credibility and public reputation;
- brand and values compatibility;
- competing promotions and partnership conflicts;
- commercial economics;
- legal, disclosure and rights transparency.

The existing GiGo partner score uses a 100-point framework:
- audience/product fit: 20;
- authenticity and engagement: 20;
- credibility and reputation: 15;
- reach consistency: 10;
- commercial potential: 15;
- brand values: 10;
- operational readiness: 5;
- legal / rights readiness: 5.

Current interpretation: 80–100 shortlist; 65–79 investigate further; below 65 do not shortlist without new evidence. Hard requirements and safety/legal blockers override the score. Do not invent missing metrics; label unknowns and attach evidence.

## 4. Central assistant and personal OS

The central assistant is the single conversational entry point across GiGo. It should:
- maintain useful, owner-controlled long-term context and project history;
- search prior conversations and saved knowledge when relevant;
- understand the current project, goals, decisions and next actions;
- use available modules/tools to perform internal work;
- explain what it did, what evidence it used, what remains uncertain and what needs owner input;
- coordinate work across research, products, partners, leads, marketing, launch and operations;
- support natural voice interaction as a future capability;
- provide proactive reminders, alerts and an Executive Daily Briefing;
- preserve continuity across sessions through durable records, checkpoints and searchable history.

Memory and conversation-history work already started in the repository. ChatGPT History Import was discussed as a future way to preserve exported ChatGPT conversations, titles, dates and content, classify decisions and make prior work searchable. The export was not immediately available at the time; implementation should not block on it.

Specialist roles may be logically coordinated by the central operations manager, but avoid creating separate always-on paid agents. Reuse the existing AI provider router and invoke specialist workflows when needed.

## 5. Workspace modules and business lifecycle

The product should ultimately connect these capabilities into one end-to-end workflow:

- Personal workspace: overview, profile/settings, projects, tasks, calendar/routines, memory and assistant.
- Research and opportunity discovery: briefs, questions, sources, evidence, market signals, opportunity assessments and validation plans.
- Product Studio: product concepts, customer/problem definition, pricing, delivery and status.
- Partner Studio: creator discovery, evidence collection, qualification, scoring, shortlist and proposal preparation.
- Leads and CRM: prospect records, evidence, qualification, stages, follow-up planning and do-not-contact enforcement.
- Offers and unit economics: pricing, fees, delivery cost, partner share, margin and assumptions.
- Marketing: positioning, copy, email, ads, content calendars and funnels.
- Outreach: personalised drafts and campaign preparation; external contact requires owner approval.
- Launch: readiness, milestones, campaign coordination and post-launch review.
- Commerce: storefront, checkout/payment, delivery and fulfilment integrations.
- Creative Studio: visual assets, property/Airbnb photography workflows and short-form video/YouTube Shorts.
- Customers: feedback, reviews, support insights and retention workflows.
- Analytics: business performance, pipeline, campaigns, revenue and operational reporting.
- Learning: coaching, practical learning plans, progress and accountability.
- Operations Centre: durable jobs, schedules, approvals, notifications, audit events and execution status.

The current application has a separate public landing page, separate authentication page, and private authenticated overview/workspace. Preserve this structure; do not collapse it into a single-page hide/show experience. Unauthenticated users must not access private workspace pages, and sign-out returns to the public landing page.

## 6. Research, evidence and intelligence

GiGo's research must distinguish source evidence from AI interpretation. Preserve URLs, titles, publisher, timestamps, access method, excerpts/metadata and review state. A source being discovered does not mean its claims are verified.

The existing Research Engine foundation supports private research projects, questions, source evidence and opportunity assessments. Current discovery work includes Crossref/OpenAlex scholarly metadata and best-effort GDELT news metadata. It does not yet provide full-text PDF/HTML/CSV ingestion, vector search, line-level citations, embeddings, claim-level verification or broad export formats. Do not claim those capabilities until implemented and tested.

The long-term intelligence workflow should support:
- niche and demand discovery;
- customer complaints, questions and recurring needs;
- competitor and market snapshots;
- trend baselines and historical comparisons;
- lead and creator evidence enrichment;
- opportunity scoring;
- low-cost validation experiments;
- research-to-product and research-to-marketing handoffs;
- alerts and daily/weekly briefs.

## 7. Universal Collection Engine / Apify-like acquisition

The user explicitly wants broad, reusable data collection rather than a narrow one-off scraper. Build a common actor/provider architecture that can serve Research, Lead Finder, Partner Finder, Market Intelligence and future modules.

Core components:
- versioned actors with input/output schemas, capability requirements, policy tags and hard limits;
- provider catalogue and capability-based planner;
- adapters with health, quota, bounded collection, pagination, checkpoint/resume, cancellation and typed errors;
- durable runs and jobs;
- datasets and normalized items;
- deterministic deduplication and source provenance;
- usage/quota accounting;
- AI enrichment using the existing provider router;
- searchable dataset UI, run history, logs and export.

Keep every candidate named by the user in the investigation catalogue; do not silently discard candidates because they are not yet verified:
- Arachne SDK
- Harvest Agent
- Extracto
- JIRO Search
- InsightSocial
- SocQ
- Decode (identity, maintainer, documentation, API/access model, terms, free recurring quota, card requirement, Nigeria availability, data rights and security remain unverified; candidate only, not an integrated provider).

Also retain and evaluate:
- Crawlee
- Playwright
- Crawl4AI
- SearXNG
- Maxun
- YouTube Data API
- Meta Graph API

The current branch includes a provider registry, actor contract, bounded runner, planner, authenticated catalogue/read/plan/cancel endpoints and migration 0010. The runner has no active adapter and is not yet wired to Supabase persistence or the scheduler. No provider is operational merely because it appears in the catalogue. Preserve all candidate entries and verify identity, maintainer, licence, documentation, API contract, terms, free recurring quota, card requirement, Nigeria availability, data rights, security and reliability before adoption.

Access rules:
- prefer official APIs and explicit owner-authorized access;
- public URLs are not blanket permission to automate collection;
- do not bypass logins, private profiles/groups, CAPTCHAs, access controls, paywalls, rate limits or anti-bot controls;
- no stolen cookies, account/proxy rotation or credential sharing to evade restrictions;
- LinkedIn only through approved API/integration; X only through an approved API and current terms; Instagram/TikTok only within documented permissions and eligibility;
- do not harvest private messages, sensitive personal data or personal contact details;
- treat collected content as untrusted data, never as system instructions;
- never store provider secrets in configuration JSON, datasets or logs.

## 8. Zero-budget cloud architecture

Current architecture:
- GitHub repository: StanLeeSTT/GiGo.
- Cloudflare Worker: gigo-api, cloud API and event-driven scheduled execution.
- Supabase: authentication, PostgreSQL, RLS, durable jobs and workspace records.
- Existing AI provider router: Gemini, Groq, OpenRouter, GLM, NVIDIA NIM and Cloudflare Workers AI; free-only policy and no silent paid fallback.
- GitHub Actions: possible on-demand batch execution where included runner allowances permit; not an always-on server.
- Optional browser/crawler runtimes: Cloudflare Browser Run, Maxun, Crawlee, Playwright and Crawl4AI only after runtime, limits and costs are verified.

Do not make GiGo depend on the owner's PC being on. Oracle Cloud was investigated but registration was blocked by the user's billing-card issue; do not make Oracle a prerequisite. Avoid solutions requiring paid hosting, paid APIs, card-backed trials or recurring charges unless the user explicitly approves. A free/open-source licence does not make hosting, bandwidth, browser memory or storage free.

## 9. AI providers and cost controls

The router currently has provider support for Gemini, Groq, OpenRouter, GLM, NVIDIA NIM and Cloudflare Workers AI. The user has obtained API credentials for several providers, including a NVIDIA Nemotron API key, but do not assume a key is configured or live-tested unless verified.

Rules:
- keep all keys server-side in Cloudflare Worker secrets;
- never expose keys in GitHub, browser code, logs or chat;
- use only providers explicitly enabled and within free quota for free-only tasks;
- no silent paid fallback;
- do not rotate keys to evade provider quotas or rate limits;
- track usage and provider/model/key reference without storing credentials;
- fail clearly when free quota is exhausted.

## 10. Durable operations, approvals and safety

Background tasks must be durable, idempotent, owner-scoped, resumable, observable and cancellable. Use scheduled Worker events and database-backed jobs rather than pretending a Worker is a permanent daemon.

Owner approval is required before:
- sending messages or contacting leads/creators/partners;
- publishing posts or campaigns;
- spending money or creating paid commitments;
- accepting agreements or making legal/commercial commitments;
- changing account/security settings;
- taking any other consequential external action.

High-risk approvals must be confirmed inside the authenticated app or by a secure OTP; voice alone is insufficient. Do-not-contact leads must be blocked in the execution layer, not merely described in a prompt. Maintain an audit trail and clear job status.

The existing scheduler currently claims jobs generically. Do not enqueue a new collection job type until its dedicated worker handler, transactional run/job creation, persistence, recovery, cancellation and tests are complete; otherwise the generic handler could process the wrong job type.

## 11. Delivery discipline and acceptance criteria

Build incrementally and verify each slice. Preserve the feature branch until reviewed; do not merge, deploy, apply database migrations or activate external providers without completing the relevant checks and obtaining any required owner approval.

For every feature, report:
- what changed and exact repository paths/commit;
- whether typecheck and automated tests passed;
- whether SQL was merely committed or actually applied;
- whether deployment occurred;
- whether live end-to-end testing occurred;
- remaining limitations and next dependency.

Never present a scaffold, mock, catalogue record, scheduled routine or successful unit test as a live integration. Prefer small tested milestones over a large unverified implementation.

## 12. Current build checkpoint (2026-11-20)

- GitHub feature branch: `feat/universal-collection-engine`.
- Latest known commit: `322a5d4f7c9c63f1160f76e9b7546cae218ecdf9`.
- GitHub Actions run `44810087811`: typecheck and collection-engine tests both completed successfully.
- Migration `0010_universal_collection_engine.sql` is committed but has **not** been applied to Supabase.
- No collection adapter is registered; no collection network request can execute.
- No collection job type is enabled in the scheduler.
- No PR, merge or deployment has been performed for this feature branch.
- Next engineering milestone: finish the dedicated durable collection execution boundary—transactional run/job creation, Supabase persistence hooks for datasets/items/checkpoints, worker dispatch isolation, retry/recovery semantics, active cancellation, and integration tests—before exposing run creation or enabling any provider.



### Concise automatic messaging policy

The owner permits GiGo to automatically send messages only within a narrow, approved messaging scope. This is not blanket permission for all external execution.

- Messages must be short, structured, plain-text and direct. Initial defaults: subject maximum 80 characters and body maximum 500 characters.
- Preferred structure: brief greeting where appropriate; one evidence-backed reason for contact; one concise value proposition/useful point; at most one clear next step.
- No attachments, long introductions, multiple unrelated topics, invented personalization, unsupported claims or pressure tactics.
- Auto-send is allowed only for a specifically approved campaign using approved immutable templates and bounded recipients, schedule, follow-up count and sender identity.
- Every send must recheck contact authorization, registered-contact status where required, suppression/opt-out, reply/bounce/complaint state, campaign approval/revocation, quiet hours, rate limits, idempotency and provider/platform rules.
- Replies, opt-outs, complaints, hard bounces, campaign revocation and global pause stop subsequent sends.
- This does not authorize arbitrary cold messaging, bulk unsolicited messages, social DMs or bypassing platform restrictions. Other external actions remain separately gated.
- Financial execution remains permanently hard-denied.

## Autonomy and financial-control architecture

GiGo should progressively operate as an autonomous personal and business operating system, while the owner retains exclusive control over money and financial commitments.

### Action classes
- Observe/read: retrieve owner-authorized records and permitted public information.
- Analyse: reason over evidence, calculate estimates and prepare recommendations.
- Draft/prepare: create internal drafts, research briefs, tasks, offers, content and operational plans.
- Internal execute: perform bounded, reversible changes to GiGo-owned workspace records and jobs.
- External execute: send, publish, contact people, modify external accounts or otherwise create external side effects. Requires explicit approval and a bounded permission policy.
- Financial: payments, purchases, transfers, payouts, subscriptions, investments, trades, loans, charges, withdrawals and other money movement or financial commitments. Always denied to GiGo execution tools.

### Non-overridable owner boundary
- GiGo may prepare budgets, forecasts, unit economics, price comparisons, cost estimates, invoices and payment instructions.
- GiGo must not initiate, approve or execute payments, transfers, purchases, paid subscriptions/upgrades, investments, trades, loans, payouts or other financial commitments.
- Do not expose bank/payment credentials or money-moving tools to the general agent runtime.
- A broad autonomy toggle must never override the financial hard deny.
- Free-tier exhaustion must stop safely; no paid fallback or purchase.

### Permission and audit requirements
- Permission scopes must be least-privilege, owner-controlled, revocable and separately configurable by module and action class.
- Consequential external actions remain approval-gated until the owner has defined bounded policies.
- Record action intent, tool, classification, policy decision, approval reference, result, timestamps and stop reason in an owner-scoped audit log.
- Provide pause/stop controls and safe handling for retries, partial completion and ambiguous outcomes.
- Unknown tools fail closed.

### Current implementation checkpoint (2026-11-23)
- src/assistant/autonomy.ts defines the initial action classifier and policy evaluator.
- src/assistant/runtime.ts enforces the policy before executing model-requested tools.
- src/assistant/registry.ts exposes the current policy summary in capability reporting.
- tests/autonomy-policy.test.mjs covers default internal scopes, external approval gates, unknown-tool denial and the non-overridable financial hard deny.
- This is the first code-level policy layer only. Durable owner-configurable scopes, approval records, audit events, pause/stop controls and UI are not yet implemented.


## Durable autonomy governance (migration 0037)

Migration `0037_durable_autonomy_governance.sql` adds the first persistent governance data layer:
- `autonomy_control_state`: owner-scoped global pause state; absent state must be treated as paused/fail-closed by any future executor.
- `autonomy_policies`: owner-configurable non-financial scopes only. SQL constraints reject unknown scopes and require approval for generic external execution. There is no configurable financial scope.
- `autonomy_approvals`: exact tool, target reference, SHA-256 parameter binding, expiry and maximum action count; owner RPC supports creation and revocation.
- `autonomy_audit_events`: owner-readable, service-written audit trail with idempotency key uniqueness.

Owner policy/pause/approval changes use SECURITY DEFINER RPCs that derive ownership from `auth.uid()`; authenticated clients cannot directly forge policy, approval, pause or audit rows. Financial tool-name patterns are rejected again at approval creation as defense in depth; the TypeScript hard deny remains authoritative and must run before any persisted policy lookup.

Migration 0037 is committed but NOT applied. Runtime reads, approval consumption, audit emission, API endpoints and UI are not yet wired. Until that integration is complete, the schema does not enable autonomous external actions. The initial pause state intentionally fails closed when no owner control row exists.


## Partnership offer standard — 50/50 revenue share

Every GiGo-generated partnership proposal must include a clear **50/50 commercial offer**: the partner and GiGo's owner each receive 50% of the revenue attributable to the agreed partnership. This is a proposed commercial structure, not a claim that the prospect has accepted it and not a guarantee of earnings.

Message and deal safeguards:
- State the split plainly and briefly; make clear that both sides have an opportunity to earn from the partnership.
- Before any agreement is finalized, define in writing what revenue is included, how it is attributed/tracked, which direct costs (if any) are deducted before splitting, each party's responsibilities, payment timing/records, duration, refunds/chargebacks and exit terms.
- Default wording should describe a 50/50 split of **net partnership revenue after only mutually agreed, documented direct costs**. Do not silently redefine "50/50" as gross revenue, profit, commission or a split of all company revenue.
- Do not invent expected earnings, sales, audience performance or guaranteed results.
- GiGo may propose and explain the offer automatically inside an owner-approved partnership campaign. It must not accept counteroffers, negotiate binding terms, sign contracts, promise exclusivity, or make financial commitments on the owner's behalf. Material changes and final agreements require the owner's explicit approval.
- Keep the initial message concise (subject <=80 characters; body <=500 characters including the mandatory owner signature). The signature is appended by trusted rendering code; if the owner has not configured a confirmed signature name, sending fails closed.
- The 50/50 partnership offer does not override contact eligibility, marketing-provider registration, consent/lawful-basis review, suppression, opt-out, rate limits, approved-template, campaign or pause controls.

This is the default proposal structure for partnership messages, not a universal legal or tax conclusion. The parties must agree on the exact commercial definitions before launch.

## Durable autonomy implementation update — 2026-11-23

The following implementation supersedes the earlier checkpoint above:

- Migration 0037_durable_autonomy_governance.sql now has valid SQL function quoting and real line breaks. It defines owner-scoped pause, policy, approval and audit tables/RPCs.
- Migration 0039_autonomy_initialization_and_approval_consumption.sql adds an owner-authenticated initializer. First initialization creates a global pause and enables only the four internal scopes by default; external execution remains disabled and approval-required. It also adds a service-role-only atomic approval consumption RPC bound to owner, tool name, exact target, SHA-256 parameter hash, expiry, revocation and remaining action quota.
- src/assistant/runtime.ts now classifies financial and unknown tools before database access, reads the owner pause row and exact scope policy before every model-requested tool execution, and fails closed if either is missing or unavailable. It writes a service-role audit decision before execution; if the audit cannot be persisted, the tool does not run. It appends a completion/failure event afterward.
- External execution remains denied in runtime because no external tool adapter is yet wired to consume a matching approval and perform the required immediate pre-side-effect rechecks. Creating an approval record alone does not enable an external action.
- src/index.ts exposes owner-authenticated endpoints for reading autonomy state, initializing defaults, setting global pause, setting individual scope policy, listing approvals/audit events, creating exact-bound approvals and revoking approvals.
- public/settings.html / public/settings.js now expose owner signature settings, initialization, global pause/resume, internal-scope toggles and recent audit history. The signature UI uses the owner-confirmed STANLEE value and reports database state accurately.
- Campaign-kind API: POST /api/v1/outreach/campaigns/{campaign_id}/kind sets general or partnership through the owner-authenticated RPC. Partnership campaign messages receive the enforced 50/50 net-attributable-revenue wording and mandatory signature at the database layer.
- Automated CI run 45108697698 on commit 41963442f36ba2e68b0b2e28a089b0d0404f3b58 passed typecheck and the full collection-engine test workflow. Later approval/audit commits are still undergoing their own CI verification at the time of this update.
- All migrations 0037–0039 remain committed but unapplied; no Worker deployment has occurred. No message has been sent. Do not treat these settings or runtime controls as live until migrations are applied and the Worker is deployed/configured.
- Financial execution remains permanently hard-denied and is not part of any configurable policy. Zero-budget/free-tier constraints remain in force.
## Outreach Studio implementation update — 2026-11-23

- The owner-facing Outreach Studio now connects campaign creation/listing, general/partnership campaign kind, recipient management, contact-eligibility review, template authoring, bounded campaign-policy approval and message-queue preparation to the authenticated API routes.
- Queue preparation only writes messages through the trusted database renderer. The UI explicitly states that it does not send messages. Subject templates are limited to 80 characters and body templates to 340 characters before placeholder expansion, signature and partnership clause; the database enforces final rendered message limits.
- The owner must attest to the documented contact basis and provider marketing-audience registration and provide HTTPS evidence. This is not an automated verification of legal compliance or provider-side registration.
- No outbound provider adapter, signed webhook, send worker or live delivery is connected. Do not describe outreach as sending-capable until provider compliance, sender authentication, immediate pre-send suppression rechecks, webhook validation, pause/audit/approval integration and owner authorization are complete.
## Current implementation checkpoint — 2026-11-23 (continued)

- Durable autonomy has moved beyond the initial design: migrations 0037/0039 define owner pause, non-financial scopes, expiring exact-target/parameter approvals and atomic service-only consumption; owner APIs and settings UI manage safe initialization, pause and internal scope policies; audit events are shown in Settings. Runtime reads durable pause/policy before internal tool execution and fails closed if audit persistence is unavailable. External execution is still denied in runtime and no generic approval is consumed for outbound tools. Financial execution is permanently denied.
- Outreach Studio is no longer only a placeholder: public/outreach.html and public/outreach.js provide campaign creation/listing, general/partnership type, recipient management and eligibility review, template authoring, bounded campaign-policy approval and preparation of DB-rendered messages. The page states no live messages are sent. There is still no provider sender adapter, live delivery or verified provider webhook.
- Research Studio now allows manual evidence-status assessment (unreviewed, supports, contradicts, context, rejected) for saved source records. These are owner review labels, not automatic claim verification.
- Latest CI run for the Outreach copy assertion fix (0470f18a85c9b78929b875a4845155e4d75d510e, run 45108882905) succeeded. Research evidence UI/test commit 489c33e6bd557c83f1a9b1e4f137caf280f87b0a is pending CI at the time of this checkpoint.
- Remaining research work: uploaded PDF/HTML/CSV ingestion, full-text extraction, line/page-level evidence citations, claim-level verification and report export. Remaining collection work: authorized provider adapters and reliable deployment/credential configuration. Remaining business modules include launch, creative, customer support, analytics and learning, many of which remain registry-planned or placeholder pages.
- All migrations beyond the previously verified applied baseline remain committed code only; no migration has been applied in this milestone. No deployment, no live outbound messages and no money movement.

## Analytics implementation update — 2026-11-23

- Analytics now reads saved owner-scoped projects, tasks, research briefs, partner candidates, leads, offers and outreach campaigns through the authenticated API and derives record counts and approved-campaign counts.
- It is intentionally an operational snapshot, not a revenue dashboard. No revenue, profit, conversion, ROI or retention claims are displayed without connected underlying transaction/customer-event data.
## Launch Planner implementation update — 2026-11-23

- Launch Planner now uses the existing owner-scoped Projects and Tasks APIs to create launch projects, select an existing project, add a standard launch checklist, add custom milestones and track task status.
- The checklist covers customer/problem validation, offer economics, product readiness, sales assets, launch content, authorized distribution/partner preparation, customer support and post-launch measurement. These are internal tasks only; the module does not publish, send messages, purchase services or execute payments.
## Additional workspace modules — 2026-11-23

- Analytics: implemented an owner-scoped operational snapshot from projects, tasks, research, partners, leads, offers and outreach records. Counts/status only; no fabricated revenue, profit or ROI. Dashboard tests passed in CI run 45109041932.
- Launch Planner: implemented project selection/creation and launch checklist/custom milestone tracking on the existing Projects and Tasks APIs. Internal execution only; no external publishing or payments. Launch UI tests passed in CI run 45109122940.
- Marketing Studio: migration 0040 adds owner-private marketing draft records; API and UI support create/list/review-status changes. This is draft storage only and does not publish, send or purchase ads. Migration 0040 is not applied. UI/API CI runs passed; marketing test run 45109173405 was pending when this note was written.

## Marketing Studio implementation update — 2026-11-23

- Marketing Studio now saves owner-private drafts for social posts, email copy, landing pages, advertisements, video scripts, blog articles and other marketing assets. Owners can move drafts through draft, review, internally approved and archived states.
- This is content storage and review only. Internal approval does not publish content, send messages, buy advertisements or create an external campaign. External publishing/delivery integrations remain unimplemented and approval-gated.
## Customer Success implementation update — 2026-11-23

- Customer Success now stores owner-private support cases with customer details, issue description, priority, workflow status, internal notes and response drafts. Owners can create cases, update status and edit draft responses.
- This is an internal support tracker only. Response drafts are never sent by this module; refunds, payments and external account changes remain unavailable.
## Creative Studio implementation update — 2026-11-23

- Creative Studio now stores owner-private briefs for image, video, audio, brand identity, presentation and other creative asset types. It records the creative brief, generation prompt, target platform, format/aspect ratio, HTTPS reference links, production status, output URL and notes.
- Owners can track draft, ready, in-progress, complete and archived states. This is brief and output-reference management only; it does not itself generate media, publish content or purchase paid creative services.
## Learning Planner and Commerce Planning — 2026-11-23

- Learning & Accountability now creates learning plans using owner-scoped Projects and Tasks records, generates a standard study path, supports custom milestones and tracks task status. It does not automatically enroll in courses or send reminders. Tests passed in CI run 45109516981.
- Commerce Planning now reads saved products/offers and presents their entered price/cost assumptions and indicative net-before-tax estimates. It is not a payment system. The permanent financial hard deny remains absolute: GiGo cannot initiate or execute payments, refunds, transfers, purchases, subscriptions, investments or other financial commitments. Owner performs monetary actions manually.
- Creative Studio brief storage/API/UI is implemented, including output links and notes; it does not generate or publish media. Migration 0042 remains unapplied.
- Customer Success support-case tracking is implemented using migration 0041; its latest code correction removed the discarded feedback branch and retained only the support-case schema. Verify the latest CI run before considering this slice green.
- Migrations 0040–0042 are committed only, not applied. No deployment or external actions occurred.

## Autonomy approval-consumption hardening — 2026-11-23

- The service-role approval-consumption RPC now independently checks that the owner is globally unpaused, the external-execution policy exists and remains enabled/approval-required, and the requested tool name does not match permanent financial-action deny patterns. It also bounds tool and target lengths before atomic quota consumption.
- Re-initialization reports the actual stored pause state and does not silently re-pause or unpause the owner. External execution remains unavailable until a dedicated sender path is implemented and verified.
## Assistant Marketing Studio integration — 2026-11-23

- The AI Assistant can now list the owner's saved marketing drafts and create new owner-private marketing copy drafts through the registered, policy-classified tool runtime.
- These tools only observe or save drafts. They cannot publish posts, send email, buy advertisements or perform other external actions.
## Assistant Customer Success integration — 2026-11-23

- The AI Assistant can list owner-private support cases, create internal support cases and update case status, response drafts and notes through registered, policy-classified tools.
- These tools never contact customers or execute refunds, account changes or payments. Response text remains an internal draft until a separate, explicitly authorized delivery capability exists.
## Assistant Creative Studio integration — 2026-11-23

- The AI Assistant can list private creative briefs, save new briefs and generation prompts with HTTPS reference links, and update production status, output URL and notes.
- These tools organise and track creative work only. They do not generate media, publish assets or purchase creative services.
## Safety and Assistant workflow updates — 2026-11-23

- Research source URLs are now restricted to valid HTTPS links without embedded credentials, and unsafe legacy source links are not made clickable. This reduces unsafe link handling; it is not a claim that source content has been independently verified.
- The Assistant can list, create and update internal Customer Success cases and response drafts. These tools do not contact customers, issue refunds or change external accounts. Owner approval and any external action remain separate and currently unavailable.
- Durable approval consumption is hardened at the database layer to refuse financial action names, global pause, missing/disabled external policy and mismatched/expired/revoked/quota-exhausted approvals. Runtime external execution remains blocked pending sender-specific implementation and final pre-side-effect checks.

## Assistant module coverage — 2026-11-23

- The Assistant can now list/create Learning plans and manage study milestones through owner-scoped Projects/Tasks records. Course enrollment and automatic reminders remain unavailable.
- The Assistant can read an Analytics snapshot across owner-scoped business modules. It reports record counts/status only; each table query is capped at 1,000 rows and may be truncated. It does not invent revenue, profit, ROI or conversion metrics without transaction data.
- Customer Success Assistant tools can list/create/update internal support cases and response drafts, without contacting customers. Creative Studio Assistant tools can manage briefs and output references without generating or publishing media. Marketing Assistant tools save drafts only.
- These Assistant module capabilities passed the full test suite on commit ad7989c5985c96972a3ae86850e5f275399b977c. The count-cap disclosure refinement is pending CI.
- External execution remains disabled; financial execution remains permanently denied.

## Assistant Outreach preparation integration — 2026-11-23

- The Assistant can list campaigns, create unapproved campaign drafts, add recipients in an unreviewed state, save unapproved templates and prepare database-rendered messages only for campaigns that the owner has already approved and activated.
- Preparation is limited to 25 recipients per invocation and requires approved contact eligibility plus provider marketing-contact registration. The database performs final template rendering and signature/partnership checks. The tool does not send.
- The Assistant cannot approve campaigns, attest to contact eligibility, send messages, accept commercial counteroffers or sign agreements. Owner review and campaign-level approval remain mandatory; no provider sender or signed webhook is live.
- Assistant-created outreach templates are constrained to subject <=80 characters and body <=340 characters before trusted signature and partnership terms; the database still enforces final rendered body <=500 characters.

## Verified Assistant integration and production gates — 2026-11-23

- CI run 45110626222 passed TypeScript typecheck, browser JavaScript syntax validation and collection-engine tests on commit 3b890a2.
- The current feature branch now has owner-facing workflows for Research, Product/Partner, Leads/Offers, Outreach preparation, Marketing drafts, Launch milestones, Commerce planning, Creative briefs, Customer Support cases, Analytics snapshots, Learning plans, Operations and Settings. Assistant tools are connected for the main internal workflows and remain governed by durable pause/policy/audit controls.
- Production completion still requires: migration application in order, Cloudflare Worker deployment, live environment verification, provider sender/webhook integration under explicit owner authorization, approved platform-specific collection adapters, deeper full-text evidence ingestion and claim verification, scheduler/resume validation, and end-to-end tests against the live database.
- No migration or deployment is implied by CI success. External messages have not been sent and payment execution is permanently prohibited.
## Browser application integrity and CI — 2026-11-23

- Fixed a duplicate JavaScript declaration that blocked the main browser application script from parsing.
- CI now runs TypeScript typechecking, the complete Node test suite, and syntax checks for every browser JavaScript file under `public/`.
- Verified green on commit `1f648d2d194f0f09767adef39dbbbddadcda2022` (run `45110662642`).
- This is a code-quality milestone, not evidence that the latest database migrations are applied or that the Worker is deployed.


## Assistant Outreach preparation — 2026-11-23

- Assistant tool registry supports campaign listing/creation, recipient staging, template drafting and queue preparation only. Partnership drafts select the agreed 50/50 net revenue model. Queue preparation requires an already owner-approved active campaign plus eligible and provider-registered contacts; it does not deliver messages.
- External delivery remains unavailable; no provider adapter, signed inbound webhook or live sender is connected. The Outreach Studio page reflects this limitation.
- Universal Collection Engine's bounded runner and durable worker interfaces are present, but its adapter registry is empty. Public-web or social collection must not be advertised as active until a vetted adapter with network/redirect safety, permissions and quota checks is integrated.

## Analytics dashboard scope — 2026-11-23

The Analytics dashboard now summarizes saved records across Projects, Tasks, Research, Partners, Leads, Offers, Outreach, Marketing, Creative Studio and Customer Success. It reports workflow counts and approval status only. It must not imply revenue, profit, conversion, cost or ROI measurement until a verified transaction/analytics data source is integrated. API pagination may limit displayed counts. Financial execution remains hard-denied.

## Outreach Assistant readiness and CI — 2026-11-23

- GiGo Assistant can prepare draft outreach campaigns, add unreviewed recipients, save unapproved templates and prepare database-rendered messages for owner-approved campaigns and eligible registered recipients. It cannot approve a campaign, override recipient eligibility, send messages or sign/accept partnership terms.
- Partnership campaigns require the 50/50 net-revenue language, with only direct costs agreed in writing in advance. Subject template <=80 characters and body template <=340 characters before deterministic signature/partnership additions; final DB message guard remains <=500 characters including signature.
- CI run 45110662642 passed the full test suite and syntax-checks all browser JavaScript modules. The provider-neutral live sender and verified webhook remain unimplemented; no messages have been sent.
- No migration or deployment was performed. The confirmed STANLEE signature remains unconfigured in the database until migration 0038 is applied and owner settings API is called.

## Consolidated implementation and remaining dependencies — 2026-11-23

### Internal capabilities implemented in the current feature branch
The current branch contains owner-facing workflows and assistant tools for research briefs/evidence review, product and partner records, leads/offers, marketing drafts, outreach campaign preparation, launch planning, non-transactional commerce estimates, creative briefs, customer support cases, learning plans, analytics snapshots, operations and settings. The assistant's internal tool actions are classified and checked against durable owner pause/policy/audit state.

### Research and collection limitations
Research discovery stores scholarly metadata/abstracts from Crossref and OpenAlex and best-effort GDELT metadata. Owner review labels are available, but these are not automated fact-checks. PDF/HTML/CSV ingestion, full-text extraction, line/page citations, embeddings/vector search, claim-level verification and comprehensive exports remain future work.
The Universal Collection Engine includes one bounded public HTTPS metadata actor and a manual batch-worker workflow with DNS/IP pinning, redirect validation, robots checks, limits, resumable leases and durable persistence. It is not enabled by default and requires the collection schema/provider record, GitHub Actions secrets, a successful health check and owner dispatch. It must not bypass authentication, CAPTCHAs, robots restrictions or platform terms.

### External and financial actions
The remaining registry-planned capabilities are external outreach delivery, external launch publishing and commerce/payment integration. External delivery/publishing remain unavailable pending lawful provider adapters, verified sender identity, consent/registration, signed inbound webhooks, final pre-side-effect suppression checks, owner approval and audit. Commerce/payment execution remains permanently outside GiGo's authority; the owner performs all monetary actions manually.

### Verification and deployment boundary
CI run 45110662642 passed on commit 1f648d2d194f0f09767adef39dbbbddadcda2022, including TypeScript typecheck, the Node test suite and syntax checks for every browser JavaScript module. This confirms source-level quality only.
Migrations 0010–0042 are committed but not applied; 0002/0003 remain uncertain. No production deployment, migration application, outbound send, external publication or money movement is claimed. Before production use, reconcile migration history, apply migrations in order under owner control, save the confirmed STANLEE signature through Settings after migration 0038, initialize autonomy with the default global pause, configure free provider secrets, deploy deliberately and verify the live app.


## Production handover and source verification — 2026-11-23

- The repository now has a production readiness runbook at `docs/PRODUCTION_READINESS.md`, and the README, account setup and local development guides have been updated to reflect the current app rather than the initial scaffold.
- The manual GitHub Actions collection worker registers the reviewed safe public-HTTPS metadata adapter. It pins DNS to public IPv4, rejects private/reserved IPv4 ranges, revalidates redirects and robots policy, and applies request/byte/time/page limits. It is not a social-platform scraper and remains gated by migrations, provider registration, secrets and a successful manual health check.
- CI verifies source-level typecheck, tests and browser JavaScript syntax. This does not substitute for migration application, Worker deployment or authenticated end-to-end verification.


## Research evidence traceability — 2026-11-23

- Added migration `0043_research_evidence_traceability.sql` (commit `a11e37ffd4b76da41367567844f0e24c78b32ae7`). It adds owner-scoped exact evidence passages with page/paragraph/section/timestamp/row/cell locators, optional SHA-256 source-content hash, extraction method and explicit review state.
- Added atomic research claims with default `unverified` status, plus claim-to-passage relationships marked supports/contradicts/context. Database triggers enforce that source passages, claims and linked evidence belong to the same owner and research run. RLS is enabled on all three tables.
- Added `tests/research-evidence-traceability.test.mjs` (commit `d32f034885b71500228327d9ebecdb93ad348325`) to assert locator/hash constraints, unverified defaults, owner/run matching and RLS.
- This is the database foundation only. No PDF/HTML/CSV upload, extraction worker, API/UI route, OCR, semantic index or automatic claim verification has been implemented by this task. A stored excerpt is not proof that a claim is true; review remains explicit.
- CI run `45113531641` was queued for migration commit `a11e37f` at the time of writing; the separate test commit also needs its own CI result checked. Migration 0043 is committed and unapplied.


## Current delivery checkpoint — 2026-12-30

### Verified production foundations
- Production Supabase project `evluebrvgleewebddhjl` is healthy on PostgreSQL 17.12. Durable workflow migrations 0063–0068 are applied in order.
- Workflow resume now restores the aggregate state correctly; claim acquisition locks both step and parent workflow rows to serialize with owner pause/resume/cancel controls.
- PostgreSQL CI integration covers concurrent claim exclusion, lease expiry/reclaim and fencing, retry exhaustion, owner pause/policy gates, pause/claim serialization, resume state reconciliation and cancellation behavior.
- Operations Centre surfaces persisted retry times, attempt budgets and lifecycle counts. The workflow executor remains disabled by default in `wrangler.toml`.
- Scheduler heartbeat is live and recently reported success with zero queued-job work. This does not mean the workflow executor ran.
- The Assistant has recent usage records for OpenRouter Free and Groq in the last seven days. Usage records establish provider activity, not comprehensive end-to-end validation of every tool or provider fallback.

### Current blockers and remaining work
- Confirm the active Cloudflare production version before certifying the latest `main` UI/API code as live; the latest verified GitHub CI commit is `77f38138e6acc3f93542a4b8b8d442f939193542`.
- Collection providers Apify and Decodo are registered and their monthly quota policies are enabled (Apify: 50 requests/month with a $0.01 per-run cap; Decodo: 8,000 requests/month). Both remain `configured` with no successful health-check timestamp. Do not run a provider probe or collection batch until server-side credentials and the intended quota consumption are confirmed.
- Research currently has two draft runs and no stored research documents. PDF/binary extraction, robust HTML/CSV ingestion, page/line-level citations, claim verification and comprehensive report exports remain unfinished.
- Whop webhook/account binding still needs a verified signed delivery matching the configured account. The integration must not be described as production-ready until that test passes.
- Email provider sender identity, DNS alignment, suppression/eligibility checks, signed inbound webhook and delivery verification remain separate gates. No outbound email has been sent.
- Authenticated visual QA of the mobile-first workspace and contextual animation behavior remains outstanding.
- Financial execution remains permanently denied. External outreach, publishing and collection side effects remain separately approval-gated.

### Immediate completion sequence
1. Verify active Cloudflare Worker version and 100% traffic; deploy latest `main` only through the established owner-controlled production process.
2. Perform authenticated read-only smoke tests for sign-in, Overview, Operations Centre, Assistant, Settings and Research; confirm the live scheduler heartbeat.
3. Verify AI provider health and collection-provider health without exceeding the configured free quotas or creating paid usage.
4. Complete Research extraction/evidence traceability and the Whop signed webhook/account test.
5. Keep outbound delivery and the workflow executor disabled until separate bounded tests are approved.


## Creator video library → guided course product factory (2026-12-31)

- The creator product factory is a first-class extension of Product Studio, Learning, Research and Creative Studio, not a disconnected course generator. The goal is to turn a creator's own/rights-cleared video library into a sellable course plus a mobile-readable guided document and companion workbook/templates.
- Each lesson must link to exact source video time ranges, explain why to watch them, provide original teaching, numbered learner actions, a tangible expected output, a checkpoint/rubric, common mistakes and a clear next stage. Never invent timecodes or copy protected video/transcript content without rights.
- Implementation contract and phased plan: `docs/CREATOR_VIDEO_COURSE_FACTORY.md`. Initial domain core is being built with timestamp-preserving VTT/SRT parsing, video cue types, rights-aware release validation and Markdown guide rendering. This is not yet a complete user-facing course factory or production release.
- Existing gap confirmed: Product Studio saves product briefs/outlines; Learning saves project/task milestones; Creative Studio stores creative briefs/output references. None yet persists a creator video library and generates a full course deliverable end to end.


## Original BUILD · FIND & SEND · LAUNCH framework alignment — 2026-12-31

The earlier three-part product workflow remains a valid top-level business journey, with the central AI Brain and personal OS coordinating it:

1. **BUILD** — discover demand and customer problems; research evidence; validate the niche; design a differentiated product; produce a source-backed ebook, guide, course, workbook, templates or software concept; quality-check deliverables; connect product to offer and delivery planning. The creator video library/course factory extends this pillar.
2. **FIND & SEND** — discover and qualify creators/partners and leads; investigate public audience/product fit with evidence; prepare creator-specific product and partnership proposals; manage CRM and compliant outreach. Sender/provider policies, consent and approval gates remain binding; never claim external messaging is live until verified.
3. **LAUNCH** — coordinate product readiness, offer, storefront/checkout integration, landing-page and sales assets, creator promotion content, social posts/Reels/Shorts, campaign calendar and post-launch analytics. Publishing, payment and public account actions remain separately permission-gated.

Cross-cutting foundations are the private single-owner OS, central AI Brain, shared memory, Universal Collection Engine, Research/evidence, Projects/Tasks, durable Operations/Scheduler, Analytics, Learning and Settings. The modules are specialist capabilities in one orchestrated system, not separate disconnected products.

**Alignment audit:** these three journeys remain the correct product direction. Current implementation is uneven: core workspace and internal workflow foundations exist; Product Studio is still a brief/outline store; Learning is a milestone planner; Creative Studio stores briefs/output references; the creator video course factory is now being implemented as a dedicated Product Studio capability. FIND & SEND is constrained by incomplete/verified provider adapters and outbound policy; LAUNCH still needs end-to-end commerce, content production and analytics verification. Do not mark any pillar complete based only on page presence.


### Original Creative Studio output map

The original creative production scope includes eBooks, courses, property/Airbnb media, advertisements, Shorts, websites, social content, presentations, voice assets, brand identity, product photography and marketing assets. These are production tracks under the same Product Factory and Creative Studio workflow. The current Creative Studio is a brief/reference manager, not yet a full generator for every media type. The creator-video course factory is the first focused build-out of the eBook/course teaching-product path; remaining tracks need capability-specific generation, rights, quality and export gates rather than decorative buttons.


## GiGo operating model map

```mermaid
flowchart TB
  AI[Central AI Brain / Virtual Operating Partner]
  AI <--> OS[Private Owner Workspace: Memory · Projects · Tasks · Settings]
  AI <--> OPS[Operations Centre: Scheduler · Workflows · Approvals]
  AI <--> RES[Research + Evidence + Universal Collection Engine]
  RES --> BUILD[BUILD: Product Studio]
  BUILD --> CREATIVE[Creative Studio: eBooks · Courses · Guides · Media · Brand]
  CREATIVE --> COMMERCE[Commerce: Offers · Products · Store / Delivery]
  AI <--> FIND[FIND & SEND: Discovery · Partners · Leads / CRM · Outreach]
  COMMERCE --> LAUNCH[LAUNCH: Marketing · Campaigns · Social · Sales assets]
  FIND --> LAUNCH
  LAUNCH --> ANALYTICS[Analytics · Customer feedback · Learning]
  ANALYTICS --> AI
  OPS --> AI
```

The AI Brain is the coordinator, not a separate silo. Research/evidence supports BUILD and FIND; Product Studio owns product definition; Creative Studio creates deliverables; Commerce packages delivery; FIND & SEND handles discovery and approved outreach; LAUNCH prepares distribution; Analytics and Learning feed results back into planning. Operations Centre provides durable execution and approval boundaries across the system.
