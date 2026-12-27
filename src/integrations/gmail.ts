/**
 * Owner-only Gmail OAuth and self-test integration.
 *
 * This module requests only gmail.send. It never reads inbox messages.
 * Production campaign delivery remains disabled; this module can only send
 * a one-recipient connection test to the configured owner sender address.
 */
export interface GmailEnv {
  SUPABASE_URL?: string;
  SUPABASE_SECRET_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  GMAIL_CLIENT_ID?: string;
  GMAIL_CLIENT_SECRET?: string;
  GMAIL_REDIRECT_URI?: string;
  GMAIL_TOKEN_ENCRYPTION_KEY?: string;
  GMAIL_APP_ORIGIN?: string;
}

const EXPECTED_SENDER = "thegreatmind601@gmail.com";
const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";
const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const GOOGLE_REVOKE = "https://oauth2.googleapis.com/revoke";

type DbRow = Record<string, unknown>;

function reply(data: Record<string, unknown>, status = 200, headers: HeadersInit = {}): Response {
  const result = new Headers(headers);
  result.set("content-type", "application/json; charset=utf-8");
  result.set("cache-control", "no-store");
  result.set("x-content-type-options", "nosniff");
  return new Response(JSON.stringify(data), { status, headers: result });
}

function serviceHeaders(env: GmailEnv): Record<string, string> {
  const key = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  if (!env.SUPABASE_URL || !key) throw new Error("GMAIL_DATABASE_NOT_CONFIGURED");
  return {
    apikey: key,
    ...(key.startsWith("sb_secret_") ? {} : { authorization: "Bearer " + key }),
    accept: "application/json",
    "content-type": "application/json"
  };
}

function requiredConfig(env: GmailEnv): { clientId: string; clientSecret: string; redirectUri: string } {
  const clientId = env.GMAIL_CLIENT_ID?.trim() ?? "";
  const clientSecret = env.GMAIL_CLIENT_SECRET?.trim() ?? "";
  const redirectUri = env.GMAIL_REDIRECT_URI?.trim() ?? "";
  const appOrigin = env.GMAIL_APP_ORIGIN?.trim();
  if (!clientId || !clientSecret || !redirectUri || !env.GMAIL_TOKEN_ENCRYPTION_KEY) {
    throw new Error("GMAIL_OAUTH_NOT_CONFIGURED");
  }
  if (appOrigin && appOrigin !== "https://gigo.jo3.org") throw new Error("GMAIL_APP_ORIGIN_INVALID");
  const parsed = new URL(redirectUri);
  if (parsed.protocol !== "https:" || parsed.hostname !== "gigo.jo3.org" || parsed.port || parsed.username || parsed.password || parsed.pathname !== "/api/v1/integrations/gmail/callback" || parsed.search || parsed.hash) {
    throw new Error("GMAIL_REDIRECT_URI_INVALID");
  }
  return { clientId, clientSecret, redirectUri };
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64Url(value: string): Uint8Array {
  const normal = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normal + "=".repeat((4 - normal.length % 4) % 4));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function sha256(value: string): Promise<string> {
  return base64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
}

async function encryptionKey(env: GmailEnv): Promise<CryptoKey> {
  const raw = decodeBase64Url(env.GMAIL_TOKEN_ENCRYPTION_KEY!.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, ""));
  if (raw.byteLength !== 32) throw new Error("GMAIL_ENCRYPTION_KEY_INVALID");
  return crypto.subtle.importKey("raw", toArrayBuffer(raw), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

async function encryptSecret(value: string, env: GmailEnv, context: string): Promise<string> {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv: toArrayBuffer(nonce), additionalData: toArrayBuffer(new TextEncoder().encode(context)) }, await encryptionKey(env), toArrayBuffer(new TextEncoder().encode(value)));
  return base64Url(nonce) + "." + base64Url(new Uint8Array(encrypted));
}

async function decryptSecret(value: string, env: GmailEnv, context: string): Promise<string> {
  const [nonceText, encryptedText] = value.split(".");
  if (!nonceText || !encryptedText) throw new Error("GMAIL_TOKEN_CIPHERTEXT_INVALID");
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: toArrayBuffer(decodeBase64Url(nonceText)), additionalData: toArrayBuffer(new TextEncoder().encode(context)) },
    await encryptionKey(env),
    toArrayBuffer(decodeBase64Url(encryptedText))
  );
  return new TextDecoder().decode(decrypted);
}

