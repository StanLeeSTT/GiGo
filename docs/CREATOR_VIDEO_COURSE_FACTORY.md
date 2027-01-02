# Creator Video Library → Guided Course Product Factory

**Status:** first domain-core implementation in progress; not yet a complete user-facing product or production release.

## Product outcome

GiGo should let a creator turn their own video library and knowledge into a structured, teachable, commercially reviewable digital product. The output is not a transcript dump. It is a guided learning journey in which each stage tells the learner:

1. what to watch in the creator's source video, with an exact verified time range;
2. what concept or technique to understand;
3. what to do next, in plain step-by-step instructions;
4. what tangible output to produce;
5. how to check whether the stage was completed correctly;
6. what common mistakes to avoid; and
7. when to move to the next stage.

The core product may include a course guide, learner workbook, checklists, templates, practical assignments, quizzes, facilitator notes and launch assets. The course must teach a clear transformation rather than merely describe topics.

## Creator library and evidence model

A creator library item should retain:
- owner-scoped stable ID, title, platform and canonical source URL;
- video duration and available metadata;
- source access method and observation timestamp;
- rights state: creator-owned, licensed, permission granted, reference-only or unknown;
- permission/licence evidence and any usage restrictions;
- optional owner-supplied or lawfully obtained transcript/caption track.

Caption/transcript cues retain exact start/end seconds. GiGo must not invent timestamps. If the creator has not supplied a transcript and no lawful transcript source is available, the UI should request one or mark the video as metadata-only. Do not bypass platform access controls or download third-party video content.

A video can be cited as a reference without permission to reproduce its footage or transcript. Commercial course material derived from a source requires a rights state appropriate to the intended use. Unknown or reference-only sources must block commercial release until the owner resolves rights. Creator-owned footage can be embedded or excerpted only within the creator's actual ownership and platform terms.

## Guided course structure

The persistent course structure should be:
- **Product**: target customer, problem, promise, price hypothesis, positioning and validation.
- **Course**: audience, measurable outcome, prerequisites, scope and version.
- **Module**: one coherent stage of the transformation.
- **Lesson**: objective, duration, video references, steps, deliverables, checkpoint and common mistakes.
- **Video cue**: source video ID, exact start/end time, why to watch this segment, transcript evidence locator.
- **Learner step**: instruction, expected output, estimated time, tools/materials and completion state.
- **Assessment**: checkpoint, quiz, rubric or practical proof.
- **Asset**: workbook page, checklist, template, worksheet, script or other downloadable companion.
- **Release manifest**: generated files, version, source snapshot, rights status, review status and known limitations.

## Guided lesson template

Each lesson should be presented in this order:

1. **Outcome** — what the learner can do at the end.
2. **Watch** — source video title and clickable link, exact time range and reason for watching.
3. **Understand** — concise teaching explanation in original language, based on reviewed source evidence.
4. **Do** — numbered actions, one task at a time.
5. **Produce** — a concrete deliverable or proof of work.
6. **Check** — self-check, quiz, rubric or pass condition.
7. **Fix** — common mistakes and troubleshooting.
8. **Continue** — the next lesson and why it follows.

Where a task is time-based, the guide should make the timing explicit: e.g. "Watch 02:10–04:35", "spend 10 minutes drafting", "complete the 5-minute check". Do not imply the video segment's elapsed time is the same as the learner's task time.

## Product generation pipeline

1. **Intake**: identify creator, audience, desired transformation, current skill level, constraints, product format and commercial goal.
2. **Library connect**: add owned videos or permitted references; verify metadata, source URL and rights.
3. **Transcript and timeline**: parse supplied VTT/SRT/text captions; preserve timestamps; split into teachable concepts and examples.
4. **Evidence map**: link each teaching claim and procedure to one or more source video segments and any independent research.
5. **Curriculum design**: order modules by prerequisite and learner progression; define outcomes and checkpoints.
6. **Lesson drafting**: generate original explanations, step-by-step instructions, examples, exercises, templates and assessment rubrics from approved source evidence.
7. **Companion assets**: generate workbook, worksheets, checklists, scripts, templates, glossary and implementation tracker.
8. **Editorial QA**: check completeness, consistency, readability, factual support, instructional sequence, duplicate/repetitive material, accessibility, localization and rights.
9. **Commercial QA**: confirm the product solves a real buyer problem, has a clear promise, appropriate scope, original value, deliverables, pricing assumptions, refund/delivery notes and validation evidence.
10. **Export and version**: create editable master plus polished PDF/DOCX and companion assets; validate files, page references, links, contents and manifest before marking ready.
11. **Launch preparation**: create offer description, sales page copy, previews, creator promotion plan and launch tasks. Publishing, payment setup and public promotion remain separately permission-gated.

