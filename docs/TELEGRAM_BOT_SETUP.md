# GiGo Telegram bot — owner-only setup and operating guide

**Status:** feature-branch implementation only. Not deployed or connected to a real BotFather token. Migration 0051 is source-only and has not been applied.

## 1. Why Telegram first

Telegram's official Bot API is free for normal bot messaging and does not require WhatsApp Business sender registration or message-template billing. Telegram still enforces rate limits; paid broadcasts are not needed for a single owner. GiGo will never enable Telegram Stars or paid broadcasts for this personal workspace.

Official references:
- Bot API: https://core.telegram.org/bots/api
- Bot FAQ and rate limits: https://core.telegram.org/bots/faq
- Webhook security: https://core.telegram.org/bots/webhooks

## 2. Create the bot with BotFather

1. Open Telegram and find the verified **@BotFather** account: https://t.me/BotFather
2. Send `/newbot`.
3. Choose a display name, e.g. `GiGo Personal Assistant`.
4. Choose a username ending in `bot`, e.g. a unique `gigo_..._bot` name.
5. BotFather returns a bot token. Treat it like a password. Do not paste it into ChatGPT, GiGo's website, source files, GitHub issues or screenshots.
6. Optionally set a description and profile photo. Do not add the bot to groups; GiGo accepts private chats only.

## 3. Configure Cloudflare Worker secrets

After the feature is approved and deployed to the existing Worker, add these in Cloudflare Worker → Settings → Variables and Secrets:

- `TELEGRAM_BOT_TOKEN` — secret from BotFather.
- `TELEGRAM_WEBHOOK_SECRET` — a separate random value, 32–64 characters using letters, numbers, underscore or hyphen. Do not reuse the BotFather token.

The existing `SUPABASE_SECRET_KEY` (or legacy `SUPABASE_SERVICE_ROLE_KEY`) is required for private pairing records and the durable delivery queue. Never expose any of these secrets to browser JavaScript.

Optional:
- `TELEGRAM_BOT_USERNAME` — the bot username without @. GiGo can also retrieve it from Telegram's getMe method.

## 4. Database prerequisite and deployment sequence

The existing Supabase project was last confirmed through migration 0048. The required standalone sequence is:
1. `0049_operations_mutation_rpc_and_privileges.sql`
2. `0050_external_collection_provider_health.sql`
3. `0051_telegram_owner_connection.sql`

Check the live schema first and apply each migration only once, in order, with explicit owner approval. Do not run `GIGO_ONE_FILE_SETUP.sql` again: its preflight intentionally blocks re-running the historical bootstrap bundle.

The current feature branch is not deployed. The Settings controls and webhook routes will not exist in the live Worker until the build is approved and deployed. Do not test by sending the BotFather token to a feature preview or an unverified URL.

## 5. Connect the owner account

After the Worker code is deployed and the secrets/migrations are configured:

1. Sign in to GiGo with the owner account.
2. Open Settings → Private Telegram assistant.
3. Select **Configure Telegram webhook**. GiGo registers the HTTPS Worker endpoint with Telegram's `setWebhook` method, a secret-token header and message-only updates. It also registers the command menu.
4. Select **Create one-time pairing code**.
5. Open the bot's private chat and send `/start <pairing-code>`, or use the generated Telegram deep link.
6. The code expires after 10 minutes and can be used once. The database stores only its SHA-256 hash.
7. GiGo confirms pairing in Telegram. Settings then shows the connection and offers a disconnect control.

The database enforces one Telegram connection globally for this single-owner phase. The webhook verifies Telegram's secret header, accepts private text messages only, checks both Telegram user ID and chat ID against the paired record, and ignores groups, channels, bots and unpaired senders.

## 6. Commands in the first release

- `/start` — pair or reopen the private bot.
- `/help` — list commands.
- `/status` — counts recent GiGo jobs.
- `/briefing` — returns the latest saved daily briefing.
- `/research <question>` — queues an internal research scan.
- `/pause` — pauses Telegram notifications only; jobs continue.
- `/resume` — resumes Telegram notifications.

Normal text messages receive an AI response and are saved in the same owner-scoped `assistant_conversations` and `assistant_messages` tables as website conversations. The first Telegram release does not expose the full website tool suite. Use the website for workspace mutations until shared tool execution is implemented and audited.

Voice notes, file attachments, inline approval actions and voice replies are later phases.

## 7. Morning briefing delivery

A completed `daily_briefing` job creates one durable Telegram delivery receipt when the owner connection and notification setting are enabled. The one-minute Worker cron processes the delivery queue, logs success/failure, and retries failed delivery with a bounded backoff and five-attempt ceiling. The report remains saved in GiGo even if Telegram delivery fails.

The owner must still create and enable a daily `daily_briefing` schedule in Operations Centre. Suggested time is 07:00 `Africa/Lagos`, but it is not activated automatically. The scheduler requires the existing server-side Supabase secret and a deployed Worker.

Telegram Bot API does not provide exactly-once delivery semantics. A rare network failure after Telegram accepts a message but before GiGo records the receipt may cause a duplicate on retry; delivery records make this observable.

## 8. Current implementation limits

- Text conversation and research-scan command are implemented; full tool execution from Telegram is not yet available.
- No audio transcription or text-to-speech delivery is implemented.
- The bot sends no marketing/outreach messages to partners or leads.
- It does not negotiate, sign, publish, spend, or perform financial actions.
- The first release sends only owner-requested/owner-enabled notifications; it does not create a continuous chat loop or pretend to be always awake.
- No token, webhook, migration, deployment, or live Telegram message has been configured by this code change.
