import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
const settings = readFileSync(new URL("../public/settings.html", import.meta.url), "utf8");
const settingsJs = readFileSync(new URL("../public/settings.js", import.meta.url), "utf8");
const sharedJs = readFileSync(new URL("../public/shared.js", import.meta.url), "utf8");
const telegram = readFileSync(new URL("../src/integrations/telegram.ts", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/0051_telegram_owner_connection.sql", import.meta.url), "utf8");

test("Telegram pairing and webhook routes are authenticated and secret-protected", () => {
  assert.ok(worker.includes("/api/v1/integrations/telegram/webhook/setup"));
  assert.ok(worker.includes("/api/v1/integrations/telegram/webhook"));
  assert.ok(worker.includes("x-telegram-bot-api-secret-token"));
  assert.ok(worker.includes("verifyTelegramWebhookSecret"));
  assert.ok(worker.includes("expires_at: expiresAt"));
  assert.ok(worker.includes("10 * 60 * 1000"));
  assert.ok(telegram.includes('chat?.type !== "private"'));
  assert.ok(worker.includes("telegram_user_id=eq."));
  assert.ok(worker.includes("chat_id=eq."));
});

test("Telegram setup verifies the registered webhook against the expected production URL", () => {
  assert.ok(worker.includes("getTelegramWebhookInfo(env.TELEGRAM_BOT_TOKEN)"));
  assert.ok(worker.includes("webhookInfo.url !== webhookUrl"));
  assert.ok(worker.includes("webhook_verified: true"));
  assert.ok(worker.includes("pending_update_count: webhookInfo.pending_update_count"));
});

test("Telegram bot commands remain bounded and owner-scoped", () => {
  for (const command of ["/help", "/status", "/briefing", "/research", "/pause", "/resume"]) {
    assert.ok(worker.includes(command), "missing Telegram command " + command);
  }
  assert.ok(worker.includes('user_id: ownerId, job_type: "research_scan"'));
  assert.ok(worker.includes("assistant_conversation_id"));
  assert.ok(worker.includes("restricted set of owner-scoped READ-ONLY workspace tools"));
  assert.ok(worker.includes("These tools cannot create, update, cancel or delete records."));
  assert.ok(worker.includes("runTelegramAssistantTurn"));
  assert.ok(worker.includes("ownerRows(env, table, select, userId, limit)"));
  assert.ok(worker.includes('channel: "telegram"'));
  assert.ok(worker.includes("telegram_update_receipts"));
  assert.ok(worker.includes("notifications_enabled: enabled"));
});

test("daily briefing Telegram delivery is queued durably and retried by the scheduled Worker", () => {
  assert.ok(worker.includes("async function deliverDueTelegramNotifications"));
  assert.ok(worker.includes("telegram_delivery_receipts"));
  assert.ok(worker.includes("next_attempt_at"));
  assert.ok(worker.includes("await deliverDueTelegramNotifications(env)"));
  assert.ok(worker.includes('status: "sent"'));
  assert.ok(worker.includes('status: "skipped"'));
});

test("Telegram credentials and owner connection records stay server-side", () => {
  assert.ok(worker.includes("TELEGRAM_BOT_TOKEN?: string"));
  assert.ok(worker.includes("TELEGRAM_WEBHOOK_SECRET?: string"));
  assert.match(migration, /enable row level security/);
  assert.match(migration, /revoke all on public\.telegram_connections from public, anon, authenticated/);
  assert.match(migration, /revoke all on public\.telegram_pairing_tokens from public, anon, authenticated/);
  assert.match(migration, /telegram_connections_single_owner_idx/);
  assert.match(migration, /telegram_delivery_receipts/);
  assert.ok(settings.includes("Never paste the bot token into this page, GitHub or chat"));
  assert.ok(settingsJs.includes("/api/v1/integrations/telegram/webhook/setup"));
  assert.ok(settingsJs.includes("/api/v1/integrations/telegram"));
});

test("Telegram Settings consumes the already-unwrapped API response for setup and pairing", () => {
  const shared = readFileSync(new URL("../public/shared.js", import.meta.url), "utf8");
  // GIGO_API.request returns the envelope's data property, not the full envelope.
  assert.match(shared, /return p\.data;/);
  assert.match(settingsJs, /data\.bot_username\s*\|\|\s*"your bot"/);
  assert.match(settingsJs, /const item\s*=\s*data;/);
  assert.doesNotMatch(settingsJs, /data\.data\.bot_username/);
  assert.doesNotMatch(settingsJs, /const item\s*=\s*data\.data\s*;/);
  // Pairing must continue to build the deep link from the same unwrapped object.
  assert.match(settingsJs, /item\.pairing_code/);
  assert.match(settingsJs, /item\.bot_username/);
});

test("Telegram Settings status consumes the unwrapped connection and delivery response", () => {
  assert.match(sharedJs, /return p\.data;/);
  assert.match(settingsJs, /const connection=data\.connection;/);
  assert.ok(settingsJs.includes("Array.isArray(data.recent_deliveries)?data.recent_deliveries:[]"));
  assert.doesNotMatch(settingsJs, /data\.data\?\.connection/);
  assert.doesNotMatch(settingsJs, /data\.data\?\.recent_deliveries/);
});
