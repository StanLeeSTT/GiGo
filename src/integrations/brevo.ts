export interface BrevoHealthEnv {
  BREVO_API_KEY?: string;
  BREVO_SENDER_EMAIL?: string;
}

export interface BrevoHealthResult {
  configured: boolean;
  account_verified: boolean;
  sender_email: string | null;
  sender_status: "active" | "inactive" | "not_found" | "not_checked";
  domain_verified?: boolean;
  domain_authenticated?: boolean;
  status: "not_configured" | "verified" | "account_verified_sender_unchecked" | "sender_not_active" | "domain_not_verified" | "domain_not_authenticated" | "domain_not_found" | "unhealthy";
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
  if (!active) return { configured: true, account_verified: true, sender_email: senderEmail, sender_status: "inactive", status: "sender_not_active", error_code: "BREVO_SENDER_INACTIVE" };
  const domain = senderEmail.split("@").pop() ?? "";
  let domainResponse: Response;
  try {
    domainResponse = await fetcher("https://api.brevo.com/v3/senders/domains/" + encodeURIComponent(domain), {
      method: "GET",
      headers: { "api-key": apiKey, accept: "application/json" },
      signal: AbortSignal.timeout(8000)
    });
  } catch {
    return { configured: true, account_verified: true, sender_email: senderEmail, sender_status: "active", status: "unhealthy", error_code: "BREVO_DOMAIN_NETWORK_ERROR" };
  }
  if (domainResponse.status === 404) return { configured: true, account_verified: true, sender_email: senderEmail, sender_status: "active", status: "domain_not_found", error_code: "BREVO_DOMAIN_NOT_FOUND" };
  if (!domainResponse.ok) return { configured: true, account_verified: true, sender_email: senderEmail, sender_status: "active", status: "unhealthy", error_code: "BREVO_DOMAIN_HTTP_" + domainResponse.status };
  const domainPayload = await readJson(domainResponse);
  if (typeof domainPayload?.verified !== "boolean" || typeof domainPayload?.authenticated !== "boolean") {
    return { configured: true, account_verified: true, sender_email: senderEmail, sender_status: "active", status: "unhealthy", error_code: "BREVO_DOMAIN_RESPONSE_INVALID" };
  }
  if (!domainPayload.verified) return { configured: true, account_verified: true, sender_email: senderEmail, sender_status: "active", domain_verified: false, domain_authenticated: domainPayload.authenticated, status: "domain_not_verified", error_code: "BREVO_DOMAIN_NOT_VERIFIED" };
  if (!domainPayload.authenticated) return { configured: true, account_verified: true, sender_email: senderEmail, sender_status: "active", domain_verified: true, domain_authenticated: false, status: "domain_not_authenticated", error_code: "BREVO_DOMAIN_NOT_AUTHENTICATED" };
  return {
    configured: true,
    account_verified: true,
    sender_email: senderEmail,
    sender_status: "active",
    domain_verified: true,
    domain_authenticated: true,
    status: "verified"
  };
}
