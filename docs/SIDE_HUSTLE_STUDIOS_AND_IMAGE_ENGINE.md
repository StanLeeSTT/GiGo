# GiGo Side-Hustle Studios and Shared Image Engine

Status: architecture and delivery plan. No paid provider, customer delivery, external send or payment is activated by this document.

## Business objective

Build three sellable service studios on shared research, AI, media-processing, storage, approval and delivery infrastructure. The creator video course factory uses the same engine for covers, module artwork, diagrams and worksheets.

## Three service businesses

### GiGo Property Studio
**Customers:** Airbnb/short-let hosts, property managers, estate agents, hotels and serviced-apartment operators.

**Deliverables:** authentic listing-photo correction, consistent lighting/colour across a property, room ordering, listing titles/descriptions, verified amenity sheets, flyers and social posts.

**Non-negotiable quality rule:** preserve the real property. Default to deterministic brightness, white balance, colour, denoise, sharpness and perspective correction. Never invent a room, view, fixture, furniture item, appliance, amenity, property size or location. Keep originals and before/after comparisons. Generative staging is separate, clearly labelled as a concept and never represented as an authentic listing photo.

### GiGo Ad Studio
**Customers:** restaurants, hotels, real estate, fashion, ecommerce, beauty, schools, training providers and local services.

**Deliverables:** ad audit, positioning/offer critique, creative brief, original concepts, image assets, copy, headlines, calls to action, platform variants and export-ready campaign packs.

**Quality rule:** every product/business claim must trace to client-provided facts. No invented testimonials, discounts, results, certifications, endorsements or product features. Use deterministic typography/layout for logos, prices and text; do not rely on image-model spelling.

**Priority:** this is the primary generative-image workload and first studio to package commercially.

### GiGo Shorts Studio
**Customers:** YouTubers, podcasters, educators, coaches, businesses, webinar/interview and event producers.

**Deliverables:** transcript, highlight shortlist with source timecodes, vertical/horizontal clips, captions, title/hook suggestions, thumbnails and export manifest.

**Quality rule:** only client-owned or expressly authorised footage; retain source timecodes; verify captions; confirm audio/music rights; require client approval of final cuts. Video clipping, transcription and FFmpeg rendering are the core service; image generation mainly supports thumbnails/cover art.

## Creator course factory

Partner permission must explicitly cover the identified social channels/video library, course derivation, commercial distribution and course-link promotion. Public availability is not permission. Build original educational structure, explanations, steps, checkpoints and worksheets. Preserve source URLs and exact timestamps. Do not copy/download partner footage unless separate media-reproduction rights are granted.

Use image generation for course covers, module art, diagrams and worksheets only when useful. Use approved partner brand/reference assets. Generated illustrations must not imply that the partner said, did, endorsed or demonstrated something unsupported by the source. Quality gates include source coverage, lesson completeness, unsupported-claim checks, partner/brand review, pricing and revenue-share review, and owner approval before Whop publication or partner email.

## Shared image engine — model strategy

- **Primary candidate: Cloudflare Workers AI @cf/black-forest-labs/flux-2-klein-4b.** Four fixed inference steps; supports up to four reference images and reference-based editing. Target Ad Studio creative, course covers/module art and controlled reference edits after verifying availability, response format and actual Neuron consumption on GiGo's account.
- **Fallback: @cf/black-forest-labs/flux-1-schnell.** Retain for simple text-to-image while the existing integration remains stable. It is not the reference-edit engine.
- **Do not use FLUX.2 Klein 9B as the free-plan default.** Its neuron pricing is materially higher. Consider only as a future quality tier if a real budget is approved.
- No paid image API, prepaid credits, card-required provider or GPU subscription without explicit owner approval.
- Kaggle is suitable for manually launched experiments/batch work, not a dependable always-on endpoint: GPU availability may queue and notebook sessions are time-limited.

