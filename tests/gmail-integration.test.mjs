import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { handleGmailIntegrationRequest } from "../src/integrations/gmail.ts";

const env = {
  SUPABASE_URL: "https://supabase.example.test",
  SUPABASE_SECRET_KEY: "sb_secret_test_only",
  GMAIL_CLIENT_ID: "test-client.apps.googleusercontent.com",
  GMAIL_CLIENT_SECRET: "not-a-real-secret",
  GMAIL_REDIRECT_URI: "https://gigo.jo3.org/api/v1/integrations/gmail/callback",
  GMAIL_APP_ORIGIN: "https://gigo.jo3.org",
  GMAIL_TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64")
};
const ownerId = "123e4567-e89b-12d3-a456-426614174000";
const verifyUser = async token => token === "owner-session" ? ownerId : null;

test("Gmail OAuth connect is owner-authenticated, uses PKCE and requests only gmail.send", async () => {
  const originalFetch = globalThis.fetch;
  let inserted = null;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    assert.match(url, /\/rest\/v1\/gmail_oauth_states$/);
    assert.equal(init.method, "POST");
    inserted = JSON.parse(init.body);
    return new Response(null, { status: 201 });
  };
  try {
    const response = await handleGmailIntegrationRequest(
      new Request("https://gigo-api.example.workers.dev/api/v1/integrations/gmail/connect", {
        method: "POST", headers: { authorization: "Bearer owner-session" }
      }),
      env,
      verifyUser
    );
    assert.equal(response.status, 200);
    const payload = await response.json();
    const authorization = new URL(payload.data.authorization_url);
    assert.equal(authorization.origin, "https://accounts.google.com");
    assert.equal(authorization.searchParams.get("scope"), "https://www.googleapis.com/auth/gmail.send");
    assert.equal(authorization.searchParams.get("access_type"), "offline");
    assert.equal(authorization.searchParams.get("code_challenge_method"), "S256");
    assert.equal(authorization.searchParams.get("response_type"), "code");
    assert.equal(authorization.searchParams.get("login_hint"), "thegreatmind601@gmail.com");
    assert.ok(authorization.searchParams.get("state").length >= 40);
    assert.ok(authorization.searchParams.get("code_challenge").length >= 40);
    assert.equal(payload.data.sender, "thegreatmind601@gmail.com");
    assert.ok(inserted.state_hash);
    assert.ok(inserted.code_verifier_ciphertext);
    assert.ok(!JSON.stringify(inserted).includes(authorization.searchParams.get("code_challenge")));
    assert.ok(!JSON.stringify(payload).includes(env.GMAIL_CLIENT_SECRET));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Gmail OAuth refuses a shared workers.dev callback instead of using a domain GiGo does not own", async () => {
  const unsafeEnv = {
    ...env,
    GMAIL_REDIRECT_URI: "https://gigo-api.thegreatmind601.workers.dev/api/v1/integrations/gmail/callback"
  };
  const response = await handleGmailIntegrationRequest(
    new Request("https://gigo-api.example.workers.dev/api/v1/integrations/gmail/connect", {
      method: "POST", headers: { authorization: "Bearer owner-session" }
    }),
    unsafeEnv,
    verifyUser
  );
  assert.equal(response.status, 503);
  const payload = await response.json();
  assert.equal(payload.error.code, "GMAIL_REDIRECT_URI_INVALID");
});

test("Gmail OAuth endpoints reject requests without an authenticated owner session", async () => {
  const response = await handleGmailIntegrationRequest(
    new Request("https://gigo-api.example.workers.dev/api/v1/integrations/gmail/connect", { method: "POST" }),
    env,
    verifyUser
  );
  assert.equal(response.status, 401);
});

