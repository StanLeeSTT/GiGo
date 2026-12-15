# GiGo Telegram bot — owner-only setup and operating guide

**Status (15 December 2026):** Telegram implementation and Settings fixes are merged to `main`. The owner has confirmed the existing bot token and a separate webhook secret were saved in Cloudflare. The four Telegram database tables exist in production; RLS is enabled, service_role has required access, and anon/authenticated have no direct SELECT access. Production Worker deployment and Telegram's live webhook state still require independent verification. No owner pairing or real message round-trip has yet been confirmed.

## 1. Existing bot and credentials

Reuse the existing BotFather bot. Do not create a replacement or rotate credentials unless the owner explicitly requests it.

Production Worker secrets:
- `TELEGRAM_BOT_TOKEN` — existing BotFather token.
- `TELEGRAM_WEBHOOK_SECRET` — separate random webhook secret.
- `SUPABASE_SECRET_KEY` (or legacy `SUPABASE_SERVICE_ROLE_KEY`) — required for private pairing records and durable delivery.

Never print, log, expose, or request these values in chat or source code.

## 2. Activation sequence

1. Confirm Cloudflare Production is running the latest merged `main` commit.
2. In GiGo Settings → Private Telegram assistant, select **Configure Telegram webhook**.
3. GiGo verifies bot identity with `getMe`, publishes the command menu, registers the webhook with `setWebhook`, and independently verifies it with Telegram `getWebhookInfo`.
4. Settings reports `webhook_verified`, registered URL, pending update count and bot username. A successful button response is not a substitute for testing a real message.
5. Select **Create one-time pairing code**. Open the existing bot's private chat and send `/start <pairing-code>` or use the generated deep link. The code expires after 10 minutes and can be used once; only its SHA-256 hash is stored.
6. Confirm Settings shows the linked account, then send a normal private text message and verify a GiGo reply.

Expected webhook:
`https://gigo-api.thegreatmind601.workers.dev/api/v1/integrations/telegram/webhook`

## 3. Security and database

The webhook validates Telegram's secret-token header and accepts private text messages only. It checks both Telegram user ID and chat ID against the single owner connection. Groups, channels, bots and unpaired senders are rejected. Update IDs are recorded for idempotency. Pairing tokens and connection/delivery records are server-side only.

Production verification on 15 December 2026:
- `telegram_connections`, `telegram_pairing_tokens`, `telegram_update_receipts`, `telegram_delivery_receipts` all exist.
- RLS enabled on all four.
- service_role SELECT/INSERT/UPDATE verified.
- anon and authenticated SELECT denied.
- Supabase migration ledger does not list a separate 0051 entry even though the tables exist. Do not reapply migration 0051 blindly; reconcile schema and migration history first.

## 4. Commands available in the first release

- `/start` — pair or reopen the private bot.
- `/help` — list commands.
- `/status` — counts recent GiGo jobs.
- `/briefing` — latest saved daily briefing.
- `/research <question>` — queue an internal research scan.
- `/pause` / `/resume` — pause/resume Telegram notifications.
- Normal private text — AI conversation stored in shared owner-scoped conversation history.

The full website tool suite is not yet exposed to Telegram. Voice notes, file attachments, inline approval actions and spoken replies remain future work. Do not claim Telegram can mutate projects, CRM, offers, publish or perform external outreach until shared tool execution is implemented, permissioned and tested.

## 5. Notifications and autonomy

A completed `daily_briefing` job can create a durable Telegram delivery receipt when the owner is paired and notifications are enabled. The one-minute Worker cron processes the queue with bounded retries. The owner must have an enabled daily `daily_briefing` schedule. Scheduler heartbeat alone does not prove a briefing was generated or delivered.

GiGo may autonomously perform permitted internal planning, research and workspace operations. External messages, publishing, financial actions, agreements and irreversible changes retain owner approval.

## 6. Required live acceptance tests

- Production Worker deployment matches merged `main`.
- Settings webhook setup reports verified URL and bot username.
- `getWebhookInfo` confirms expected URL.
- Owner pairing succeeds.
- A real private text message receives a GiGo reply.
- An unpaired account receives no assistant access.
- Duplicate update IDs are not processed twice.
- `/status`, `/briefing`, `/research`, `/pause` and `/resume` behave correctly.
- Daily briefing is generated, queued, sent and recorded in delivery receipts.

Do not mark production Telegram activation complete until these tests pass.
