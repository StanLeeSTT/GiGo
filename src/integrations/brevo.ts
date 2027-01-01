export interface BrevoHealthEnv {
  BREVO_API_KEY?: string;
  BREVO_SENDER_EMAIL?: string;
}

export interface BrevoHealthResult {
  configured: boolean;
  account_verified: boolean;
  sender_email: string | null;
  sender_status: "active" | "inactive" | "not_found" | "not_checked";
  status: "not_configured" | "verified" | "account_verified_sender_unchecked" | "sender_not_active" | "unhealthy";
  error_code?: string;
}

async function readJson(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await response.json();
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

/**
 * Read-only Brevo account and sender verification. This never sends or mutates email.
 */
export async function verifyBrevoAccount(
  env: BrevoHealthEnv,
  fetcher: typeof fetch = fetch
): Promise<BrevoHealthResult> {
  const apiKey = (env.BREVO_API_KEY ?? "").trim();
  const senderEmail = (env.BREVO_SENDER_EMAIL ?? "").trim().toLowerCase() || null;
  if (!apiKey) {
    return { configured: false, account_verified: false, sender_email: senderEmail, sender_status: "not_checked", status: "not_configured" };
  }

  let accountResponse: Response;
  try {
    accountResponse = await fetcher("https://api.brevo.com/v3/account", {
      method: "GET",
      headers: { "api-key": apiKey, accept: "application/json" },
      signal: AbortSignal.timeout(8000)
    });
  } catch {
    return { configured: true, account_verified: false, sender_email: senderEmail, sender_status: "not_checked", status: "unhealthy", error_code: "BREVO_ACCOUNT_NETWORK_ERROR" };
  }
  if (!accountResponse.ok) {
    return { configured: true, account_verified: false, sender_email: senderEmail, sender_status: "not_checked", status: "unhealthy", error_code: "BREVO_ACCOUNT_HTTP_" + accountResponse.status };
  }
  const account = await readJson(accountResponse);
  if (!account || typeof account.email !== "string") {
    return { configured: true, account_verified: false, sender_email: senderEmail, sender_status: "not_checked", status: "unhealthy", error_code: "BREVO_ACCOUNT_RESPONSE_INVALID" };
  }
  if (!senderEmail) {
    return { configured: true, account_verified: true, sender_email: null, sender_status: "not_checked", status: "account_verified_sender_unchecked" };
  }

  let sendersResponse: Response;
  try {
    sendersResponse = await fetcher("https://api.brevo.com/v3/senders", {
      method: "GET",
      headers: { "api-key": apiKey, accept: "application/json" },
      signal: AbortSignal.timeout(8000)
    });
  } catch {
    return { configured: true, account_verified: true, sender_email: senderEmail, sender_status: "not_checked", status: "unhealthy", error_code: "BREVO_SENDERS_NETWORK_ERROR" };
  }
  if (!sendersResponse.ok) {
    return { configured: true, account_verified: true, sender_email: senderEmail, sender_status: "not_checked", status: "unhealthy", error_code: "BREVO_SENDERS_HTTP_" + sendersResponse.status };
  }
  const sendersPayload = await readJson(sendersResponse);
  const senders = Array.isArray(sendersPayload?.senders) ? sendersPayload.senders : [];
  const sender = senders.find((item) => item && typeof item === "object" && !Array.isArray(item)
    && typeof (item as Record<string, unknown>).email === "string"
    && ((item as Record<string, unknown>).email as string).toLowerCase() === senderEmail) as Record<string, unknown> | undefined;
  if (!sender) {
    return { configured: true, account_verified: true, sender_email: senderEmail, sender_status: "not_found", status: "sender_not_active", error_code: "BREVO_SENDER_NOT_FOUND" };
  }
  const active = sender.active === true;
  return {
    configured: true,
    account_verified: true,
    sender_email: senderEmail,
    sender_status: active ? "active" : "inactive",
    status: active ? "verified" : "sender_not_active",
    ...(active ? {} : { error_code: "BREVO_SENDER_INACTIVE" })
  };
}
