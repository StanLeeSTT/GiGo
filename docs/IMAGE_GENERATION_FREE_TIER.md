# GiGo free-only image generation

## First engine

GiGo's first image-generation engine is Cloudflare Workers AI **FLUX.1 [schnell]** through the existing Worker AI binding. No external image API key, paid fallback, GPU subscription or card-required provider is added.

Cloudflare currently documents 10,000 Workers AI Neurons per day at no charge on Workers Free. GiGo reserves 400 Neurons per image in an owner-scoped UTC-day ledger and stops at 8,000 reserved Neurons (20 attempts/day). The 2,000-Neuron margin is intentional. Failed attempts remain reserved. Cloudflare's account-level free limit is the final hard stop. Keep the Cloudflare account on Workers Free; do not upgrade or add prepaid AI credits. If the account is on a paid plan or Cloudflare changes its free allocation, re-check billing before enabling generation.

Model: `@cf/black-forest-labs/flux-1-schnell`; fixed 4 inference steps; one image per request; prompt maximum 2,048 characters; private output maximum 5 MiB. Cloudflare's model page currently lists zero data retention.

## Private output storage

Generated JPEGs are stored in private Supabase Storage bucket `gigo-creative-private`, under `{auth-user-uuid}/{asset-uuid}.jpg`. The bucket is not public. The browser receives short-lived signed preview URLs; downloads and deletion go through authenticated GiGo API routes. Asset metadata is owner-scoped with RLS.

## Required setup

1. Apply `supabase/migrations/0054_creative_image_generation.sql` once in Supabase SQL Editor after the code is approved. Do not rerun migrations 0052/0053.
2. Confirm Cloudflare remains on Workers Free.
3. Confirm the deployed Worker has the `AI` binding from `wrangler.toml`. No API token is needed for the binding.
4. After deployment, test one non-sensitive prompt and verify preview, download, delete and daily reservation counter.

No migration is applied and no production binding is changed by this source branch. Do not claim this feature is live until migration, binding deployment and authenticated smoke test are complete.


## Image-to-image candidate — 2027-01-02

The existing GiGo Image Studio path uses FLUX.1 schnell as text-to-image only. Cloudflare Workers AI also documents FLUX.2 klein 4B, a fixed four-step model supporting up to four reference images via multipart input. This is a candidate for reference-based edits across future site workflows without introducing a separate image-provider API key. Cloudflare's current Workers Free allocation is 10,000 Neurons/day; model-specific neuron usage varies by input/output resolution, so measure actual use and retain GiGo's conservative per-owner daily reservation rather than assuming every request costs the same.

Do not switch the production model until an isolated test confirms the model is available on the account's current Workers Free plan, the response format and byte-size handling are correct, the actual neuron charge is recorded, and the output quality is reviewed. Property-photo workflows must preserve the original image and must not claim exact structural fidelity from a generative edit. Use a non-generative correction path for strict property-faithful enhancement; present generative staging as a separate, clearly labelled option.

Kaggle GPU sessions can support manually triggered batch experiments but are time-limited and may queue, so they are not an always-on inference service. Comfy Cloud currently offers a small free trial but its production API requires a paid plan; it is not the chosen $0 production backend.


## Mapping the shared generator to GiGo's three site businesses

- GiGo Property Studio: strict property-preservation mode. Start with deterministic brightness, white balance, color, sharpness, denoise and perspective correction where available. Preserve the source image and expose before/after review. Never generate or imply nonexistent rooms, furniture, fixtures, views or amenities. Generative restyling/staging must be a separate labelled option and never substitute for an authentic listing photo.
- GiGo Ad Studio: primary generative-creative workload. Analyse the supplied advert, then generate original campaign concepts, graphics, backgrounds, social-format variants and thumbnails from source material the client is allowed to use. Keep copy and image claims consistent with the real business/product.
- GiGo Shorts Studio: video-first. Use transcription, scene/highlight selection, FFmpeg clipping and caption/subtitle generation for owned or authorised long videos. The image model is mainly for optional thumbnails/cover art, not the core clipping engine.

All three should call one shared GiGo image service with owner/client job records, private storage, prompt/version metadata, quota reservation, approval/review, export and delivery tracking. The current Image Studio is only the first shared generation primitive, not yet these three complete service businesses.


## Model cost correction and studio metadata — 2027-01-02

Current Cloudflare Workers AI pricing lists FLUX.2 Klein 4B at 104.20 Neurons per output megapixel and 21.48 Neurons per input megapixel; outputs below 1 MP are billed at the 1 MP minimum. GiGo's estimator uses that pricing basis, rounds up to whole Neurons and rejects dimensions outside the documented model range. Cloudflare's model guide requires each reference image to be smaller than 512×512 pixels (up to four references). A 1024×1024 output with one 511×511 reference estimates 110 Neurons. This is a conservative planning estimate, not a measured provider charge.

The image-generation API now accepts a constrained studio classification (general, property, ad, shorts thumbnail, course cover, course illustration) and persists it with each generated asset. Migration 0081 adds studio, asset role, parent asset lineage, rights status and optional actual Neuron usage. The Creative Studio form exposes the studio selector. The existing runtime model remains FLUX.1 schnell and continues to reserve 400 Neurons; Klein 4B is NOT enabled yet because the runtime input format, reference upload path, model availability and actual billing still need an isolated test.

Official references:
- Workers AI pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/
- FLUX.2 Klein 4B launch and reference-image support: https://developers.cloudflare.com/changelog/post/2026-01-15-flux-2-klein-4b-workers-ai/
- Kaggle notebook GPU guidance: https://www.kaggle.com/page/GPU-tips-and-tricks


