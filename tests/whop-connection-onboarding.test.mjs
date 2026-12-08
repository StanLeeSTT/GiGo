import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source=readFileSync(new URL("../src/index.ts",import.meta.url),"utf8");
const page=readFileSync(new URL("../public/analytics.html",import.meta.url),"utf8");
const client=readFileSync(new URL("../public/analytics.js",import.meta.url),"utf8");
const guide=readFileSync(new URL("../docs/WHOP_SETUP.md",import.meta.url),"utf8");

test("Whop status endpoint reports configuration without returning secret values",()=>{
 const start=source.indexOf('if (url.pathname === "/api/v1/integrations/whop/status")');
 const end=source.indexOf('if (url.pathname === "/api/v1/whop/sales")',start);
 const route=source.slice(start,end);
 const workerConfig=readFileSync(new URL("../wrangler.toml",import.meta.url),"utf8");
 assert.ok(start>=0&&end>start);
 for(const value of ["WHOP_WEBHOOK_SECRET","WHOP_OWNER_USER_ID","WHOP_ACCOUNT_ID","missing_settings","webhook_endpoint","api_key_configured","management_configured","missing_management_settings","payout_access: false"])assert.ok(route.includes(value),value);
 assert.match(workerConfig,/^keep_vars\\s*=\\s*true\\s*$/m,"Dashboard-managed Worker variables must survive Wrangler deployments.");
 assert.ok(route.includes('if (!ownerIdValid) missingManagement.push("WHOP_OWNER_USER_ID")'));
 assert.ok(route.includes('if (!accountIdValid) missingManagement.push("WHOP_ACCOUNT_ID")'));
 assert.ok(route.includes('if (!(env.WHOP_API_KEY ?? "").trim()) missingManagement.push("WHOP_API_KEY")'));
 assert.doesNotMatch(route,/return json\(\{[^}]*WHOP_WEBHOOK_SECRET:/s);
});

test("Analytics explains the missing Whop setup and exact webhook endpoint",()=>{
 assert.ok(page.includes('id="whop-setup-guide"'));
 assert.ok(client.includes("/api/v1/integrations/whop/status"));
 assert.ok(client.includes("setup.missing_settings"));
 assert.ok(guide.includes("WHOP_WEBHOOK_SECRET"));
 assert.ok(guide.includes("WHOP_OWNER_USER_ID"));
 assert.ok(guide.includes("WHOP_ACCOUNT_ID"));
 assert.ok(guide.includes("/api/v1/webhooks/whop"));
 assert.ok(guide.includes("payment.succeeded"));
 assert.ok(guide.includes("payouts"));
});

test("Whop management routes require the owner session and the server-side API key",()=>{
 assert.ok(source.includes('url.pathname === "/api/v1/integrations/whop/verify"'));
 assert.ok(source.includes('url.pathname.startsWith("/api/v1/integrations/whop/manage/")'));
 assert.ok(source.includes("WHOP_OWNER_USER_ID"));
 assert.ok(source.includes("handleWhopManagementRequest"));
 assert.ok(source.includes("WHOP_API_KEY"));
});

test("Analytics checks the live Whop API connection without exposing the API key",()=>{
 assert.ok(client.includes("/api/v1/integrations/whop/verify"));
 assert.ok(client.includes("setup.management_configured"));
 assert.ok(guide.includes("WHOP_API_KEY"));
 assert.ok(guide.includes("Idempotency-Key"));
});
