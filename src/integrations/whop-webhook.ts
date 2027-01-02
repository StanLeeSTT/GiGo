import { diagnoseWhopEventAccount, normalizeWhopSalesEvent, verifyWhopWebhook } from "./whop.ts";

export interface WhopWebhookRouteEnv {
  WHOP_WEBHOOK_SECRET?: string;
  WHOP_OWNER_USER_ID?: string;
  WHOP_ACCOUNT_ID?: string;
}

type JsonResponder = (data: Record<string, unknown>, status?: number, headers?: HeadersInit) => Response;
type PersistWhopEvent = (path: string, method: string, body: unknown, prefer: string) => Promise<unknown>;

/**
 * Handle the signed Whop webhook endpoint. Persistence and JSON response
 * construction are injected so the complete route can be tested without
 * live Supabase credentials or network access.
 */
export async function handleWhopWebhookRoute(
  request: Request,
  env: WhopWebhookRouteEnv,
  headers: Headers,
  persist: PersistWhopEvent,
  json: JsonResponder
): Promise<Response> {
  if (request.method !== "POST") return json({ error: { code: "METHOD_NOT_ALLOWED", message: "Only POST is supported." } }, 405, headers);
  const webhookSecret = (env.WHOP_WEBHOOK_SECRET ?? "").trim();
  const ownerId = (env.WHOP_OWNER_USER_ID ?? "").trim();
  const expectedAccountId = (env.WHOP_ACCOUNT_ID ?? "").trim();
  if (!webhookSecret || !/^biz_[A-Za-z0-9_-]{4,120}$/.test(expectedAccountId) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ownerId)) {
    return json({ error: { code: "WHOP_WEBHOOK_NOT_CONFIGURED", message: "Configure the Whop webhook secret, GiGo owner user ID and expected Whop account ID as Worker settings." } }, 503, headers);
  }
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (declaredLength > 256 * 1024) return json({ error: { code: "WEBHOOK_TOO_LARGE", message: "Webhook payload exceeds the size limit." } }, 413, headers);
  let rawBody = "";
  try { rawBody = await request.text(); } catch { return json({ error: { code: "INVALID_WEBHOOK_BODY", message: "Could not read the webhook payload." } }, 400, headers); }
  if (new TextEncoder().encode(rawBody).byteLength > 256 * 1024) return json({ error: { code: "WEBHOOK_TOO_LARGE", message: "Webhook payload exceeds the size limit." } }, 413, headers);
  if (!await verifyWhopWebhook(request, rawBody, webhookSecret)) return json({ error: { code: "INVALID_WEBHOOK_SIGNATURE", message: "Webhook signature verification failed." } }, 401, headers);
  let payload: unknown;
  try { payload = JSON.parse(rawBody); } catch { return json({ error: { code: "INVALID_WEBHOOK_BODY", message: "Webhook payload must be valid JSON." } }, 400, headers); }
  const eventId = request.headers.get("webhook-id") ?? "";
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return json({ error: { code: "INVALID_WEBHOOK_BODY", message: "Whop event envelope is invalid." } }, 400, headers);

  // Classify immediately after signature and envelope validation. Signed event
  // types outside GiGo's allow-list are acknowledged without account binding.
  const event = normalizeWhopSalesEvent(eventId, payload);
  if (!event) return new Response(null, { status: 204, headers });

  // Supported sales events remain strictly bound to the configured business.
  const accountDiagnostic = diagnoseWhopEventAccount(payload, expectedAccountId);
  if (!accountDiagnostic.matchesConfiguredAccount) {
    const code = accountDiagnostic.reason === "missing_or_invalid" ? "WHOP_ACCOUNT_ID_MISSING" : accountDiagnostic.reason === "conflicting" ? "WHOP_ACCOUNT_ID_CONFLICT" : "WHOP_ACCOUNT_ID_MISMATCH";
    return json({
      error: {
        code,
        message: "The signed event could not be bound to the configured Whop account.",
        account_diagnostics: {
          reason: accountDiagnostic.reason,
          account_fields_present: accountDiagnostic.accountFieldsPresent,
          valid_account_id_count: accountDiagnostic.validAccountIdCount,
          conflicting_account_ids: accountDiagnostic.conflictingAccountIds,
          matches_configured_account: accountDiagnostic.matchesConfiguredAccount
        }
      }
    }, 403, headers);
  }

  try {
    const emailHash = event.buyerEmail
      ? [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(event.buyerEmail)))].map(byte => byte.toString(16).padStart(2,"0")).join("")
      : null;
    await persist("/rest/v1/whop_payment_events?on_conflict=user_id%2Cwhop_event_id","POST",{
      user_id: ownerId, whop_event_id: event.eventId, event_type: event.eventType,
      payment_id: event.paymentId, product_id: event.productId, plan_id: event.planId,
      partner_id: event.partnerId, amount: event.amount, currency: event.currency,
      payment_status: event.paymentStatus, buyer_whop_user_id: event.buyerWhopUserId,
      buyer_email_sha256: emailHash, occurred_at: event.occurredAt, safe_metadata: event.safeMetadata
    },"resolution=ignore-duplicates,return=minimal");
  } catch {
    return json({ error: { code: "WHOP_EVENT_STORE_FAILED", message: "Verified Whop event could not be saved; the provider may retry delivery." } }, 503, headers);
  }
  try {
    // A separate idempotent RPC creates/revokes access. Return 503 on transient
    // failure so Whop retries; unique owner/payment keys prevent duplicate access.
    await persist("/rest/v1/rpc/gigo_apply_whop_course_entitlement","POST",
      { p_user_id: ownerId, p_whop_event_id: event.eventId },"return=representation");
    return new Response(null, { status: 204, headers });
  } catch {
    return json({ error: { code: "WHOP_EVENT_PROCESSING_FAILED", message: "Verified Whop event was saved but course entitlement processing failed; the provider may retry delivery." } }, 503, headers);
  }
}