## Quality gates

A product must not be marked commercially ready just because a file was exported. At minimum:
- every lesson has a measurable objective, source reference, actionable steps, expected output and checkpoint;
- every video timecode is valid and within the known video duration;
- every source has provenance and an appropriate rights state;
- no unsupported facts, fake testimonials, invented results or unverified income claims;
- the product promise matches the actual content and deliverables;
- the guide is complete, readable on mobile, accessible and free of placeholder text;
- all generated files open and contain expected sections;
- all factual claims have appropriate source evidence;
- owner editorial and commercial approval is recorded before release.

## Implementation phases

### Phase 1 — deterministic domain core
- Typed video, caption cue, course, lesson, learner-step and rights models.
- VTT/SRT parser retaining exact timestamps.
- Timecode formatter.
- Course release-readiness validator.
- Guided Markdown renderer with source links, time ranges, action steps and checkpoints.
- Unit tests using synthetic creator-owned video fixtures.

### Phase 2 — private creator library and persistence
- Owner-scoped video records and rights evidence.
- Secure upload of caption/transcript files to private storage, with size and type limits.
- Video duration and source metadata capture.
- Caption cue persistence and transcript search.
- No third-party video downloading or rights circumvention.

### Phase 3 — Product Studio integration
- Course-builder UI: library, audience/outcome, curriculum, lesson timeline and guided step editor.
- Connect product records to source videos, lesson references and generated assets.
- Reuse Research evidence and AI provider router for source-grounded drafting.
- Keep generation resumable with checkpoints and explicit draft/review/ready states.

### Phase 4 — sellable content package
- Chapter/lesson generation and editing.
- Workbook, checklists, templates, assessments and implementation tracker.
- PDF/DOCX/Markdown/JSON exports and manifest.
- Automated content and rights QA, plus owner review.

### Phase 5 — learner experience
- Course delivery view with lesson progress, video timecode links, learner actions, uploads/proof, quizzes and completion status.
- Mobile-first learner navigation.
- Optional future hosted course delivery only after owner chooses a delivery platform and permissions are reviewed.

## Existing capability gap (baseline inspected 2026-12-31)

- Product Studio currently saves product briefs and outlines; it does not generate complete sellable deliverables.
- Learning currently creates Projects/Tasks-based learning plans and generic milestones; it is not a video-referenced course player or creator course authoring system.
- Creative Studio currently stores briefs and output references; it is not a complete media production engine.
- Research supports owner-private evidence and PDF text extraction with page locators, but source review, claim linking and exports still need full end-to-end runtime verification.
- Universal Collection Engine has durable execution interfaces and a bounded public HTTPS metadata actor; adapter availability and platform-specific video/library integrations are not yet complete.
- The current first code milestone adds timestamp-preserving caption parsing, video cue types, course readiness validation and a guided Markdown renderer. It does not yet persist library videos or call an AI model to draft full course content.

## Non-goals and safety

- Do not scrape private libraries, bypass logins, paywalls, CAPTCHAs, robots or platform restrictions.
- Do not assume that a public video is licensed for resale or derivative use.
- Do not reproduce full transcripts, footage, voice, likeness or creator assets without rights.
- Do not invent video timestamps or learner outcomes.
- Do not publish, sell, send promotional messages or make financial commitments without the owner's explicit authorisation.


### Persistence schema milestone

A forward-only migration draft `supabase/migrations/0069_creator_video_course_factory.sql` adds owner-scoped video metadata, timestamped caption cues, courses, modules, lessons, video timecode references, numbered learner steps and companion assets. Child foreign keys carry `user_id` and composite parent identifiers to prevent cross-owner references. RLS is enabled on all eight tables. The migration is not applied to production and must receive schema review plus explicit owner approval before production application.