async function dbRequest(env: GmailEnv, path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(serviceHeaders(env));
  new Headers(init.headers).forEach((value, key) => headers.set(key, value));
  return fetch(new URL("/rest/v1/" + path, env.SUPABASE_URL!), {
    ...init,
    headers,
    signal: init.signal ?? AbortSignal.timeout(12000)
  });
}

async function verifiedOwner(request: Request, verifyUser: (token: string) => Promise<string | null>): Promise<string | null> {
  const header = request.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? verifyUser(match[1]) : null;
}

function safeAppUrl(request: Request, env: GmailEnv, status: string): string {
  const configuredOrigin = env.GMAIL_APP_ORIGIN?.trim();
  const origin = configuredOrigin ? new URL(configuredOrigin) : new URL(request.url);
  if (origin.protocol !== "https:" || origin.origin !== "https://gigo.jo3.org"
    || (configuredOrigin !== undefined && configuredOrigin !== origin.origin)) {
    throw new Error("GMAIL_APP_ORIGIN_INVALID");
  }
  const target = new URL("/settings", origin.origin);
  target.searchParams.set("gmail", status);
  return target.toString();
}

async function oauthStart(request: Request, env: GmailEnv, ownerId: string): Promise<Response> {
  const config = requiredConfig(env);
  if (request.method !== "POST") return reply({ error: { code: "METHOD_NOT_ALLOWED" } }, 405);
  const state = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = await sha256(verifier);
  const stateHash = await sha256(state);
  const verifierCiphertext = await encryptSecret(verifier, env, stateHash);
  const insert = await dbRequest(env, "gmail_oauth_states", {
    method: "POST",
    headers: { prefer: "return=minimal" },
    body: JSON.stringify({
      state_hash: stateHash,
      user_id: ownerId,
      code_verifier_ciphertext: verifierCiphertext,
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString()
    })
  });
  if (!insert.ok) return reply({ error: { code: "GMAIL_STATE_CREATE_FAILED", message: "Could not safely start Gmail authorization. Apply the Gmail OAuth migration first." } }, 503);

  const auth = new URL(GOOGLE_AUTH);
  auth.searchParams.set("client_id", config.clientId);
  auth.searchParams.set("login_hint", EXPECTED_SENDER);
  auth.searchParams.set("redirect_uri", config.redirectUri);
  auth.searchParams.set("response_type", "code");
  auth.searchParams.set("scope", GMAIL_SEND_SCOPE);
  auth.searchParams.set("access_type", "offline");
  auth.searchParams.set("prompt", "consent select_account");
  auth.searchParams.set("include_granted_scopes", "false");
  auth.searchParams.set("state", state);
  auth.searchParams.set("code_challenge", challenge);
  auth.searchParams.set("code_challenge_method", "S256");
  return reply({ data: { authorization_url: auth.toString(), scope: GMAIL_SEND_SCOPE, sender: EXPECTED_SENDER } });
}

async function oauthCallback(request: Request, env: GmailEnv): Promise<Response> {
  const config = requiredConfig(env);
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  const googleError = url.searchParams.get("error");
  if (!state || state.length > 200) return reply({ error: { code: "GMAIL_OAUTH_STATE_INVALID" } }, 400);
  const stateHash = await sha256(state);
  const now = new Date().toISOString();
  const consumed = await dbRequest(env, "gmail_oauth_states?state_hash=eq." + encodeURIComponent(stateHash) + "&consumed_at=is.null&expires_at=gt." + encodeURIComponent(now) + "&select=user_id,code_verifier_ciphertext", {
    method: "PATCH",
    headers: { prefer: "return=representation" },
    body: JSON.stringify({ consumed_at: now })
  });
  if (!consumed.ok) return reply({ error: { code: "GMAIL_OAUTH_STATE_CHECK_FAILED" } }, 503);
  const rows = await consumed.json() as DbRow[];
  if (!Array.isArray(rows) || rows.length !== 1 || typeof rows[0].user_id !== "string" || typeof rows[0].code_verifier_ciphertext !== "string") {
    return reply({ error: { code: "GMAIL_OAUTH_STATE_EXPIRED_OR_REPLAYED" } }, 400);
  }
  const ownerId = rows[0].user_id;
  await dbRequest(env, "gmail_oauth_states?state_hash=eq." + encodeURIComponent(stateHash), { method: "DELETE" });

  if (googleError || !code || code.length > 4096) {
    return Response.redirect(safeAppUrl(request, env, "cancelled"), 303);
  }

  const verifier = await decryptSecret(rows[0].code_verifier_ciphertext, env, stateHash);
  const tokenResponse = await fetch(GOOGLE_TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
      code_verifier: verifier
    }),
    signal: AbortSignal.timeout(15000)
  });
  const tokenPayload = await tokenResponse.json().catch(() => ({})) as DbRow;
  if (!tokenResponse.ok || typeof tokenPayload.refresh_token !== "string") {
    return Response.redirect(safeAppUrl(request, env, "error"), 303);
  }
  const scopes = typeof tokenPayload.scope === "string" ? tokenPayload.scope.split(" ") : [];
  if (!scopes.includes(GMAIL_SEND_SCOPE) || scopes.some(scope => scope !== GMAIL_SEND_SCOPE)) {
    return Response.redirect(safeAppUrl(request, env, "scope-error"), 303);
  }

  const ciphertext = await encryptSecret(tokenPayload.refresh_token, env, ownerId);
  const saved = await dbRequest(env, "gmail_owner_connections?on_conflict=user_id", {
    method: "POST",
    headers: { prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      user_id: ownerId,
      sender_email: EXPECTED_SENDER,
      refresh_token_ciphertext: ciphertext,
      granted_scope: GMAIL_SEND_SCOPE,
      identity_verified: false,
      identity_verified_at: null,
      last_test_sent_at: null,
      connected_at: new Date().toISOString(),
      revoked_at: null
    })
  });
  if (!saved.ok) return Response.redirect(safeAppUrl(request, env, "save-error"), 303);
  return Response.redirect(safeAppUrl(request, env, "connected"), 303);
}

