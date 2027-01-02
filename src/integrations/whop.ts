export interface WhopSalesEvent {
  eventId: string;
  eventType: "payment.succeeded" | "payment.failed" | "refund.created" | "dispute.created";
  paymentId: string | null;
  productId: string | null;
  planId: string | null;
  partnerId: string | null;
  amount: number | null;
  currency: string | null;
  paymentStatus: string | null;
  buyerWhopUserId: string | null;
  buyerEmail: string | null;
  occurredAt: string | null;
  safeMetadata: Record<string, string | number | boolean | null>;
}

const SUPPORTED_EVENTS = new Set(["payment.succeeded", "payment.failed", "refund.created", "dispute.created"]);

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

function decodeBase64(value: string): Uint8Array | null {
  try {
    const binary = atob(value);
    return Uint8Array.from(binary, char => char.charCodeAt(0));
  } catch { return null; }
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

function secretKeyCandidates(secret: string): Uint8Array[] {
  const candidates: Uint8Array[] = [];
  if (secret.startsWith("whsec_")) {
    const decoded = decodeBase64(secret.slice(6));
    if (decoded?.length) candidates.push(decoded);
  } else if (secret.startsWith("ws_")) {
    // Whop's ws_ secret is the literal HMAC key. Do not accept a decoded
    // suffix as an alternate key: only the exact dashboard value is valid.
    candidates.push(new TextEncoder().encode(secret));
  }
  return candidates;
}

export async function verifyWhopWebhook(request: Request, rawBody: string, secret: string, nowMs = Date.now()): Promise<boolean> {
  if (!secret || secret.length > 512 || rawBody.length > 256 * 1024) return false;
  const messageId = request.headers.get("webhook-id") ?? "";
  const timestampText = request.headers.get("webhook-timestamp") ?? "";
  const signatureHeader = request.headers.get("webhook-signature") ?? "";
  const timestamp = Number(timestampText);
  if (!messageId || messageId.length > 200 || !/^\d{1,12}$/.test(timestampText)
    || !Number.isSafeInteger(timestamp) || Math.abs(nowMs / 1000 - timestamp) > 300
    || !signatureHeader || signatureHeader.length > 4000) return false;

  const signed = new TextEncoder().encode(messageId + "." + timestampText + "." + rawBody);
  const signatures = signatureHeader.split(/\s+/).filter(part => part.startsWith("v1,")).map(part => part.slice(3));
  if (!signatures.length) return false;
  for (const keyBytes of secretKeyCandidates(secret)) {
    try {
      const key = await crypto.subtle.importKey("raw", toArrayBuffer(keyBytes), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const expected = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", key, toArrayBuffer(signed)))));
      if (signatures.some(signature => constantTimeEqual(signature, expected))) return true;
    } catch { /* Fail closed for unsupported key material. */ }
  }
  return false;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

/**
 * Collect current and legacy Whop account identifiers without exposing their values.
 * Field paths are safe to report; raw IDs must never be returned by the public webhook.
 */
function inspectWhopAccountIdentifiers(payload: unknown): { fieldsPresent: string[]; candidates: string[]; conflicting: boolean } {
  const envelope = record(payload);
  const data = record(envelope.data);
  const company = record(data.company);
  const fields = [
    ["account_id", envelope.account_id],
    ["company_id", envelope.company_id],
    ["data.account_id", data.account_id],
    ["data.company_id", data.company_id],
    ["data.company.id", company.id]
  ] as const;
  const fieldsPresent = fields.filter(([, value]) => value !== undefined && value !== null).map(([path]) => path);
  const candidates = fields.map(([, value]) => value).filter((value): value is string => typeof value === "string" && value.length > 0 && value.length <= 200);
  return { fieldsPresent, candidates, conflicting: new Set(candidates).size > 1 };
}

/**
 * Resolve the Whop business account from current and legacy webhook envelopes.
 * All supplied identifiers must agree; missing or conflicting identity fails closed.
 */
export function resolveWhopEventAccountId(payload: unknown): string | null {
  const inspected = inspectWhopAccountIdentifiers(payload);
  if (inspected.candidates.length === 0 || inspected.conflicting) return null;
  return inspected.candidates[0];
}

/** Produce redacted diagnostics; never return candidate or configured account IDs. */
export function diagnoseWhopEventAccount(payload: unknown, expectedAccountId: string): {
  reason: "matched" | "missing_or_invalid" | "conflicting" | "mismatch";
  accountFieldsPresent: string[];
  validAccountIdCount: number;
  conflictingAccountIds: boolean;
  matchesConfiguredAccount: boolean;
} {
  const inspected = inspectWhopAccountIdentifiers(payload);
  const unique = new Set(inspected.candidates);
  const resolvedAccountId = unique.size === 1 ? inspected.candidates[0] : null;
  const reason = inspected.candidates.length === 0 ? "missing_or_invalid" : inspected.conflicting ? "conflicting" : resolvedAccountId !== expectedAccountId ? "mismatch" : "matched";
  return { reason, accountFieldsPresent: inspected.fieldsPresent, validAccountIdCount: inspected.candidates.length, conflictingAccountIds: inspected.conflicting, matchesConfiguredAccount: reason === "matched" };
}

function scalarId(value: unknown): string | null {
  if (typeof value === "string" && value.length > 0 && value.length <= 200) return value;
  if (typeof value === "number" && Number.isSafeInteger(value)) return String(value);
  return null;
}
function nestedId(value: unknown): string | null {
  const item = record(value);
  return scalarId(item.id);
}
const MONEY_FIELDS = ["total", "amount_charged", "amount", "final_amount", "price"] as const;

function moneyField(data: Record<string, unknown>): Record<string, unknown> | null {
  for (const key of MONEY_FIELDS) {
    const candidate = data[key];
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      const money = candidate as Record<string, unknown>;
      if (typeof money.amount === "number" || typeof money.amount === "string") return money;
    }
  }
  return null;
}

function amountValue(data: Record<string, unknown>): number | null {
  for (const key of MONEY_FIELDS) {
    const candidate = data[key];
    const value = candidate && typeof candidate === "object" && !Array.isArray(candidate)
      ? (candidate as Record<string, unknown>).amount : candidate;
    const text = typeof value === "number" && Number.isFinite(value) ? String(value) : typeof value === "string" ? value : "";
    if (text.length <= 20 && /^(?:0|[1-9]\d{0,13})(?:\.\d{1,6})?$/.test(text)) return Number(text);
  }
  return null;
}

function currencyValue(data: Record<string, unknown>): string | null {
  const valid = (value: unknown): string | null =>
    typeof value === "string" && /^[A-Za-z]{3,12}$/.test(value) ? value.toUpperCase() : null;
  return valid(data.currency) ?? valid(moneyField(data)?.currency);
}

export function normalizeWhopSalesEvent(eventId: string, payload: unknown): WhopSalesEvent | null {
  if (!eventId || eventId.length > 200) return null;
  const root = record(payload);
  const eventType = typeof root.type === "string" ? root.type : typeof root.event === "string" ? root.event : "";
  if (!SUPPORTED_EVENTS.has(eventType)) return null;
  const data = record(root.data);
  const affiliate = record(data.affiliate);
  const buyer = record(data.user ?? data.member ?? data.customer);
  const buyerEmail = typeof buyer.email === "string" && buyer.email.length <= 320 && buyer.email.includes("@") && !buyer.email.includes(" ") ? buyer.email.trim().toLowerCase() : null;
  const buyerWhopUserId = scalarId(data.user) ?? nestedId(data.user) ?? scalarId(data.member) ?? nestedId(data.member) ?? scalarId(data.customer) ?? nestedId(data.customer) ?? scalarId(data.user_id) ?? null;
  const occurredRaw = root.timestamp ?? data.created_at ?? data.updated_at;
  const occurredAt = typeof occurredRaw === "string" && Number.isFinite(Date.parse(occurredRaw)) ? new Date(occurredRaw).toISOString() : null;
  const statusRaw = data.status;
  const partnerId = scalarId(data.affiliate) ?? nestedId(data.affiliate) ?? scalarId(data.affiliate_id) ?? scalarId(data.partner_id);
  const safeMetadata: WhopSalesEvent["safeMetadata"] = {};
  const metadata = record(data.metadata);
  for (const key of ["campaign_id", "source", "partner_code"]) {
    const value = metadata[key];
    if (typeof value === "string" && value.length <= 160) safeMetadata[key] = value;
  }
  if (affiliate.id && !partnerId) safeMetadata.partner_attribution_present = true;

  return {
    eventId,
    eventType: eventType as WhopSalesEvent["eventType"],
    paymentId: scalarId(data.payment_id) ?? scalarId(data.payment) ?? nestedId(data.payment) ?? (eventType.startsWith("payment.") ? scalarId(data.id) : null),
    productId: scalarId(data.product_id) ?? scalarId(data.product) ?? nestedId(data.product),
    planId: scalarId(data.plan_id) ?? scalarId(data.plan) ?? nestedId(data.plan) ?? scalarId(data.variant_id),
    partnerId,
    amount: amountValue(data),
    currency: currencyValue(data),
    paymentStatus: typeof statusRaw === "string" && statusRaw.length <= 40 ? statusRaw : null,
    buyerWhopUserId,
    buyerEmail,
    occurredAt,
    safeMetadata
  };
}
