# GiGo AI Provider Pool and Workspace Interface

**Status:** Provider-pool, tool-calling and voice foundations are implemented in source. Live Worker secrets and successful model requests must be verified from the Cloudflare Worker; GitHub source cannot inspect secret values.

## Multi-provider, multi-key configuration

The Worker reads the secret `AI_PROVIDER_POOL` as a JSON array. Each entry represents one authorised provider credential and model configuration:

```json
[
  {
    "provider": "groq",
    "keyId": "groq-project-a",
    "baseUrl": "https://api.groq.com/openai/v1",
    "model": "PROVIDER_MODEL_ID",
    "apiKey": "SECRET_VALUE",
    "freeOnly": true,
    "enabled": true,
    "priority": 1
  },
  {
    "provider": "groq",
    "keyId": "groq-project-b",
    "baseUrl": "https://api.groq.com/openai/v1",
    "model": "PROVIDER_MODEL_ID",
    "apiKey": "ANOTHER_SECRET_VALUE",
    "freeOnly": true,
    "enabled": true,
    "priority": 2
  },
  {
    "provider": "gemini",
    "keyId": "gemini-project-a",
    "baseUrl": "https://generativelanguage.googleapis.com/v1beta/openai/",
    "model": "PROVIDER_MODEL_ID",
    "apiKey": "SECRET_VALUE",
    "freeOnly": true,
    "enabled": true,
    "priority": 3
  }
]
```

- Only entries with `freeOnly: true` and `enabled: true` are eligible.
- Keep the complete JSON string in the Cloudflare Worker secret named `AI_PROVIDER_POOL`; never commit it to Git.
- Multiple credentials from the same provider are supported. They must be legitimately authorised, separately provisioned where required, and used in accordance with the provider's terms.
- A provider HTTP 429 response is not bypassed by cycling keys. GiGo cools down that provider for the current Worker isolate and moves to a different provider. This is not a mechanism to evade account or project quotas.
- Invalid credentials (401/403), transient network failures and provider 5xx responses may fall through to another configured credential/provider.
- The protected endpoint `GET /api/v1/assistant/providers` returns provider names, key counts, safe key IDs and model names only. It never returns API keys.
- Migration `0004_ai_usage_ledger.sql` adds a row-level-secured token-usage ledger by provider/model/key ID. It records token counts returned by compatible providers; it does not reveal or estimate provider-side remaining quota.
- Legacy `AI_API_BASE_URL`, `AI_API_KEY`, `AI_MODEL` configuration remains supported as a temporary single-provider fallback.

The router assumes an OpenAI-compatible chat-completions endpoint and function-calling support. Not every model/provider supports tool calls equally. Confirm each model's API compatibility and free pricing before adding it. Never rely on a model name alone to establish that a request is free.

### Owner-reported provider key inventory (live activation must be rechecked)

The current provider set for GiGo is:
- Google Gemini (3 keys obtained)
- Groq (3 keys obtained)
- OpenRouter (3 keys obtained)
- Zhipu GLM (3 keys obtained)
- Cloudflare Workers AI (credential/account setup created; not yet added to the Worker pool)
- NVIDIA NIM (Nemotron 3 Ultra API key obtained; not yet added to the Worker pool)

**Important:** This list records the provider keys/setup the owner previously reported obtaining. It does not prove that current Worker secrets are configured, valid, enabled or currently within free quota. Verify provider status through the authenticated GiGo Settings page and Cloudflare Worker settings. Never paste secret values into chat or commit them.

NVIDIA Nemotron 3 Ultra entry reference (placeholder values only; never commit real credentials):
```json
{
  "provider": "nvidia-nim",
  "keyId": "nvidia-nemotron-ultra-main",
  "baseUrl": "https://integrate.api.nvidia.com/v1",
  "model": "nvidia/nemotron-3-ultra-550b-a55b",
  "apiKey": "REPLACE_WITH_SECRET_IN_CLOUDFLARE",
  "freeOnly": true,
  "enabled": true,
  "priority": 20
}
```
NVIDIA currently describes this hosted model endpoint as a free prototype endpoint. This is not a promise of unlimited or production-grade free capacity. Confirm account limits and terms before use. Do not duplicate the same NVIDIA key to simulate additional quota.

Cloudflare Workers AI Qwen replacement reference:
- Provider: `cloudflare-workers-ai`
- Model: `@cf/zai-org/glm-4.7-flash`
- Base URL: `https://api.cloudflare.com/client/v4/accounts/{CLOUDFLARE_ACCOUNT_ID}/ai/v1`
- Use a Cloudflare API token as the Bearer credential.
- Keep the Worker on its Free plan; do not enable paid billing without explicit approval.

See `docs/FREE_AI_PROVIDER_MODEL_PLAN.md` for the full provider/model matrix, free-tier cautions and validation checklist.

## Workspace interface

Separate authenticated pages are available for:
- Overview
- AI Assistant
- Projects
- Tasks
- Research & Opportunities
- Product Studio
- Partner Finder
- Leads & CRM
- Offer Builder
- Marketing Studio
- Outreach Studio
- Launch Planner
- Commerce & Fulfilment
- Creative Studio
- Customer Success
- Analytics
- Learning & Accountability
- Settings & AI Providers

Projects and Tasks have owner-scoped forms and APIs. The Assistant uses a model tool-calling loop, a capability registry and durable autonomy gates/audit; the UI shows tool activity. Research, Products, Partners, Leads, Offers, Marketing, Outreach, Creative, Customers, Learning, Analytics and Operations have module-specific record workflows. Some are deliberately draft-only: Outreach does not send, Creative stores briefs rather than generating media, Customer Support saves drafts rather than contacting customers, and Commerce/Launch external actions remain unavailable. The Collection panel in Research supports the bounded public-page metadata actor only. Do not describe a draft-only workflow as an active external integration.

## Voice interface

The assistant page includes a browser-based voice conversation prototype:
- speech recognition via `SpeechRecognition` / `webkitSpeechRecognition` when the browser exposes it;
- recognised text is sent through the same authenticated assistant chat endpoint;
- assistant replies are spoken using browser `speechSynthesis`;
- microphone access and browser/device voice availability are required.

This is a prototype, not yet a guaranteed high-accuracy transcription service. Browser speech recognition support, language coverage, accent handling, privacy behaviour and quality vary. A dedicated server-side speech-to-text adapter and voice-quality evaluation are still required before calling the voice system production-grade.

## Verification still required

1. GitHub TypeScript CI must pass on the latest commit.
2. Reconcile the live Supabase migration history first. Apply only the reviewed missing migrations in numeric order; do not assume migrations from source are already live.
3. After the owner approves deployment, Cloudflare must deploy the reviewed `main` branch; deployment is a separate authorization gate.
3. Confirm each page route loads on mobile and desktop.
4. Confirm manual project/task create/list/status update.
5. Verify the current Worker provider pool using the authenticated provider-status endpoint, then test plain chat.
6. Test function calling separately for each model before enabling it in the pool.
7. Test provider failure handling, quota behaviour and key isolation.
8. Test microphone permissions, recognition quality, TTS and interruption handling on the target Android browser.
