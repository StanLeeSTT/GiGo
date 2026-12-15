import test from "node:test";
import assert from "node:assert/strict";
import { configureTelegramCommands, configureTelegramWebhook, createTelegramPairingCode, getTelegramBotUsername, getTelegramWebhookInfo, parseTelegramPrivateMessage, sendTelegramMessage, sha256Hex, verifyTelegramWebhookSecret } from "../src/integrations/telegram.ts";

test("Telegram webhook secret comparison requires a configured exact match", () => {
  assert.equal(verifyTelegramWebhookSecret("secret-token", "secret-token"), true);
  assert.equal(verifyTelegramWebhookSecret("secret-token", "secret-token2"), false);
  assert.equal(verifyTelegramWebhookSecret("secret-token", undefined), false);
  assert.equal(verifyTelegramWebhookSecret(null, "secret-token"), false);
});

test("Telegram update parser accepts only text from a private non-bot chat", () => {
  const parsed = parseTelegramPrivateMessage({
    update_id: 42,
    message: {
      text: "  /briefing  ",
      from: { id: 123456789, is_bot: false, username: "owner", first_name: "Owner" },
      chat: { id: 123456789, type: "private" }
    }
  });
  assert.deepEqual(parsed, {
    updateId: 42, telegramUserId: "123456789", chatId: "123456789",
    username: "owner", firstName: "Owner", text: "/briefing"
  });
  assert.equal(parseTelegramPrivateMessage({ update_id: 43, message: { text: "hi", from: { id: 2 }, chat: { id: -100, type: "group" } } }), null);
  assert.equal(parseTelegramPrivateMessage({ update_id: 44, message: { text: "hi", from: { id: 2, is_bot: true }, chat: { id: 2, type: "private" } } }), null);
  assert.equal(parseTelegramPrivateMessage({ update_id: 45, message: { voice: {}, from: { id: 2 }, chat: { id: 2, type: "private" } } }), null);
});

test("Telegram message sender uses HTTPS, plain text and bounds the payload", async () => {
  let seen;
  await sendTelegramMessage("bot-secret", "123456", "A".repeat(5000), async (url, init) => {
    seen = { url, init, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), { status: 200 });
  });
  assert.equal(seen.url, "https://api.telegram.org/botbot-secret/sendMessage");
  assert.equal(seen.init.method, "POST");
  assert.equal(seen.body.chat_id, "123456");
  assert.equal(seen.body.text.length, 4000);
  assert.equal(seen.body.disable_web_page_preview, true);
});

test("Telegram sender refuses invalid destination and unconfirmed deliveries", async () => {
  await assert.rejects(() => sendTelegramMessage("token", "not-a-chat", "Hello", async () => new Response("{}")));
  await assert.rejects(() => sendTelegramMessage("token", "123", "Hello", async () => new Response(JSON.stringify({ ok: false }), { status: 200 })));
});

test("Telegram pairing codes are random hex and stored as SHA-256 hashes", async () => {
  const first = createTelegramPairingCode(), second = createTelegramPairingCode();
  assert.match(first, /^[0-9a-f]{48}$/);
  assert.match(second, /^[0-9a-f]{48}$/);
  assert.notEqual(first, second);
  assert.match(await sha256Hex(first), /^[0-9a-f]{64}$/);
  assert.notEqual(await sha256Hex(first), first);
});

test("Telegram webhook setup uses the secret header contract and message-only updates", async () => {
  let seen;
  const url = await configureTelegramWebhook("bot-token", "https://gigo.example/api/v1/integrations/telegram/webhook", "a".repeat(48), async (target, init) => {
    seen = { target, init, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ ok: true, result: { url: seen.body.url } }), { status: 200 });
  });
  assert.equal(url, "https://gigo.example/api/v1/integrations/telegram/webhook");
  assert.equal(seen.body.secret_token, "a".repeat(48));
  assert.deepEqual(seen.body.allowed_updates, ["message"]);
  assert.equal(seen.body.drop_pending_updates, false);
  await assert.rejects(() => configureTelegramWebhook("token", "http://gigo.example/hook", "secret", async () => new Response("{}")));
});

test("Telegram bot identity is read without exposing the bot token", async () => {
  const username = await getTelegramBotUsername("private-token", async (url) => {
    assert.equal(url, "https://api.telegram.org/botprivate-token/getMe");
    return new Response(JSON.stringify({ ok: true, result: { username: "gigo_private_bot" } }), { status: 200 });
  });
  assert.equal(username, "gigo_private_bot");
});

test("Telegram webhook setup publishes the private assistant command menu", async () => {
  let body;
  await configureTelegramCommands("bot-token", async (url, init) => {
    assert.equal(url, "https://api.telegram.org/botbot-token/setMyCommands");
    body = JSON.parse(init.body);
    return new Response(JSON.stringify({ ok: true, result: true }), { status: 200 });
  });
  assert.deepEqual(body.commands.map(command => command.command), ["start","help","status","briefing","research","pause","resume"]);
});

test("Telegram getWebhookInfo returns safe registered webhook status", async () => {
  const info = await getTelegramWebhookInfo("private-token", async (url) => {
    assert.equal(url, "https://api.telegram.org/botprivate-token/getWebhookInfo");
    return new Response(JSON.stringify({ ok: true, result: {
      url: "https://gigo.example/api/v1/integrations/telegram/webhook",
      pending_update_count: 2,
      has_custom_certificate: false,
      max_connections: 10,
      ip_address: "203.0.113.1"
    } }), { status: 200 });
  });
  assert.deepEqual(info, {
    url: "https://gigo.example/api/v1/integrations/telegram/webhook",
    pending_update_count: 2,
    has_custom_certificate: false,
    max_connections: 10
  });
  await assert.rejects(() => getTelegramWebhookInfo("token", async () =>
    new Response(JSON.stringify({ ok: false }), { status: 200 })));
});
