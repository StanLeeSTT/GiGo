# GiGo daily briefing, Telegram and optional voice channels

**Status:** architecture decision and implementation plan only. No phone number, WhatsApp account, telephony credential, message template, push subscription or external notification provider is configured by this document.

## Existing foundation

- Cloudflare Worker cron runs every minute (wrangler.toml).
- The scheduler calls the durable schedule dispatcher and claims due jobs only when server-side Supabase credentials are configured.
- daily_briefing is already a supported internal job. It reads owner tasks, approval requests, recent jobs and Operations Centre events, then asks the configured AI provider to prepare a concise report.
- The Operations Centre already has a daily routine form that accepts a 24-hour time and sets the timezone to Africa/Lagos; it can create a daily_briefing schedule without a new scheduling UI. The owner still needs to create/enable the routine and confirm the preferred time.
- Completed jobs currently create an in-app notification_events record only. There is no active WhatsApp sender, push sender or telephone-call provider.
- The browser voice controls use device/browser speech recognition and synthesis while the Assistant page is open. Recognition transcripts remain in the compose box for owner review before sending; the owner can cancel capture, stop spoken replies, and disable speech output. These controls are not background calling or a server-side voice service.

## Recommended morning workflow

- Owner timezone default: Africa/Lagos; owner can change it in Settings.
- Suggested default time: 07:00 local time, configurable before activation.
- The daily schedule creates one idempotent daily_briefing job per owner and local calendar date.
- The briefing should cover: today's priorities and due tasks, overdue/blocked work, approvals awaiting the owner, failed/retrying jobs, new research/lead/partner findings, and the three most useful next actions.
- The report is saved in GiGo first. Delivery channels are independent; a failure to send a notification must not lose the report or rerun the briefing.
- Quiet hours, owner pause, delivery deduplication, retry limits and an owner-visible delivery log are required.

## Delivery channels

## 1. Telegram — first external channel

Telegram is the chosen first messaging channel for the single-owner phase. The official Bot API is free for normal one-to-one bot messaging, subject to platform rate limits. GiGo does not need paid broadcasts, Telegram Stars, payments or a multi-user bot.

The implementation uses:
- BotFather-created bot token stored only as the Worker secret `TELEGRAM_BOT_TOKEN`;
- separate `TELEGRAM_WEBHOOK_SECRET` verified from Telegram's `X-Telegram-Bot-Api-Secret-Token` header;
- one-time 10-minute pairing code, stored only as SHA-256 hash;
- a single global Telegram connection bound to the owner user ID, Telegram user ID and private chat ID;
- webhook update receipts to prevent duplicate processing;
- shared owner-scoped conversation/message storage;
- durable delivery receipts for daily briefing messages with bounded retries;
- /help, /status, /briefing, /research, /pause and /resume commands.

The first release supports private text conversation and research-scan queueing. It does not yet expose the website's full tool suite, Telegram voice transcription, Telegram audio replies or file handling. Browser speech controls are separate and run only while the Assistant page is open. See `docs/TELEGRAM_BOT_SETUP.md` for the step-by-step setup.

Official references:
- https://core.telegram.org/bots/api
- https://core.telegram.org/bots/faq
- https://core.telegram.org/bots/webhooks


### 1. Web push — first, free-first option

Implement a PWA service worker and standards-based Web Push subscriptions. Store the owner's subscription server-side, scoped to the authenticated owner. Keep VAPID private keys in Worker secrets. The push should contain a short summary and a deep link to the saved briefing; the user taps to open GiGo and hear the full report. Do not attempt to autoplay audio while the phone is locked or bypass Android notification permissions.

This is the first channel to implement because it avoids per-minute telephony costs. Delivery still depends on the browser/PWA being installed or permitted to receive notifications and on the device's network/OS settings.

### 2. WhatsApp text briefing — possible, not automatically free

Use Meta's official WhatsApp Business Platform Cloud API, not WhatsApp Web automation or an unofficial personal-account client. It requires a registered business sender number, server-side access token, recipient opt-in, signed webhooks/status handling and an approved message template for proactive messages outside an open customer-service window.