Cloudflare currently documents 10,000 Workers AI Neurons/day on Workers Free, resetting at 00:00 UTC. FLUX.2 Klein 4B is priced by image tiles: documented 5.37 Neurons per 512×512 input tile and 26.05 per 512×512 output tile. Reference count and output resolution change cost. Do not assume a flat cost per image. Estimate reservations from input/output tiles, reconcile actual usage where possible, retain a safety margin, and stop rather than switch to paid generation when the free quota is exhausted. The existing FLUX.1 route reserves 400 Neurons per attempt and caps GiGo at 8,000/day; revisit only after measured Klein usage and quota tests.

## Shared image pipeline

1. Authenticated intake, client/project, consent and source-rights record.
2. Studio profile: property, ad, shorts thumbnail, course cover or course illustration.
3. Validate MIME by content, file size/dimensions, ownership, rights and reference count.
4. Build studio-specific prompts and hard constraints from approved client facts/brand kit.
5. Reserve quota and create a durable job before inference.
6. Route property authenticity-sensitive jobs to deterministic correction first; use Klein 4B for reference edits/creative generation; retain schnell for text-only fallback.
7. Bound inference time/retries; persist ambiguous outcomes and reconcile rather than retry blindly.
8. Validate/decode outputs, dimensions, size and content type; sanitise metadata.
9. Store originals and generated versions separately in private storage.
10. Provide preview, side-by-side comparison, version history and owner/client approval.
11. Compose logos, typography, prices, QR codes and CTAs deterministically after image generation.
12. Export to studio-specific formats with signed expiring links and delivery audit.

## Target data model

- creative_jobs: owner/client/project, studio/job type, status, brief, rights reference, requested model, reserved/actual Neurons, retry/reconciliation state, review/delivery state, idempotency key and timestamps.
- creative_assets: source/generated/edited role, parent asset, object key, MIME, dimensions, bytes, prompt/model/version, seed when available, rights reference and approval.
- creative_job_events: append-only queued/reserved/started/generated/failed/reviewed/approved/exported/delivered lifecycle.
- RLS and private storage isolate clients. Keep current creative_assets and quota ledger compatible; add new migrations rather than rewriting historical ones.

## Studio experience and pricing readiness

One shared engine, three distinct workflows and deliverable templates. Reuse client facts and brand kits rather than repeatedly asking. Show concise progress by default; reveal technical details on demand. Client approval is separate from GiGo's internal QA. Save brand kits only with explicit rights and retention settings. Build a pricing calculator from labour, revisions, model/storage and direct delivery costs, but do not auto-quote, sign, collect payment or promise earnings until separately authorised and tested.

Commercial order: Ad Studio campaign packs; Property Studio photo/listing packs; Shorts Studio clip packs. Creator courses remain a strategic partner-distribution product.

## Roadmap

**Phase A — foundations:** verify merged code and migration state; create shared job contracts; add Klein 4B reference input behind a feature flag; add tile-aware cost estimates and actual usage reconciliation; add studio metadata, lineage and approval events; test only synthetic/non-sensitive fixtures.

**Phase B — Ad Studio MVP:** brief intake, brand kit, ad audit, concepts, generation, deterministic copy/layout, platform sizes, preview/revisions, client/project records and delivery tracking.

**Phase C — Property Studio MVP:** deterministic correction, before/after review, property-fact lock and authenticity checklist; generative staging stays separate.

**Phase D — Shorts Studio MVP:** transcript/highlight workflow, FFmpeg rendering, caption correction, source timecodes and thumbnail generation.

**Phase E — course/Whop:** finish resumable authoring and provider-ID reconciliation; create product/one-time plan/checkout through immutable approvals; keep public visibility a separate approval; test purchase/refund/dispute reconciliation and learner access; connect partner email only after sender identity, recipient permission, suppression, quota, audit and explicit send approval.

## Release gates

- Unit tests for validation, quota math, idempotency, retries, lineage and studio-specific constraints.
- Integration tests for model request/response and private storage using synthetic sample images.
- Verify Klein access and actual Neuron usage on GiGo's Cloudflare account before enabling it.
- Validate migrations in an isolated database before production application.
- No real client uploads, public Whop products, outbound partner emails or payments during development tests.
- Do not call a studio customer-ready until intake, processing, review, export, delivery and recovery pass end-to-end tests.
