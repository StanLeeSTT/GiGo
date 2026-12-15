export interface TelegramPrivateMessage {
  updateId: number;
  telegramUserId: string;
  chatId: string;
  username: string | null;
  firstName: string | null;
  text: string;
}

type TelegramUpdate = {
  update_id?: unknown;
  message?: {
    text?: unknown;
    from?: { id?: unknown; is_bot?: unknown; username?: unknown; first_name?: unknown };
    chat?: { id?: unknown; type?: unknown };
  };
};

export function verifyTelegramWebhookSecret(received: string | null, expected: string | undefined): boolean {
  if (!received || !expected || received.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index++) {
    difference |= received.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return difference === 0;
}

export function parseTelegramPrivateMessage(value: unknown): TelegramPrivateMessage | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const update = value as TelegramUpdate;
  const message = update.message;
  const from = message?.from;
  const chat = message?.chat;
  const updateId = update.update_id;
  const text = message?.text;
  if (!message || !from || !chat || !Number.isSafeInteger(updateId) || Number(updateId) < 0
    || !Number.isSafeInteger(from?.id) || Number(from?.id) <= 0 || from?.is_bot === true
    || !Number.isSafeInteger(chat?.id) || chat?.type !== "private"
    || typeof text !== "string" || !text.trim() || text.length > 12000) return null;
  return {
    updateId: Number(updateId),
    telegramUserId: String(from.id),
    chatId: String(chat.id),
    username: typeof from.username === "string" ? from.username.slice(0, 64) : null,
    firstName: typeof from.first_name === "string" ? from.first_name.slice(0, 100) : null,
    text: text.trim()
  };
}

function cleanTelegramInline(value: string): string {
  return value
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1 ($2)")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*(.+?)\*\*/g, "$1").replace(/__(.+?)__/g, "$1")
    .replace(/\*(.+?)\*/g, "$1").replace(/_(.+?)_/g, "$1").replace(/~~(.+?)~~/g, "$1")
    .replace(/^\*+|\*+$/g, "").replace(/^_+|_+$/g, "");
}

