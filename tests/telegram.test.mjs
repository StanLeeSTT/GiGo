import test from "node:test";
import assert from "node:assert/strict";
import { configureTelegramCommands, configureTelegramWebhook, createTelegramPairingCode, getTelegramBotUsername, getTelegramWebhookInfo, formatTelegramText, parseTelegramPrivateMessage, sendTelegramMessage, sha256Hex, verifyTelegramWebhookSecret } from "../src/integrations/telegram.ts";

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

test("Telegram formatter removes Markdown and converts tables into readable records", () => {
  const nl = String.fromCharCode(10);
  const input = ["**Title**", "", "## Heading", "| Name | Priority* |", "|---|---|", "| Task | **High** |", "- Next step", "> Note", "---"].join(nl);
  const result = formatTelegramText(input);
  assert.equal(result, ["Title", "", "Heading", "• Name: Task", "  Priority: High", "• Next step", "Note"].join(nl));
  assert.equal(result.includes("**"), false);
  assert.equal(result.includes("|---"), false);
  assert.equal(result.includes("# Heading"), false);
});

test("Telegram sender pre-splits long replies, labels every part, and preserves all text", async () => {
  const nl = String.fromCharCode(10);
  const sent = [];
  const source = "Opening paragraph." + nl + nl + ("long response 😀 ".repeat(500));
  const formattedSource = formatTelegramText(source);
  await sendTelegramMessage("bot-secret", "123456", source, async (url, init) => {
    sent.push({ url, init, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ ok: true, result: { message_id: sent.length } }), { status: 200 });
  });
  assert.equal(sent.length, 3);
  assert.ok(sent.every(item => item.body.text.length <= 3900));
  assert.ok(sent.every((item, index) => item.body.text.startsWith("Part " + (index + 1) + " of " + sent.length + nl)));
  const restored = sent.map(item => item.body.text.slice(item.body.text.indexOf(nl) + nl.length)).join("");
  assert.equal(restored, formattedSource);
  assert.ok(sent.every(item => item.body.disable_web_page_preview === true));
  assert.equal(sent[0].url, "https://api.telegram.org/botbot-secret/sendMessage");
  assert.equal(sent[0].body.chat_id, "123456");
});

test("Telegram sender leaves short messages as one unlabelled message", async () => {
  const sent = [];
  await sendTelegramMessage("bot-secret", "123456", "Short reply", async (_url, init) => {
    sent.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), { status: 200 });
  });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].text, "Short reply");
});

test("Telegram sender reports the failed part and stops rather than truncating", async () => {
  let calls = 0;
  await assert.rejects(() => sendTelegramMessage("token", "123", "A".repeat(5000), async () => {
    calls++;
    return new Response(JSON.stringify({ ok: calls === 1 }), { status: 200 });
  }), /part 2 of 2/);
  assert.equal(calls, 2);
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