Commercial rights verification is stricter than a rights-status dropdown: third-party sources marked licensed or permission-granted require an HTTPS licence/permission evidence link before the course release gate passes. Creator-owned sources can be marked owner-created, while reference-only/unknown sources cannot be used to derive commercial teaching content.


## Production implementation checkpoint — 2027-01-01

The implementation branch now includes the private creator video metadata API, WebVTT/SRT caption import, timestamp-preserving cue storage, rights-aware AI course generation, structured lesson editing, Markdown export, print-to-PDF, and owner-managed learner enrollment/progress tracking. The AI generation path requires imported captions from at least one owner-created or rights-cleared video, and the quality gate rejects lesson timecodes that do not overlap the stored caption evidence.

Migration 0069 creates the owner-private source/course foundation. Migration 0074 adds structured course JSON, learner enrollment/progress records and the atomic caption replacement RPC. These migrations remain pending production application until isolated PostgreSQL integration and full CI pass. DOCX export and a learner-facing course portal are not yet implemented.


## Security rollout verification — 2027-01-01

Migrations 0069, 0074 and 0075 are applied in production. All ten creator tables have RLS enabled and anonymous table privileges revoked. The caption replacement RPC is SECURITY INVOKER, executable only by authenticated users. A production authenticated-role smoke test stored and read back two timestamped cues and removed its temporary test video. The remaining gate is the deployed Worker HTTP smoke test.

## Partner → Course → Whop commercial workflow

The intended partner-led flow is:

1. Discover and qualify a partner from permitted public creator metadata and approved collection providers. Store canonical public profile/video references and provenance. Do not bypass login walls, platform restrictions, robots/terms, or download third-party media.
2. Obtain partner's explicit written permission and record the evidence URL, identity verification, covered platforms, expiry/restrictions, and allowed uses. A grant must explicitly cover `derive_course`, `commercial_distribution`, and `promote_course_link`.
3. Link each partner video to that exact partner and authorization. Only licensed or permission-granted videos bound to the same authorization may be used to generate a partner course.
4. Generate original lessons from permitted timestamped captions and other authorized source material. Keep the original video as a link/reference unless the permission expressly covers additional uses.
5. Complete editorial QA, commercial QA, and partner review. No unsupported claims, fabricated timestamps, copied transcripts, or unverified income promises.
6. Prepare a Whop product, one-time variant, checkout link, and distribution manifest. Keep the product hidden until all checks and approvals are complete.
7. Require explicit owner approval for each consequential Whop action (product, price/variant, checkout and making the listing public). Use stable idempotency keys and reconcile ambiguous outcomes before retrying.
8. After Whop confirms a successful purchase through a verified signed webhook, map the product/variant to the course, grant the buyer course access, and track progress. The partner receives the approved purchase URL and shares it with followers; GiGo does not send partner messages without separate approval.
9. Monitor sales, refunds/chargebacks, access state, learner progress and partner performance. Revocation or expiry of source permission blocks new distribution and triggers review of any live listing.

### Implemented in migrations 0077–0078

- `creator_partner_authorizations` stores owner-verified written permission, covered social platforms, permitted uses, evidence, effective/expiry dates and revocation. Distribution rows are owner-readable but write-restricted to the trusted Worker service role (migration 0078).
- Creator videos and courses can be bound to a Partner Studio candidate and the exact authorization.
- Partner course generation rejects expired/revoked/mismatched grants and requires all selected videos to have matching licensed/permission-granted rights.
- `creator_course_distributions` stores Whop product/variant/checkout references, price, approval request, idempotency and lifecycle state. Database guards prevent a distribution entering approval/publishing/published states without a matching verified partner grant and an owner approval reference.
- Partners & Outreach now captures written partner acceptance of the course-creation, Whop commercial-sale and link-promotion terms, including covered platforms and agreed restrictions. Product Studio no longer asks the owner to complete a second authorization form; it automatically binds the active partner acceptance when a partner is selected.

### Not yet implemented / release blockers