export function formatTelegramText(input: string): string {
  const lines = String(input ?? "").replace(/\r\n?/g, "\n").split("\n");
  const output: string[] = [];
  const cells = (line: string) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(cell => cleanTelegramInline(cell.trim()));
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(?:`{3,}|~~~+)/.test(line) || /^\s*(?:---+|___+|\*\*\*+)\s*$/.test(line)) continue;
    if (line.trim().startsWith("|") && i + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) {
      const headers = cells(line); i++;
      while (i + 1 < lines.length && lines[i + 1].trim().startsWith("|")) {
        const values = cells(lines[++i]);
        const fields = headers.map((header, n) => values[n] ? header + ": " + values[n] : "").filter(Boolean);
        if (fields.length) output.push("• " + fields.join("\n  "));
      }
      continue;
    }
    const clean = cleanTelegramInline(line.replace(/^\s{0,3}#{1,6}\s+/, "").replace(/^\s*>\s?/, "")
      .replace(/^\s*[-+*]\s+/, "• "));
    if (!/^\s*\|?\s*:?-{3,}/.test(clean)) output.push(clean);
  }
  return output.join("\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

const TELEGRAM_SAFE_MESSAGE_LIMIT = 3900;
const TELEGRAM_PART_LABEL_RESERVE = 40;

function splitTelegramText(text: string, limit = TELEGRAM_SAFE_MESSAGE_LIMIT): string[] {
  if (text.length <= limit) return [text];
  const bodyLimit = limit - TELEGRAM_PART_LABEL_RESERVE;
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > bodyLimit) {
    const minimumCut = Math.floor(bodyLimit * 0.55);
    let cut = remaining.lastIndexOf("\n\n", bodyLimit);
    if (cut >= minimumCut) cut += 2;
    else {
      cut = remaining.lastIndexOf("\n", bodyLimit);
      if (cut >= minimumCut) cut += 1;
      else {
        cut = bodyLimit;
        for (let i = bodyLimit - 1; i >= minimumCut; i--) {
          if (/\s/.test(remaining[i] ?? "")) { cut = i + 1; break; }
        }
      }
    }
    // Never split a UTF-16 surrogate pair (emoji and other supplementary characters).
    const previous = remaining.charCodeAt(cut - 1);
    const next = remaining.charCodeAt(cut);
    if (previous >= 0xd800 && previous <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) cut--;
    if (cut <= 0) throw new Error("Telegram could not find a safe message boundary.");
    chunks.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut);
  }
  chunks.push(remaining);
  const total = chunks.length;
  return chunks.map((chunk, index) => "Part " + (index + 1) + " of " + total + "\n" + chunk);
}

export async function sendTelegramMessage(botToken: string, chatId: string, text: string, fetcher: typeof fetch = fetch): Promise<void> {
  if (!botToken.trim() || !/^-?\d{1,24}$/.test(chatId) || !text.trim()) throw new Error("Telegram message configuration is invalid.");
  const formatted = formatTelegramText(text);
  if (!formatted) throw new Error("Telegram message is empty after formatting.");
  const chunks = splitTelegramText(formatted);
  for (let index = 0; index < chunks.length; index++) {
    const response = await fetcher("https://api.telegram.org/bot" + botToken.trim() + "/sendMessage", {
      method: "POST", headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: chunks[index], disable_web_page_preview: true }),
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error("Telegram delivery failed on part " + (index + 1) + " of " + chunks.length + " with HTTP " + response.status + ".");
    let payload: unknown;
    try { payload = await response.json(); } catch { throw new Error("Telegram returned an unreadable response for part " + (index + 1) + "."); }
    if (!payload || typeof payload !== "object" || (payload as { ok?: unknown }).ok !== true)
      throw new Error("Telegram did not confirm delivery of part " + (index + 1) + " of " + chunks.length + ".");
  }
}

export function createTelegramPairingCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function configureTelegramWebhook(
  botToken: string,
  webhookUrl: string,
  secretToken: string,
  fetcher: typeof fetch = fetch
): Promise<string | null> {
  const parsed = new URL(webhookUrl);
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || !botToken.trim()
    || !/^[A-Za-z0-9_-]{1,256}$/.test(secretToken)) {
    throw new Error("Telegram webhook configuration is invalid.");
  }
  const response = await fetcher("https://api.telegram.org/bot" + botToken.trim() + "/setWebhook", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ url: parsed.href, secret_token: secretToken, allowed_updates: ["message"], drop_pending_updates: false, max_connections: 10 }),
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error("Telegram webhook setup failed with HTTP " + response.status + ".");
  let payload: unknown;
  try { payload = await response.json(); } catch { throw new Error("Telegram returned an unreadable webhook response."); }
  if (!payload || typeof payload !== "object" || (payload as { ok?: unknown }).ok !== true) {
    throw new Error("Telegram did not confirm webhook setup.");
  }
  const result = (payload as { result?: { url?: unknown } }).result;
  return typeof result?.url === "string" ? result.url : parsed.href;
}

export interface TelegramWebhookInfo {
  url: string;
  pending_update_count: number;
  has_custom_certificate: boolean;
  max_connections: number | null;
}

export async function getTelegramWebhookInfo(botToken: string, fetcher: typeof fetch = fetch): Promise<TelegramWebhookInfo> {
  if (!botToken.trim()) throw new Error("Telegram bot token is not configured.");
  const response = await fetcher("https://api.telegram.org/bot" + botToken.trim() + "/getWebhookInfo", {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error("Telegram webhook verification failed with HTTP " + response.status + ".");
  let payload: unknown;
  try { payload = await response.json(); } catch { throw new Error("Telegram returned an unreadable webhook status."); }
  if (!payload || typeof payload !== "object" || (payload as { ok?: unknown }).ok !== true) {
    throw new Error("Telegram did not confirm webhook status.");
  }
  const result = (payload as { result?: Record<string, unknown> }).result;
  if (!result || typeof result.url !== "string" || !Number.isSafeInteger(result.pending_update_count)
    || typeof result.has_custom_certificate !== "boolean") throw new Error("Telegram returned an incomplete webhook status.");
  return {
    url: result.url,
    pending_update_count: Number(result.pending_update_count),
    has_custom_certificate: result.has_custom_certificate,
    max_connections: Number.isSafeInteger(result.max_connections) ? Number(result.max_connections) : null
  };
}

export async function getTelegramBotUsername(
  botToken: string,
  fetcher: typeof fetch = fetch
): Promise<string | null> {
  const response = await fetcher("https://api.telegram.org/bot" + botToken.trim() + "/getMe", {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error("Telegram bot verification failed with HTTP " + response.status + ".");
  let payload: unknown;
  try { payload = await response.json(); } catch { throw new Error("Telegram returned an unreadable bot profile."); }
  if (!payload || typeof payload !== "object" || (payload as { ok?: unknown }).ok !== true) {
    throw new Error("Telegram did not confirm the bot profile.");
  }
  const result = (payload as { result?: { username?: unknown } }).result;
  return typeof result?.username === "string" ? result.username : null;
}

export async function configureTelegramCommands(botToken: string, fetcher: typeof fetch = fetch): Promise<void> {
  const commands = [
    { command: "start", description: "Connect or reopen your private GiGo assistant" },
    { command: "help", description: "Show GiGo bot commands" },
    { command: "status", description: "Review recent GiGo job activity" },
    { command: "briefing", description: "Get your latest saved morning briefing" },
    { command: "research", description: "Queue an internal research scan" },
    { command: "pause", description: "Pause Telegram notifications" },
    { command: "resume", description: "Resume Telegram notifications" }
  ];
  const response = await fetcher("https://api.telegram.org/bot" + botToken.trim() + "/setMyCommands", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ commands }),
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error("Telegram command setup failed with HTTP " + response.status + ".");
  let payload: unknown;
  try { payload = await response.json(); } catch { throw new Error("Telegram returned an unreadable command setup response."); }
  if (!payload || typeof payload !== "object" || (payload as { ok?: unknown }).ok !== true) {
    throw new Error("Telegram did not confirm command setup.");
  }
}