Cloudflare's Workers AI binding requires a multipart payload even for text-only Klein 4B requests. In the Worker, build a FormData object with prompt, width and height, append each reference as a Blob under input_image_0 through input_image_3, wrap it in a Response to obtain the multipart body and content-type boundary, then pass { multipart: { body, contentType } } to env.AI.run. Each reference image must be smaller than 512×512 pixels. GiGo's estimator now enforces that constraint. See the official model page and January 15, 2026 launch notes for exact request structure.


## Live schema verification — 2027-01-02 follow-up

- Supabase read-only table inspection confirms production has `creator_course_distributions`, but it does NOT currently have `whop_experience_id`, `whop_course_id` or `course_published_at`. Migration 0082 is pending; native Whop course distribution must not be treated as production-ready.
- Production's public schema currently has no `creative_assets` table (only `creative_briefs` among creative/image-named tables). The image-generation API/storage workflow is therefore not operational in this production database. Migration 0054 (which creates the image-generation storage/usage foundation) and migration 0081 (which extends creative asset lineage/studio fields) must be validated and applied in the correct order before image generation can be enabled.
- Supabase reports no existing development branches for project `evluebrvgleewebddhjl`. Creating one may incur hourly compute/usage charges and was not attempted. No production schema mutation was performed.
- Immediate release gate: provision a genuinely isolated, no-cost PostgreSQL/Supabase test target (or obtain owner approval for any quoted branch cost), apply migrations 0054, 0081 and 0082 in dependency order, run schema/RLS/function tests, then re-check production separately. Do not enable Klein 4B or execute Whop writes before this is complete.


## Isolated creative/Whop migration validation — 2027-01-02

- PR #156 merged as `38f613ba4d7040b6ab47c1d3f25b19ce9374ac7d`. It adds a disposable PostgreSQL 16 CI integration test for migrations 0054, 0081 and 0082, including the minimal auth/storage contracts needed to exercise RLS and owner-scoped quota reservation.
- The first isolated run exposed a real PL/pgSQL ambiguity in migration 0054: the `ON CONFLICT (user_id, usage_date)` target collided with the `RETURNS TABLE usage_date` output variable. The migration now uses the named primary-key constraint `creative_generation_daily_usage_pkey`.
- Final exact-head PostgreSQL workflow run 53270930359 passed: workflow lease concurrency, task idempotency/owner isolation, outbound quota integration, and creative/Whop migration validation. The migration test confirmed the creative asset schema and owner RLS, the 400-Neuron reservation function, Whop provider ID constraints and published-course consistency.
- This is isolated migration validation only. It does not mean migrations 0054, 0081 or 0082 have been applied to the live Supabase project. Production still lacks `creative_assets` and the three Whop course ID/timestamp columns. Apply only in a deliberate production release after review and backup/rollback planning.


## Production Supabase migration release — 2027-01-02

Owner explicitly authorized applying the three previously pending migrations to the production Supabase project. All three were applied successfully through the Supabase migration operation, in dependency order:

1. `20270102082334_creative_image_generation` (source `0054_creative_image_generation.sql`): private `gigo-creative-private` Storage bucket (5 MiB JPEG cap), three owner-folder Storage policies, `creative_assets`, `creative_generation_daily_usage`, and the fixed 400-Neuron reservation function capped at 8,000 reserved Neurons/day.
2. `20270102082342_creative_studio_asset_lineage` (source `0081_creative_studio_asset_lineage.sql`): studio, asset role, parent lineage, rights status and actual Neuron metadata, with checks and indexes.
3. `20270102082347_whop_course_distribution_provider_ids` (source `0082_whop_course_distribution_provider_ids.sql`): Whop experience/course IDs and course publication timestamp, with provider-ID format and publication-consistency constraints.

Post-apply verification succeeded: all three migration entries appear in the remote migration ledger; all three tables/column groups exist; RLS is enabled on both creative tables; the private bucket exists; all three storage policies and the creative asset owner policy exist; the quota RPC exists and is executable by `authenticated` but not `anon` or `PUBLIC`; affected creative asset and course distribution tables contained zero rows at verification.

The quota RPC is intentionally SECURITY DEFINER so it can atomically reserve usage while the ledger denies direct authenticated writes. Its body requires `auth.uid()`, only permits the fixed 400-Neuron reservation, caps daily usage at 8,000 and has a fixed search_path; the Supabase security advisor flags authenticated SECURITY DEFINER RPCs generally, so this specific finding is documented as an intentional, constrained RPC rather than ignored. Other pre-existing security/performance advisor findings remain and are not represented as fixed.

No database backup was created through the available connector actions; no destructive table/data operation was included in these migrations, and affected application tables were empty at the time of the migration. The Worker was not deployed or switched to Klein 4B. Live Whop mutations, course publication, partner emails and payments were not performed. Next gates: finish the Whop approval recovery PR after reconciling its mergeability, implement and test the actual Klein 4B private reference-image/multipart path, then deploy and run an end-to-end owner-authenticated image generation smoke test before enabling customer-facing image generation.

- Additional post-migration smoke test: ran `gigo_reserve_creative_generation(400)` under the `authenticated` database role with a valid user JWT subject inside an explicit transaction, confirmed it returned a 400-Neuron reservation and 8,000 daily limit, then rolled the transaction back. This verifies authenticated RPC execution without consuming the owner's live daily quota.


## FLUX.2 Klein runtime follow-up — 2027-01-02

The cost estimator and unit tests have been corrected to the current per-megapixel pricing and minimum output charge. The actual FLUX.2 multipart runtime, reference-image ingestion/validation, dynamic database reservation and production switch are still not implemented. FLUX.1 schnell remains the only enabled model. Do not enable Klein until these pieces and an isolated model smoke test pass.