- GiGo's Worker has not yet implemented the full Whop product → variant → checkout → public visibility execution chain for these distribution records. No Whop product, price or checkout was created by migration 0077.
- Whop purchase webhooks are currently persisted as a sales ledger; they do not yet grant access to a specific creator course.
- Learner sign-in, purchase verification, course player, learner progress UI and partner-facing purchase-link handoff still need implementation and end-to-end tests.
- The Whop connected account currently has no products. Account connection is verified, but that does not mean course publishing is live.
- Partner acceptance is recorded from Partners & Outreach against the partner's written acceptance evidence. The owner must verify the partner identity, evidence and scope; a URL alone is not proof of acceptance.
- Scraping provider readiness must be verified independently. Apify/Decodo quota-gated providers must not be invoked unless their owner quota is explicitly authorized.

- Whop management now supports durable-approval-gated creation of a hidden one-time course variant (`POST /variants`) and a separate checkout configuration (`POST /checkout_configurations`). Both actions are pinned to the configured GiGo Whop account, idempotent, and audited through the existing Whop action execution ledger. Product creation is forced hidden; making a product visible remains a separate approved product update.
- These actions are backend primitives only at this checkpoint. The creator distribution UI/orchestrator still needs to create the distribution manifest, request the ordered approvals, execute and reconcile each step, store the returned IDs/checkout URL, and then enable partner link handoff. No real Whop product, variant or checkout was created in these tests.


### UX correction — partner acceptance belongs in outreach

The separate authorization form has been removed from Product Studio. Partners & Outreach now contains the acceptance record, explaining that the partner's agreed video references and permitted captions will be used to create an original course, sold through Whop, with the partner sharing the purchase link. The record captures written acceptance evidence, covered platforms, explicit course-derivation/commercial-sale/link-promotion agreement and negotiated restrictions (including revenue share, costs, source/video scope and duties). Product Studio selects the partner and automatically binds the active agreement; the user does not re-enter the same authorization there. A general partnership response without those explicit terms must not be treated as course-commercial permission.


## Verified Whop purchase fulfilment and learner access — implementation in progress

Migration 0079 adds a server-only course entitlement ledger. The signed Whop webhook now hashes a valid buyer email before persistence (raw email is not stored), stores the provider buyer ID when present, persists the verified event idempotently, and invokes an idempotent service-role RPC. Only a published GiGo distribution matching both the exact Whop product ID and variant/plan ID can create access. Refund and dispute events revoke active entitlements. A missing buyer identity leaves the sale recorded but does not silently grant access.

Migration 0080 adds learner read policies for course content, tied to an active entitlement. The learner library endpoint requires a confirmed Supabase email, hashes that verified email, claims matching active purchases, creates the learner enrollment and returns only entitled course content. The portal endpoint is `GET /api/v1/creator/learner/courses`. Learner-facing UI and progress-write endpoints remain outstanding. These migrations are branch-only until CI and database review pass; no production schema changes or real Whop events have been applied/tested for this milestone.

Learner progress can now be saved through `POST /api/v1/creator/learner/progress`. The Worker verifies that the caller owns an active enrollment before deriving the course owner/course IDs and performing an RLS-checked upsert. This is an API foundation; a polished learner-facing UI and end-to-end live payment test remain outstanding.

The Learning page now contains a purchased-course library. It loads the verified-email course list, renders entitled course modules and lessons, and lets learners mark lessons complete through the enrollment-checked progress endpoint. The learner experience is currently a first functional view; additional polish, source video links, richer checkpoint capture and live purchase reconciliation testing remain planned.

The owner-side API now supports listing and creating idempotent Whop distribution drafts at `/api/v1/creator/course-distributions`. Draft creation validates the selected course is ready and partner-bound, rechecks the active written authorization and all required uses, pins the configured seller account, and stores price/currency without creating a Whop product or checkout. Approval orchestration and the Products/Commerce UI remain to be connected.


The Product Studio Whop Distribution panel now creates and lists private owner-scoped distribution drafts. The draft API rechecks the partner grant and does not create a Whop product or checkout. Ordered approval/execution and partner link handoff are still outstanding.


## Native Whop Courses delivery — 2027-01-02

