import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const settings = readFileSync(new URL("../public/settings.js", import.meta.url), "utf8");
const shared = readFileSync(new URL("../public/shared.js", import.meta.url), "utf8");
const worker = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/0037_durable_autonomy_governance.sql", import.meta.url), "utf8");

test("Settings consumes the already-unwrapped assistant readiness payload", () => {
  assert.match(shared, /return p\.data;/);
  assert.match(settings, /const data=result\|\|\{\},summary=data\.capability_summary\|\|\{\},readiness=data\.readiness\|\|\{\};/);
  assert.doesNotMatch(settings, /const data=result\.data\|\|\{\}/);
});

test("Settings consumes already-unwrapped collection quota policies and usage", () => {
  assert.match(settings, /Array\.isArray\(data\.policies\)\?data\.policies:\[\]/);
  assert.match(settings, /Array\.isArray\(data\.usage\)\?data\.usage:\[\]/);
  assert.doesNotMatch(settings, /data\.data\?\.(policies|usage)/);
});

test("protected autonomy audit and approval reads verify the owner then use owner-filtered service-role reads", () => {
  const start = worker.indexOf('if (url.pathname === "/api/v1/autonomy/audit"');
  const end = worker.indexOf('if (url.pathname === "/api/v1/settings/message-signature")', start);
  const route = worker.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(route, /verifiedUserId\(token, env\)/);
  assert.match(route, /ownerRows\(env, "autonomy_audit_events"[^\n]+userId/);
  assert.match(route, /ownerRows\(env, "autonomy_approvals"[^\n]+userId/);
  assert.doesNotMatch(route, /fetch\(new URL\("\/rest\/v1\/autonomy_(audit_events|approvals)/);
  assert.match(worker, /async function ownerRows\([\s\S]+user_id: "eq\." \+ userId/);
});

test("migration 0037 keeps audit and approval tables unavailable to authenticated direct reads", () => {
  assert.match(migration, /revoke all on public\.autonomy_audit_events from public, anon, authenticated, service_role/);
  assert.match(migration, /grant select, insert on public\.autonomy_audit_events to service_role/);
});
