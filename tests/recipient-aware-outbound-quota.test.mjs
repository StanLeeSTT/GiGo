import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/0062_recipient_aware_outbound_quota.sql", import.meta.url), "utf8");
const quotaDocs = await readFile(new URL("../docs/SHARED_OUTBOUND_QUOTA.md", import.meta.url), "utf8");

test("quota reservation counts recipient delivery attempts rather than one API request", () => {
  assert.match(migration, /recipient_count integer not null default 1/);
  assert.match(migration, /p_recipient_count integer/);
  assert.match(migration, /attempted_count = attempted_count \+ p_recipient_count/);
  assert.match(migration, /attempted_count \+ p_recipient_count <= policy_row\.daily_attempt_limit/);
  assert.match(migration, /OUTBOUND_RECIPIENT_COUNT_INVALID/);
  assert.match(migration, /recipient_count', p_recipient_count/);
});

test("one-recipient Gmail calls remain compatible while campaign batches pass exact counts", () => {
  assert.match(migration, /drop function if exists public\.gigo_reserve_outbound_attempt\(uuid, text\)/);
  assert.match(migration, /create or replace function public\.gigo_reserve_outbound_attempt\([\s\S]*?p_recipient_count integer[\s\S]*?security invoker/);
  assert.match(migration, /create or replace function public\.gigo_reserve_outbound_attempt\([\s\S]*?p_provider text\)[\s\S]*?select public\.gigo_reserve_outbound_attempt\(p_owner_id, p_provider, 1\)/);
  assert.match(migration, /grant execute on function public\.gigo_reserve_outbound_attempt\(uuid, text, integer\) to service_role/);
  assert.match(migration, /grant execute on function public\.gigo_reserve_outbound_attempt\(uuid, text\) to service_role/);
});

test("a batch larger than the daily remaining allowance is rejected atomically", () => {
  assert.match(migration, /attempted_count \+ p_recipient_count <= policy_row\.daily_attempt_limit/);
  assert.match(migration, /OUTBOUND_DAILY_LIMIT_REACHED/);
  assert.match(quotaDocs, /reserve the exact number of eligible recipients/);
  assert.match(quotaDocs, /A batch that exceeds the remaining budget is rejected in full/);
});
