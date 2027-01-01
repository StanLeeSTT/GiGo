import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const script = readFileSync(new URL("../public/analytics.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../public/analytics.html", import.meta.url), "utf8");

test("Analytics dashboard includes the full saved-workflow snapshot", () => {
  for (const path of [
    "/api/v1/projects","/api/v1/tasks","/api/v1/research/runs","/api/v1/partners",
    "/api/v1/leads","/api/v1/offers","/api/v1/outreach/campaigns",
    "/api/v1/marketing/assets","/api/v1/creative/briefs","/api/v1/customers/cases","/api/v1/operations/events"
  ]) assert.ok(script.includes(path), "missing analytics source: " + path);
  for (const label of ["Marketing drafts","Creative briefs","Support cases","Approved campaigns"]) assert.ok(script.includes(label));
  assert.ok(script.includes("Promise.allSettled"));
  assert.ok(page.includes('id="analytics-operations-chart"'));
  assert.ok(page.includes('id="analytics-recent-events"'));
  assert.ok(script.includes("renderOperationsActivity"));
});

test("Analytics page does not promise unsupported financial reporting", () => {
  assert.ok(page.includes("Review saved business records, workflow status and operating activity."));
  assert.ok(page.includes("They are not revenue, profit, conversion, cost or ROI metrics."));
  assert.ok(page.includes("cannot execute payments"));
});

test("Analytics exposes an explicit owner-authenticated Whop API verification action", () => {
  assert.ok(page.includes('id="whop-verify-button"'));
  assert.ok(page.includes('id="whop-verify-status"'));
  assert.ok(script.includes('api.request("/api/v1/integrations/whop/verify")'));
  assert.ok(script.includes("account_id_matches"));
  assert.ok(script.includes("missing_management_settings"));
  assert.ok(script.includes("does not enable unsupported or financial actions"));
  assert.ok(script.includes("whop.com/blog/how-to-use-the-whop-api"));
});

test("Analytics exposes authenticated Whop webhook registration and delivery diagnostics", () => {
  assert.ok(page.includes('id="whop-webhook-refresh"'));
  assert.ok(page.includes('id="whop-webhook-list"'));
  assert.ok(page.includes('id="whop-webhook-deliveries"'));
  assert.ok(script.includes('/api/v1/integrations/whop/manage/webhooks'));
  assert.ok(script.includes('account_id_matches_configured_account'));
  assert.ok(script.includes('data-whop-deliveries'));
  assert.ok(script.includes('No payment.succeeded delivery records returned'));
});