test("Gmail OAuth callback consumes state, validates PKCE and stores only an encrypted refresh token", async () => {
  const originalFetch = globalThis.fetch;
  let stateRecord = null;
  let connectionRecord = null;
  let exchangeBody = null;
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.pathname === "/rest/v1/gmail_oauth_states" && init.method === "POST") {
      stateRecord = JSON.parse(init.body);
      return new Response(null, { status: 201 });
    }
    if (url.pathname === "/rest/v1/gmail_oauth_states" && init.method === "PATCH") {
      assert.ok(stateRecord);
      assert.ok(url.searchParams.get("state_hash"));
      return new Response(JSON.stringify([{
        user_id: ownerId,
        code_verifier_ciphertext: stateRecord.code_verifier_ciphertext
      }]), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url.pathname === "/rest/v1/gmail_oauth_states" && init.method === "DELETE") return new Response(null, { status: 204 });
    if (url.origin === "https://oauth2.googleapis.com" && url.pathname === "/token") {
      exchangeBody = new URLSearchParams(init.body);
      assert.equal(exchangeBody.get("code"), "one-time-google-code");
      assert.ok(exchangeBody.get("code_verifier"));
      return new Response(JSON.stringify({
        refresh_token: "refresh-token-that-must-not-be-stored-in-plaintext",
        scope: "https://www.googleapis.com/auth/gmail.send"
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url.pathname === "/rest/v1/gmail_owner_connections") {
      connectionRecord = JSON.parse(init.body);
      return new Response(null, { status: 201 });
    }
    throw new Error("Unexpected fetch in Gmail OAuth callback test: " + url.toString());
  };
  try {
    const start = await handleGmailIntegrationRequest(
      new Request("https://gigo-api.example.workers.dev/api/v1/integrations/gmail/connect", {
        method: "POST", headers: { authorization: "Bearer owner-session" }
      }),
      env,
      verifyUser
    );
    const authUrl = new URL((await start.json()).data.authorization_url);
    const callback = await handleGmailIntegrationRequest(
      new Request("https://gigo-api.example.workers.dev/api/v1/integrations/gmail/callback?state=" +
        encodeURIComponent(authUrl.searchParams.get("state")) + "&code=one-time-google-code"),
      env,
      verifyUser
    );
    assert.equal(callback.status, 303);
    assert.match(callback.headers.get("location"), /gmail=connected/);
    assert.ok(exchangeBody);
    assert.equal(connectionRecord.user_id, ownerId);
    assert.equal(connectionRecord.sender_email, "thegreatmind601@gmail.com");
    assert.equal(connectionRecord.granted_scope, "https://www.googleapis.com/auth/gmail.send");
    assert.equal(connectionRecord.identity_verified, false);
    assert.ok(connectionRecord.refresh_token_ciphertext.includes("."));
    assert.ok(!connectionRecord.refresh_token_ciphertext.includes("refresh-token-that-must-not-be-stored-in-plaintext"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Gmail OAuth callback rejects a missing, expired or replayed state before token exchange", async () => {
  const originalFetch = globalThis.fetch;
  let tokenExchangeAttempted = false;
  globalThis.fetch = async input => {
    const url = String(input);
    if (url.includes("oauth2.googleapis.com/token")) tokenExchangeAttempted = true;
    return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const response = await handleGmailIntegrationRequest(
      new Request("https://gigo-api.example.workers.dev/api/v1/integrations/gmail/callback?state=invalid-state&code=not-a-real-code"),
      env,
      verifyUser
    );
    assert.equal(response.status, 400);
    assert.equal(tokenExchangeAttempted, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Gmail integration is not a general-purpose mail sender and status never returns token material", async () => {
  const source = readFileSync(new URL("../src/integrations/gmail.ts", import.meta.url), "utf8");
  const worker = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
  assert.ok(source.includes('const EXPECTED_SENDER = "thegreatmind601@gmail.com"'));
  assert.ok(source.includes('To: " + EXPECTED_SENDER'));
  assert.ok(source.includes('campaign_sending_enabled: false'));
  assert.ok(source.includes('identity_verified: false'));
  assert.ok(!source.includes("messages.list"));
  assert.ok(!source.includes("messages.get"));
  assert.ok(!source.includes("gmail.readonly"));
  assert.ok(!source.includes("mail.google.com/"));
  assert.ok(worker.includes('const isGmailOAuthCallback = url.pathname === "/api/v1/integrations/gmail/callback"'));
  assert.ok(worker.includes("&& !isGmailOAuthCallback"));
  const optionsStart = worker.indexOf('if (request.method === "OPTIONS")');
  const optionsEnd = worker.indexOf('if (origin && !allowedOrigin(origin, env) && !isGmailOAuthCallback)', optionsStart);
  const gmailDispatch = worker.indexOf("const gmailResponse = await handleGmailIntegrationRequest", optionsStart);
  assert.ok(optionsStart >= 0 && optionsEnd > optionsStart, "OPTIONS preflight branch must exist");
  assert.ok(gmailDispatch > optionsEnd, "Gmail routes must dispatch after preflight handling, not inside OPTIONS");
});

test("Gmail OAuth tables are service-role-only and use the shared quota migration", () => {
  const sql = readFileSync(new URL("../supabase/migrations/0061_gmail_owner_oauth.sql", import.meta.url), "utf8");
  const sharedQuota = readFileSync(new URL("../supabase/migrations/0060_shared_outbound_quota.sql", import.meta.url), "utf8");
  const source = readFileSync(new URL("../src/integrations/gmail.ts", import.meta.url), "utf8");
  assert.ok(sql.includes("enable row level security"));
  assert.ok(sql.includes("revoke all on public.gmail_owner_connections from public, anon, authenticated, service_role"));
  assert.ok(sql.includes("grant select, insert, update, delete on public.gmail_oauth_states, public.gmail_owner_connections to service_role"));
  assert.ok(!sql.includes("gmail_daily_send_usage"));
  assert.ok(!sql.includes("gigo_reserve_gmail_daily_send"));
  assert.ok(sharedQuota.includes("gigo_reserve_outbound_attempt"));
  assert.ok(sharedQuota.includes("Africa/Lagos"));
  assert.ok(source.includes("rpc/gigo_reserve_outbound_attempt"));
  assert.ok(source.includes("rpc/gigo_record_outbound_attempt_result"));
  assert.ok(!source.includes("gigo_reserve_gmail_daily_send"));
});

async function encryptedRefreshToken() {
  const keyBytes = Buffer.alloc(32, 7);
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "AES-GCM" }, false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode("gmail-refresh-token-for-test");
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(ownerId) },
    key,
    plaintext
  );
  const encode = value => Buffer.from(value).toString("base64").replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/g, "");
  return encode(iv) + "." + encode(new Uint8Array(encrypted));
}

test("Gmail self-test reserves the shared quota immediately before sending and finalizes acceptance", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  let reservationArgs = null;
  let finalizationArgs = null;
  const refreshCiphertext = await encryptedRefreshToken();
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.pathname === "/rest/v1/gmail_owner_connections" && init.method === undefined) {
      calls.push("connection-read");
      return new Response(JSON.stringify([{
        sender_email: "thegreatmind601@gmail.com",
        refresh_token_ciphertext: refreshCiphertext,
        granted_scope: "https://www.googleapis.com/auth/gmail.send"
      }]), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url.origin === "https://oauth2.googleapis.com" && url.pathname === "/token") {
      calls.push("token-refresh");
      return new Response(JSON.stringify({ access_token: "test-access-token" }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url.pathname === "/rest/v1/rpc/gigo_reserve_outbound_attempt") {
      calls.push("quota-reserve");
      reservationArgs = JSON.parse(init.body);
      return new Response(JSON.stringify({
        reserved: true,
        attempt_id: "223e4567-e89b-42d3-a456-426614174001",
        daily_attempt_limit: 10,
        attempts_remaining: 9
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url.origin === "https://gmail.googleapis.com" && url.pathname.endsWith("/messages/send")) {
      calls.push("gmail-send");
      return new Response(JSON.stringify({ id: "gmail-test-message-id" }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url.pathname === "/rest/v1/rpc/gigo_record_outbound_attempt_result") {
      calls.push("quota-finalize");
      finalizationArgs = JSON.parse(init.body);
      return new Response("true", { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url.pathname === "/rest/v1/gmail_owner_connections" && init.method === "PATCH") {
      calls.push("connection-audit");
      return new Response(null, { status: 204 });
    }
    throw new Error("Unexpected fetch in Gmail shared-quota test: " + url.toString());
  };
  try {
    const response = await handleGmailIntegrationRequest(
      new Request("https://gigo-api.example.workers.dev/api/v1/integrations/gmail/test-send", {
        method: "POST", headers: { authorization: "Bearer owner-session" }
      }),
      env,
      verifyUser
    );
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.data.daily_limit, 10);
    assert.deepEqual(reservationArgs, { p_owner_id: ownerId, p_provider: "gmail" });
    assert.deepEqual(finalizationArgs, {
      p_attempt_id: "223e4567-e89b-42d3-a456-426614174001",
      p_outcome: "accepted",
      p_provider_message_id: "gmail-test-message-id",
      p_error_code: null
    });
    assert.deepEqual(calls, ["connection-read", "token-refresh", "quota-reserve", "gmail-send", "quota-finalize", "connection-audit"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Gmail network ambiguity is finalized as unknown and never retried automatically", async () => {
  const originalFetch = globalThis.fetch;
  let finalizationArgs = null;
  const refreshCiphertext = await encryptedRefreshToken();
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.pathname === "/rest/v1/gmail_owner_connections" && init.method === undefined) {
      return new Response(JSON.stringify([{
        sender_email: "thegreatmind601@gmail.com",
        refresh_token_ciphertext: refreshCiphertext,
        granted_scope: "https://www.googleapis.com/auth/gmail.send"
      }]), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url.origin === "https://oauth2.googleapis.com" && url.pathname === "/token") {
      return new Response(JSON.stringify({ access_token: "test-access-token" }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url.pathname === "/rest/v1/rpc/gigo_reserve_outbound_attempt") {
      return new Response(JSON.stringify({ attempt_id: "223e4567-e89b-42d3-a456-426614174001", daily_attempt_limit: 10 }), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (url.origin === "https://gmail.googleapis.com" && url.pathname.endsWith("/messages/send")) {
      throw new Error("network disconnected after request");
    }
    if (url.pathname === "/rest/v1/rpc/gigo_record_outbound_attempt_result") {
      finalizationArgs = JSON.parse(init.body);
      return new Response("true", { status: 200, headers: { "content-type": "application/json" } });
    }
    throw new Error("Unexpected fetch in Gmail unknown-outcome test: " + url.toString());
  };
  try {
    const response = await handleGmailIntegrationRequest(
      new Request("https://gigo-api.example.workers.dev/api/v1/integrations/gmail/test-send", {
        method: "POST", headers: { authorization: "Bearer owner-session" }
      }),
      env,
      verifyUser
    );
    assert.equal(response.status, 502);
    const payload = await response.json();
    assert.equal(payload.error.code, "GMAIL_OUTCOME_UNKNOWN");
    assert.equal(finalizationArgs.p_outcome, "unknown");
    assert.equal(finalizationArgs.p_error_code, "GMAIL_NETWORK_OUTCOME_UNKNOWN");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
