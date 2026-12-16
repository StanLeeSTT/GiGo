import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(new URL("../supabase/migrations/0059_targeted_provider_health_quota.sql", import.meta.url), "utf8");
const worker = await readFile(new URL("../scripts/collection-batch-worker.mjs", import.meta.url), "utf8");
const workflow = await readFile(new URL("../.github/workflows/provider-targeted-health.yml", import.meta.url), "utf8");

test("targeted health reservation is service-role-only and Decodo-only", () => {
  assert.match(migration, /provider_row\.provider_key <> 'decodo'/);
  assert.match(migration, /security invoker/i);
  assert.doesNotMatch(migration, /security definer/i);
  assert.match(migration, /policy_row\.enabled/);
  assert.match(migration, /requests_reserved \+ 1 <= policy_row\.monthly_request_limit/);
  assert.match(migration, /revoke all on function public\.gigo_reserve_collection_provider_health_usage\(uuid\) from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.gigo_reserve_collection_provider_health_usage\(uuid\) to service_role/i);
});

test("manual workflow invokes only the strict targeted provider mode and has no collection dispatch", () => {
  assert.match(workflow, /workflow_dispatch/);
  assert.match(workflow, /--health-check-providers=apify,decodo/);
  assert.doesNotMatch(workflow, /YOUTUBE_DATA_API_KEY|SEARXNG|GITHUB_COLLECTION_DISPATCH_TOKEN/);
  assert.match(worker, /runTargetedProviderHealthCheck/);
});