Meta's current rules charge delivered business-initiated template messages by category and recipient market. Non-template messages (including audio messages) can only be sent inside an open 24-hour customer-service window. Meta currently provides 1,000 free service messages per business phone number per month; that free tier is for service messages, not a blanket allowance for proactive utility/marketing templates. Therefore a recurring proactive morning message may incur a per-message charge. A text template with a link to the saved GiGo briefing is the conservative first implementation; audio delivery needs a separate review of message/template support and pricing.

Official documentation:
- https://developers.facebook.com/documentation/business-messaging/whatsapp/overview
- https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/
- https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages/

### 3. Real telephone call — separate provider and likely paid

A normal phone call to a Nigerian mobile number is not a free background-browser feature. Twilio's published Nigeria pricing currently lists mobile outbound calls at approximately USD 0.2349 per minute. Basic text-to-speech is listed as free on that page, but the call itself is billable. Trial access is not a reliable production free tier. Africa's Talking confirms its Voice product is available in Nigeria, but its current number-acquisition process requires a voice-service request, KYC/contract and payment; the exact 2026 Nigeria rate card is a separate PDF and must be confirmed before choosing it. Plivo's Nigeria rate page shows USD 0.1630/min for mobile, but its Professional pay-as-you-go plan only allows US/India calling; other destinations require Enterprise, so the lower Nigeria rate is not an accessible low-budget option.

Official pricing and provider eligibility:
- Twilio Nigeria: https://www.twilio.com/en-us/voice/pricing/ng
- Africa's Talking Nigeria Voice availability: https://help.africastalking.com/en/articles/11532624-countries-offering-voice-product
- Africa's Talking Nigeria number acquisition: https://help.africastalking.com/en/articles/13762314-voice-number-request-acquisition
- Plivo Professional plan country restrictions: https://www.plivo.com/docs/voice/concepts/geo-permissions

The first phone-call version should be a one-way spoken morning briefing (text-to-speech), not an interactive AI phone conversation. Real-time voice-to-voice conversation is a later, more expensive phase. Do not activate a phone-call provider until the owner approves a monthly budget cap, call duration cap, quiet hours, retry policy and the provider's current Nigeria routing/number requirements. Store provider credentials as Worker secrets only. The owner phone number should be entered in authenticated Settings and must never appear in source code, client logs or GitHub.

### WhatsApp voice-call restriction for Nigerian business numbers

Meta's current Calling API documentation says business-initiated WhatsApp calls are unavailable when the business sender number is from Nigeria. User-initiated WhatsApp calls are available where Cloud API is supported, but that would require the owner to call GiGo first; it does not satisfy the requested GiGo-initiated morning call. Business-initiated calling also requires a Cloud API business number, call permission and a valid payment method. Do not attempt to bypass the country restriction by using unofficial WhatsApp clients.

Official documentation:
- https://developers.facebook.com/documentation/business-messaging/whatsapp/calling/
- https://developers.facebook.com/documentation/business-messaging/whatsapp/calling/user-call-permissions/
- https://developers.facebook.com/documentation/business-messaging/whatsapp/calling/pricing/

## Security and reliability requirements

- One private owner profile only; strict owner scoping and RLS for destination settings and subscriptions.
- Store phone numbers only in owner-private settings; never in client-side JavaScript constants, analytics events, logs or Git.
- Store API tokens and VAPID private keys only as server-side secrets.
- Require explicit opt-in for each channel, with a visible disable switch and audit event.
- Respect WhatsApp opt-in, template approval, customer-service-window and market pricing rules.
- Never send outreach or business marketing as part of a personal daily briefing.
- Idempotency key per owner/date/channel prevents duplicate briefings and duplicate calls/messages.
- Enforce a daily call cap, maximum duration and monthly budget cap before requesting the provider.
- If a provider fails, retain the briefing and show the delivery failure in Operations Centre; do not silently claim it was delivered.

## Implementation order

1. Finish the assistant tool registry/runtime audit and fix misleading capability descriptions.
2. Verify and improve the existing durable daily briefing schedule and its idempotency.
3. Complete the owner-only Telegram bot, including shared tool execution, notification preferences and delivery monitoring.
4. Add Web Push delivery and test on Android as a fallback channel.
5. Add Telegram voice-note transcription and spoken briefing playback after text reliability is proven.
6. Add an optional normal telephone call adapter only after the owner chooses a provider and approves the spending limit. WhatsApp remains deferred unless the owner explicitly reconsiders its cost.

No live sending, phone call, secret configuration, push subscription, migration or provider activation is performed by this document.