async function getConnection(env: GmailEnv, ownerId: string): Promise<DbRow | null> {
  const response = await dbRequest(env, "gmail_owner_connections?user_id=eq." + encodeURIComponent(ownerId) + "&select=sender_email,refresh_token_ciphertext,granted_scope,identity_verified,connected_at,last_test_sent_at&limit=1");
  if (!response.ok) throw new Error("GMAIL_CONNECTION_READ_FAILED");
  const rows = await response.json() as DbRow[];
  return rows.length === 1 ? rows[0] : null;
}

async function gmailTestSend(request: Request, env: GmailEnv, ownerId: string): Promise<Response> {
  if (request.method !== "POST") return reply({ error: { code: "METHOD_NOT_ALLOWED" } }, 405);
  const config = requiredConfig(env);
  const connection = await getConnection(env, ownerId);
  if (!connection || typeof connection.refresh_token_ciphertext !== "string" || connection.sender_email !== EXPECTED_SENDER || connection.granted_scope !== GMAIL_SEND_SCOPE) {
    return reply({ error: { code: "GMAIL_NOT_CONNECTED", message: "Connect the intended Gmail account before sending a test." } }, 409);
  }

  // Refresh first. A failed token refresh is not an outbound provider attempt.
  const refreshToken = await decryptSecret(connection.refresh_token_ciphertext, env, ownerId);
  const refreshResponse = await fetch(GOOGLE_TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, refresh_token: refreshToken, grant_type: "refresh_token" }),
    signal: AbortSignal.timeout(15000)
  });
  const refreshed = await refreshResponse.json().catch(() => ({})) as DbRow;
  if (!refreshResponse.ok || typeof refreshed.access_token !== "string") {
    return reply({ error: { code: "GMAIL_REAUTH_REQUIRED", message: "Google could not refresh the Gmail authorization. Reconnect Gmail; no test email was sent and no outbound attempt was reserved." } }, 409);
  }

  const subject = "GiGo Gmail connection test";
  const body = "This is a one-time test from GiGo. It confirms that the connected Gmail account can send through the Gmail API. No campaign email has been sent.\r\n\r\n— STANLEE";
  const mime = [
    "From: STANLEE <" + EXPECTED_SENDER + ">",
    "To: " + EXPECTED_SENDER,
    "Subject: " + subject,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    body
  ].join("\r\n");
  const raw = base64Url(new TextEncoder().encode(mime));

  // Reserve the one global GiGo attempt immediately before the Gmail send request.
  const reservation = await dbRequest(env, "rpc/gigo_reserve_outbound_attempt", {
    method: "POST",
    body: JSON.stringify({ p_owner_id: ownerId, p_provider: "gmail" })
  });
  if (!reservation.ok) {
    const detail = await reservation.text();
    const limitReached = detail.includes("OUTBOUND_DAILY_LIMIT_REACHED");
    const paused = detail.includes("OUTBOUND_SENDING_PAUSED");
    return reply({
      error: {
        code: limitReached ? "OUTBOUND_DAILY_LIMIT_REACHED" : paused ? "OUTBOUND_SENDING_PAUSED" : "OUTBOUND_RESERVATION_FAILED",
        message: limitReached
          ? "GiGo's shared daily outbound attempt limit has been reached. Try again after the Africa/Lagos day resets."
          : paused
            ? "GiGo outbound sending is globally paused or its owner quota policy has not been initialized. No email was sent."
            : "Could not reserve a shared outbound attempt. No email was sent."
      }
    }, limitReached ? 429 : 409);
  }

  const reservationData = await reservation.json().catch(() => null) as DbRow | null;
  const attemptId = typeof reservationData?.attempt_id === "string" ? reservationData.attempt_id : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(attemptId)) {
    return reply({ error: { code: "OUTBOUND_RESERVATION_RESPONSE_INVALID", message: "GiGo reserved or may have reserved the daily slot but did not return a valid attempt reference. No email was sent; do not retry until the quota ledger is checked." } }, 503);
  }

  const finalizeAttempt = async (outcome: "accepted" | "rejected" | "unknown", providerMessageId?: string, errorCode?: string): Promise<boolean> => {
    const finalized = await dbRequest(env, "rpc/gigo_record_outbound_attempt_result", {
      method: "POST",
      body: JSON.stringify({
        p_attempt_id: attemptId,
        p_outcome: outcome,
        p_provider_message_id: providerMessageId ?? null,
        p_error_code: errorCode ?? null
      })
    });
    if (!finalized.ok) return false;
    return await finalized.json().catch(() => false) === true;
  };

  let sendResponse: Response;
  try {
    sendResponse = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: { authorization: "Bearer " + refreshed.access_token, "content-type": "application/json" },
      body: JSON.stringify({ raw }),
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    const finalized = await finalizeAttempt("unknown", undefined, "GMAIL_NETWORK_OUTCOME_UNKNOWN").catch(() => false);
    return reply({
      error: {
        code: finalized ? "GMAIL_OUTCOME_UNKNOWN" : "GMAIL_OUTCOME_UNKNOWN_AUDIT_FAILED",
        message: "The connection ended without a definitive Gmail result. The shared attempt remains counted; do not automatically retry this test."
      }
    }, 502);
  }

  const sent = await sendResponse.json().catch(() => ({})) as DbRow;
  const accepted = sendResponse.ok && typeof sent.id === "string" && sent.id.length > 0;
  const outcome = accepted ? "accepted" : sendResponse.status >= 400 && sendResponse.status < 500 ? "rejected" : "unknown";
  const finalized = await finalizeAttempt(
    outcome,
    accepted ? sent.id as string : undefined,
    accepted ? undefined : outcome === "rejected"
      ? (sendResponse.status === 429 ? "GMAIL_RATE_LIMITED" : "GMAIL_REQUEST_REJECTED")
      : "GMAIL_ACCEPTANCE_UNKNOWN"
  ).catch(() => false);
  if (!finalized) {
    return reply({ error: { code: "GMAIL_ATTEMPT_AUDIT_FAILED", message: "Gmail may have accepted or rejected the test, but GiGo could not finalize the shared attempt record. Do not resend until it is reconciled." } }, 502);
  }
  if (!accepted) {
    return reply({
      error: {
        code: outcome === "unknown" ? "GMAIL_OUTCOME_UNKNOWN" : "GMAIL_TEST_SEND_FAILED",
        message: outcome === "unknown"
          ? "Gmail did not provide a definitive result. The shared attempt remains counted; do not automatically retry."
          : "Gmail rejected the test. The shared daily attempt remains counted."
      }
    }, sendResponse.status === 429 ? 429 : 502);
  }

  const recorded = await dbRequest(env, "gmail_owner_connections?user_id=eq." + encodeURIComponent(ownerId), {
    method: "PATCH",
    headers: { prefer: "return=minimal" },
    body: JSON.stringify({ last_test_sent_at: new Date().toISOString() })
  });
  if (!recorded.ok) return reply({ error: { code: "GMAIL_TEST_SENT_AUDIT_FAILED", message: "Gmail accepted the test, but GiGo could not record the test status. Do not resend until the connection status is checked." } }, 502);
  return reply({
    data: {
      sent: true,
      message_id: sent.id,
      to: EXPECTED_SENDER,
      expected_from: EXPECTED_SENDER,
      identity_verification_required: true,
      daily_limit: typeof reservationData?.daily_attempt_limit === "number" ? reservationData.daily_attempt_limit : 10,
      note: "Check the received message's actual From address. GiGo has not enabled campaign sending."
    }
  });
}

