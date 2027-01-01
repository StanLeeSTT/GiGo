import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/0060_shared_outbound_quota.sql", import.meta.url), "utf8");
const readiness = await readFile(new URL("../docs/SHARED_OUTBOUND_QUOTA.md", import.meta.url), "utf8");

test("shared quota is provider-neutral, Africa/Lagos based, and hard bounded at 30", () => {
  assert.match(migration, /check \(daily_attempt_limit in \(10, 15, 20, 30\)\)/);
  assert.match(migration, /check \(attempted_count between 0 and 30\)/);
  assert.match(migration, /Africa\/Lagos/);
  assert.match(migration, /p_provider is null or p_provider not in \('gmail', 'brevo', 'resend'\)/);
  assert.match(migration, /OUTBOUND_DAILY_LIMIT_REACHED/);
  assert.match(migration, /recipient_count integer not null default 1 check \(recipient_count between 1 and 30\)/);
  assert.match(migration, /attempted_count = attempted_count \+ p_recipient_count/);
  assert.match(migration, /attempted_count \+ p_recipient_count <= policy_row\.daily_attempt_limit/);
});

test("new policy is paused and starts at ten; increases follow the staged ramp", () => {
  assert.match(migration, /daily_attempt_limit integer not null default 10/);
  assert.match(migration, /globally_paused boolean not null default true/);
  assert.match(migration, /OUTBOUND_DAILY_LIMIT_RAMP_REQUIRED/);
  assert.match(migration, /when 10 then 15 when 15 then 20 when 20 then 30/);
  assert.match(migration, /next_limit <> \(case current_policy\.daily_attempt_limit/);
});

test("functions use invoker rights and owner policy is protected by RLS", () => {
  assert.equal((migration.match(/security invoker/gi) ?? []).length, 4);
  assert.match(migration, /create or replace function private\.gigo_set_outbound_send_policy/);
  assert.match(migration, /create or replace function public\.gigo_set_outbound_send_policy[\s\S]*?security invoker/);
  assert.match(migration, /create or replace function private\.gigo_set_outbound_send_policy[\s\S]*?security definer/);
  assert.match(migration, /owner_id uuid := auth\.uid\(\)/);
  assert.match(migration, /revoke all on function private\.gigo_set_outbound_send_policy\(integer, boolean\) from public, anon, authenticated, service_role/);
  assert.doesNotMatch(migration, /create or replace function public\.gigo_set_outbound_send_policy[\s\S]*?security definer/);
  assert.match(migration, /owner_outbound_send_policy_read/);
  assert.doesNotMatch(migration, /owner_outbound_send_policy_insert|owner_outbound_send_policy_update/);
  assert.match(migration, /grant select on public\.owner_outbound_send_policy to authenticated/);
  assert.doesNotMatch(migration, /grant (?:select, )?insert, update on public\.owner_outbound_send_policy to authenticated/);
});

test("table privileges are explicitly narrowed before service-role grants", () => {
  assert.equal((migration.match(/revoke all on public\./g) ?? []).length, 3);
  assert.match(migration, /grant select, insert, update on public\.outbound_daily_usage to service_role/);
  assert.match(migration, /grant select, insert, update on public\.outbound_send_attempts to service_role/);
});

test("only the trusted service role can reserve or finalize provider attempts", () => {
  assert.match(migration, /revoke all on function public\.gigo_reserve_outbound_attempt\(uuid, text, integer\) from public, anon, authenticated, service_role/i);
  assert.match(migration, /grant execute on function public\.gigo_reserve_outbound_attempt\(uuid, text, integer\) to service_role/i);
  assert.match(migration, /revoke all on function public\.gigo_reserve_outbound_attempt\(uuid, text\) from public, anon, authenticated, service_role/i);
  assert.match(migration, /grant execute on function public\.gigo_reserve_outbound_attempt\(uuid, text\) to service_role/i);
  assert.match(migration, /select public\.gigo_reserve_outbound_attempt\(p_owner_id, p_provider, 1\)/);
  assert.match(migration, /revoke all on function public\.gigo_record_outbound_attempt_result\(uuid, text, text, text\) from public, anon, authenticated, service_role/i);
  assert.match(migration, /grant execute on function public\.gigo_record_outbound_attempt_result\(uuid, text, text, text\) to service_role/i);
});

test("claiming a queued message is not the quota reservation; provider attempts are", () => {
  assert.match(migration, /reserved immediately before external I\/O/);
  assert.ok(readiness.includes("Claiming or leasing an outbox message does not consume the quota"));
  assert.match(readiness, /Never retry an .unknown. result automatically/);
});

test("failed and uncertain provider outcomes never refund the shared attempt", () => {
  assert.match(migration, /Quota is intentionally never refunded/);
  assert.ok(readiness.includes("Each recipient delivery attempt counts, including confirmed rejection and uncertain network/server outcomes"));
  assert.match(readiness, /10 -> 15 -> 20 -> 30/);
});
