import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../public/research.html", import.meta.url), "utf8");
const client = readFileSync(new URL("../public/research.js", import.meta.url), "utf8");

test("Research workspace exposes owner-controlled safe collection and run inspection", () => {
  for (const id of ["collection-engine","collection-form","collection-provider","collection-run-list","collection-item-list","collection-provider-registration"]) {
    assert.ok(page.includes('id="'+id+'"'), "missing collection UI element: "+id);
  }
  for (const endpoint of ["/api/v1/collection/providers","/api/v1/collection/providers/register","/api/v1/collection/plan","/api/v1/collection/runs","/api/v1/collection/items"]) {
    assert.ok(client.includes(endpoint), "missing collection API call: "+endpoint);
  }
  assert.ok(client.includes("public_page_metadata"));
  assert.ok(page.includes('data-register-collection-provider="gigo_safe_http_batch"'));
  assert.ok(page.includes('data-register-collection-provider="decodo"'));
  assert.ok(page.includes('data-register-collection-provider="apify"'));
  assert.ok(client.includes("data-register-collection-provider"));
  assert.ok(client.includes("safeHttps(url)"));
  assert.ok(client.includes("data-collection-cancel"));
  assert.ok(client.includes("data-collection-view"));
});

test("collection UI presents provider health and dispatch outcomes honestly", () => {
  assert.ok(client.includes('row.status==="healthy"'));
  assert.ok(client.includes('created?.dispatch_status==="not_configured"'));
  assert.ok(client.includes('created?.dispatch_status==="failed"'));
  assert.ok(client.includes("run remains queued"));
  assert.ok(client.includes("esc(JSON.stringify(record,null,2))"));
});

const partnersPage = readFileSync(new URL("../public/partners.html", import.meta.url), "utf8");
const partnersClient = readFileSync(new URL("../public/partners.js", import.meta.url), "utf8");
const settingsPage = readFileSync(new URL("../public/settings.html", import.meta.url), "utf8");
const settingsClient = readFileSync(new URL("../public/settings.js", import.meta.url), "utf8");

test("Partner Studio exposes verified YouTube discovery review and owner-triggered import", () => {
  assert.ok(partnersPage.includes('id="creator-discovery-review"'));
  assert.ok(partnersPage.includes('id="discovered-creators"'));
  assert.ok(partnersClient.includes("/api/v1/collection/items"));
  assert.ok(partnersClient.includes("/partner-candidate"));
  assert.ok(partnersClient.includes('item.source_platform==="youtube"'));
  assert.ok(partnersClient.includes('item.access_method==="youtube_data_api_v3"'));
  assert.ok(partnersClient.includes("Import to Partner Studio"));
  assert.ok(partnersClient.includes("does not contact the creator") || partnersPage.includes("does not contact the creator"));
});

test("Settings exposes owner-controlled Decodo and Apify quota limits", () => {
  for (const id of ["decodo-monthly-limit","decodo-enabled","apify-monthly-limit","apify-run-cap","apify-enabled"]) {
    assert.ok(settingsPage.includes('id="'+id+'"'), "missing quota control "+id);
  }
  assert.ok(settingsClient.includes("/api/v1/collection/quotas"));
  assert.ok(settingsClient.includes("max_cost_per_run_usd"));
  assert.ok(settingsClient.includes("monthly_request_limit"));
});