export async function handleGmailIntegrationRequest(
  request: Request,
  env: GmailEnv,
  verifyUser: (token: string) => Promise<string | null>
): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (!path.startsWith("/api/v1/integrations/gmail/")) return null;
  try {
    if (path === "/api/v1/integrations/gmail/callback") {
      if (request.method !== "GET") return reply({ error: { code: "METHOD_NOT_ALLOWED" } }, 405);
      return await oauthCallback(request, env);
    }
    const ownerId = await verifiedOwner(request, verifyUser);
    if (!ownerId) return reply({ error: { code: "UNAUTHENTICATED", message: "Sign in as the GiGo owner to manage Gmail." } }, 401);
    if (path === "/api/v1/integrations/gmail/connect") return await oauthStart(request, env, ownerId);
    if (path === "/api/v1/integrations/gmail/status") {
      if (request.method !== "GET") return reply({ error: { code: "METHOD_NOT_ALLOWED" } }, 405);
      const connection = await getConnection(env, ownerId);
      return reply({ data: { connected: Boolean(connection), sender_email: connection?.sender_email ?? EXPECTED_SENDER, identity_verified: connection?.identity_verified === true, test_sent: Boolean(connection?.last_test_sent_at), connected_at: connection?.connected_at ?? null, campaign_sending_enabled: false } });
    }
    if (path === "/api/v1/integrations/gmail/test-send") return await gmailTestSend(request, env, ownerId);
    if (path === "/api/v1/integrations/gmail/identity-confirm") {
      if (request.method !== "POST") return reply({ error: { code: "METHOD_NOT_ALLOWED" } }, 405);
      const body = await request.json().catch(() => null) as DbRow | null;
      if (body?.sender_email !== EXPECTED_SENDER) return reply({ error: { code: "SENDER_CONFIRMATION_MISMATCH", message: "Type the exact intended sender address after checking the received test email." } }, 400);
      const response = await dbRequest(env, "gmail_owner_connections?user_id=eq." + encodeURIComponent(ownerId) + "&last_test_sent_at=not.is.null", { method: "PATCH", headers: { prefer: "return=representation" }, body: JSON.stringify({ identity_verified: true, identity_verified_at: new Date().toISOString() }) });
      if (!response.ok) return reply({ error: { code: "GMAIL_IDENTITY_CONFIRM_FAILED" } }, 502);
      const rows = await response.json() as DbRow[];
      if (!rows.length) return reply({ error: { code: "GMAIL_TEST_REQUIRED", message: "Send and inspect the Gmail test before confirming the sender." } }, 409);
      return reply({ data: { identity_verified: true, sender_email: EXPECTED_SENDER, campaign_sending_enabled: false } });
    }
    if (path === "/api/v1/integrations/gmail/disconnect") {
      if (request.method !== "POST") return reply({ error: { code: "METHOD_NOT_ALLOWED" } }, 405);
      const connection = await getConnection(env, ownerId);
      if (!connection || typeof connection.refresh_token_ciphertext !== "string") return reply({ data: { disconnected: true } });
      const refreshToken = await decryptSecret(connection.refresh_token_ciphertext, env, ownerId);
      const revoked = await fetch(GOOGLE_REVOKE, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: refreshToken }), signal: AbortSignal.timeout(12000) });
      if (!revoked.ok) return reply({ error: { code: "GMAIL_REVOKE_FAILED", message: "Google did not confirm token revocation. The saved connection remains in place; revoke GiGo under your Google Account security settings if needed." } }, 502);
      const deleted = await dbRequest(env, "gmail_owner_connections?user_id=eq." + encodeURIComponent(ownerId), { method: "DELETE" });
      if (!deleted.ok) return reply({ error: { code: "GMAIL_DISCONNECT_FAILED", message: "Google revoked the token, but GiGo could not remove the encrypted connection record. Retry disconnect." } }, 502);
      return reply({ data: { disconnected: true } });
    }
    return reply({ error: { code: "NOT_FOUND" } }, 404);
  } catch (error) {
    const code = error instanceof Error ? error.message : "GMAIL_INTEGRATION_FAILED";
    const status = code === "GMAIL_OAUTH_NOT_CONFIGURED" || code === "GMAIL_DATABASE_NOT_CONFIGURED" || code === "GMAIL_REDIRECT_URI_INVALID" || code === "GMAIL_APP_ORIGIN_INVALID" ? 503 : 500;
    return reply({ error: { code: status === 503 ? code : "GMAIL_INTEGRATION_FAILED", message: status === 503 ? "Gmail integration configuration is incomplete. No email was sent." : "The Gmail integration request failed safely. No credentials or provider response were exposed." } }, status);
  }
}
