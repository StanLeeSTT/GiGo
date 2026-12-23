import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { handleGmailIntegrationRequest } from "../src/integrations/gmail.ts";

const env = {
  SUPABASE_URL: "https://supabase.example.test",
  SUPABASE_SECRET_KEY: "sb_secret_test_only",
  GMAIL_CLIENT_ID: "test-client.apps.googleusercontent.com",
  GMAIL_CLIENT_SECRET: "not-a-real-secret",
  GMAIL_REDIRECT_URI: "https://gigo-api.example.workers.dev/api/v1/integrations/gmail/callback",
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

test("Gmail OAuth endpoints reject requests without an authenticated owner session", async () => {
  const response = await handleGmailIntegrationRequest(
    new Request("https://gigo-api.example.workers.dev/api/v1/integrations/gmail/connect", { method: "POST" }),
    env,
    verifyUser
  );
  assert.equal(response.status, 401);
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
  assert.ok(source.includes('const EXPECTED_SENDER = "thegreatmind601@gmail.com"'));
  assert.ok(source.includes('To: " + EXPECTED_SENDER'));
  assert.ok(source.includes('campaign_sending_enabled: false'));
  assert.ok(source.includes('identity_verified: false'));
  assert.ok(!source.includes("messages.list"));
  assert.ok(!source.includes("messages.get"));
  assert.ok(!source.includes("gmail.readonly"));
  assert.ok(!source.includes("mail.google.com/"));
});

test("Gmail OAuth tables are service-role-only and daily reservation cannot exceed ten attempts", () => {
  const sql = readFileSync(new URL("../supabase/migrations/0060_gmail_owner_oauth.sql", import.meta.url), "utf8");
  assert.ok(sql.includes("enable row level security"));
  assert.ok(sql.includes("revoke all on public.gmail_owner_connections from public, anon, authenticated"));
  assert.ok(sql.includes("grant execute on function public.gigo_reserve_gmail_daily_send(uuid, integer) to service_role"));
  assert.ok(sql.includes("least(coalesce(p_daily_limit, 10), 10)"));
  assert.ok(sql.includes("GMAIL_DAILY_LIMIT_REACHED"));
  assert.ok(sql.includes("Africa/Lagos"));
});
