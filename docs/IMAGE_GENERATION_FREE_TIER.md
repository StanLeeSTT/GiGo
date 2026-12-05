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
