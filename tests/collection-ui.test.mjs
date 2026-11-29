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