Whop exposes a built-in Courses app (app_0vPZThfBpAwLo) and currently documents supported legacy course-authoring endpoints. A partner course can be represented as a private Courses experience, a hidden course, chapters for GiGo modules, and text lessons for GiGo lessons. Each text lesson carries original instruction, expected outputs, checkpoints, and links to the partner's agreed source videos with exact verified time ranges. GiGo must not copy or download third-party footage as part of this text-course upload.

The Worker now has approval-gated backend actions for creating a private experience, hidden course, chapter and text lesson, plus a separate course visibility update. Product creation can bind experience_ids so the product's paid members receive the course experience. A pure manifest builder is in src/product-factory/whop-course-content.ts. This does not yet constitute an end-to-end uploader: the distribution orchestrator must still execute the steps in dependency order, persist and reconcile every exp_/cors_/chap_/lesn_ ID, attach the experience to the hidden product, create the one-time variant and checkout, and only publish after owner approval. No provider mutation was executed in this checkpoint.

Required Whop key scopes to verify before runtime testing: experience:create, courses:update, product create/update scopes, and variant/checkout scopes. The Courses app ID is verified from the Whop app directory; GiGo's Cloudflare Worker API key's effective scopes are not yet verified. Whop's course resources are documented under the legacy API and marked supported, but check the Whop API stability page before a long-term production commitment.


The course-content module now also exports `buildNextWhopCourseUploadStage(manifest, distributionId, progress)`. This is a deterministic resumable state planner for Whop's authoring sequence: create the private experience, create the hidden course, create each chapter, then create each text lesson. It returns only the next action, carries a stable idempotency key for that distribution/stage, and accepts previously persisted provider IDs to resume after a partial failure. Tests cover order, resume and invalid provider IDs. The helper is deliberately side-effect-free. The remaining integration work is to call it from the authenticated owner route, require the existing immutable Whop approval for each external write, persist returned IDs in `creator_course_distributions.provider_result`, and then continue with product/variant/checkout and publication gates. No live Whop API call has been made.


## Owner-approved resumable Whop stage API — 2027-01-02

The Product Studio distribution panel now connects to the owner-only Worker stage endpoints. The owner can preview the next stage, create an immutable approval, review it in Operations, and execute only that saved approved stage. The Worker reconstructs the manifest from the stored guided course and private partner video records; it rechecks partner identity, the active grant and the required `derive_course`, `commercial_distribution`, and `promote_course_link` uses when preparing and immediately before executing a stage. Every source video must still have permission-granted status and HTTPS rights evidence.

The resumable sequence is: private Whop Courses experience, hidden course, chapter per module, text lesson per lesson, hidden product linked to the experience, hidden one-time plan, checkout, separately approved course visibility, separately approved product visibility. Experience/course/chapter/lesson/product/variant IDs and checkout URL are persisted as the workflow progresses. Migration 0082 adds the Whop experience/course IDs and a distinct course visibility timestamp. Provider 202/ambiguous outcomes remain pending for reconciliation; the Worker does not blindly retry them. Paused/failed/reconciliation-required distributions cannot advance.

This is code-level integration only. No real Whop provider mutation or live purchase/refund test has occurred. Verify `WHOP_API_KEY` scopes and actual Whop response ID prefixes in a safe test environment before first use. Apply migration 0082 only after database validation and a deliberate production migration step.


## Correction after live schema inspection — 2027-01-02

- The earlier Jan 1 notes describing creator migration 0069 as pending are superseded. The connected production migration ledger now includes `creator_video_course_factory`, `creator_course_content_and_progress` and `harden_creator_course_permissions`; read-only schema inspection confirms `creator_library_videos`, `creator_courses`, `creator_course_enrollments` and `creator_course_progress` exist with RLS enabled.
- The creator video library UI/API and caption-import/course-generation UI/API are present on current `main`; the old draft PR #125 is stale and its relevant code/test files are already present on main. The PR should be closed as superseded rather than merged again.
- This does not prove the entire course factory is commercially complete: caption text is currently imported through a manual caption-text field, not automatically scraped from social platforms. Provider-specific, terms-compliant transcript acquisition remains separate work and depends on each platform's available permissions/API access. The AI course-drafting endpoint, guided editor, Markdown/DOCX export, review gate and Whop distribution code exist, but the Whop provider-ID migration 0082 is still pending production.
