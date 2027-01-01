import test from "node:test";
import assert from "node:assert/strict";
import { buildIntegrationReadiness } from "../src/assistant/readiness.ts";
import { readFileSync } from "node:fs";

const runtime = readFileSync(new URL("../src/assistant/runtime.ts", import.meta.url), "utf8");
const registry = readFileSync(new URL("../src/assistant/registry.ts", import.meta.url), "utf8");
const autonomy = readFileSync(new URL("../src/assistant/autonomy.ts", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
const settings = readFileSync(new URL("../public/settings.html", import.meta.url), "utf8");
const settingsClient = readFileSync(new URL("../public/settings.js", import.meta.url), "utf8");

test("readiness distinguishes configured credentials from live verification", () => {
  const result = buildIntegrationReadiness({
    SUPABASE_SECRET_KEY: "secret-test-value",
    WHOP_API_KEY: "whop-test-value",
    WHOP_WEBHOOK_SECRET: "webhook-test-value",
    WHOP_OWNER_USER_ID: "00000000-0000-4000-8000-000000000001",
    WHOP_ACCOUNT_ID: "biz_test_1234",
    TELEGRAM_BOT_TOKEN: "telegram-test-value",
    TELEGRAM_WEBHOOK_SECRET: "telegram-secret",
    BREVO_API_KEY: "brevo-test-value",
    BREVO_SENDER_EMAIL: "partners@example.com",
    ALLOWED_ORIGINS: "https://gigo.example"
  }, true);
  const whop = result.integrations.find(item => item.id === "whop_management");
  const scheduler = result.integrations.find(item => item.id === "scheduler");
  const brevo = result.integrations.find(item => item.id === "brevo_account");
  assert.equal(whop.status, "configured");
  assert.equal(whop.verification, "not_checked");
  assert.equal(scheduler.status, "credentials_present");
  assert.equal(scheduler.verification, "runtime_unverified");
  assert.equal(brevo.status, "credentials_present");
  assert.equal(brevo.verification, "not_checked");
  assert.equal(result.configuration_only, true);
  const serialized = JSON.stringify(result);
  for (const secret of ["secret-test-value","whop-test-value","webhook-test-value","telegram-test-value","telegram-secret","brevo-test-value"]) {
    assert.equal(serialized.includes(secret), false);
  }
});

test("readiness keeps outbound actions disabled and financial execution hard-denied", () => {
  const result = buildIntegrationReadiness({}, false);
  assert.equal(result.integrations.find(item => item.id === "outbound_delivery").status, "disabled");
  assert.equal(result.integrations.find(item => item.id === "financial_execution").status, "hard_denied");
  assert.equal(result.integrations.find(item => item.id === "whop_management").status, "incomplete");
});

test("integration readiness is a registered, read-only assistant capability", () => {
  assert.match(runtime, /name: "integrations_readiness"/);
  assert.match(runtime, /buildIntegrationReadiness\(env, aiProviderPoolConfigured\)/);
  assert.match(registry, /id:"integrations\.readiness"/);
  assert.match(autonomy, /integrations_readiness: "observe"/);
});

test("readiness API is owner-authenticated and exposes capability/module summaries without secrets", () => {
  assert.match(worker, /url\.pathname === "\/api\/v1\/assistant\/readiness"/);
  assert.match(worker, /handleAssistantReadiness/);
  assert.match(worker, /verifiedUserId\(token, env\)/);
  assert.match(worker, /capability_summary: capabilities\.summary/);
  assert.match(worker, /registered_adapters: listRegisteredCollectionAdapters\(\)/);
  assert.match(worker, /provider_statuses: collectionProviderRows/);
  assert.match(worker, /\/api\/v1\/integrations\/brevo\/verify/);
  assert.match(worker, /\/api\/v1\/integrations\/telegram\/health/);
});

test("Settings displays integration readiness and module capability counts", () => {
  assert.match(settings, /id="readiness-integrations"/);
  assert.match(settings, /id="readiness-modules"/);
  assert.match(settings, /id="collection-provider-statuses"/);
  assert.match(settings, /id="brevo-verify"/);
  assert.match(settings, /id="telegram-health-check"/);
  assert.match(settingsClient, /\/api\/v1\/assistant\/readiness/);
  assert.match(settingsClient, /Configuration is not live verification/i);
  assert.match(settingsClient, /\/api\/v1\/integrations\/brevo\/verify/);
  assert.match(settingsClient, /\/api\/v1\/integrations\/telegram\/health/);
  assert.match(settingsClient, /provider_statuses/);
  assert.ok(settingsClient.indexOf("const api=window.GIGO_API") < settingsClient.indexOf('api.request("/api/v1/assistant/readiness")'));
});
