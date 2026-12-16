import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const migration = await readFile(new URL("../supabase/migrations/0015_collection_provider_health.sql", import.meta.url), "utf8");
const externalMigration = await readFile(new URL("../supabase/migrations/0050_external_collection_provider_health.sql", import.meta.url), "utf8");
const creatorMigration = await readFile(new URL("../supabase/migrations/0057_creator_discovery_provider_health.sql", import.meta.url), "utf8");
const searxngMigration = await readFile(new URL("../supabase/migrations/0058_ephemeral_searxng_provider_health.sql", import.meta.url), "utf8");
const store = await readFile(new URL("../src/collection/store.ts", import.meta.url), "utf8");
const worker = await readFile(new URL("../scripts/collection-batch-worker.mjs", import.meta.url), "utf8");
test("health RPCs are service-role only and require fixed check version", () => {
  assert.match(migration, /gigo_collection_worker_health/);
  assert.match(migration, /revoke all on function public\.gigo_collection_worker_health\(\) from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.gigo_collection_worker_health\(\) to service_role/i);
  assert.match(migration, /p_check_version is distinct from 'safe-http-batch-v1'/i);
  assert.match(migration, /grant execute on function public\.gigo_set_collection_provider_health\(uuid, text\) to service_role/i);
});
test("store exposes health verification and provider promotion", () => {
  assert.match(store, /healthCheck\(\): Promise<string>/);
  assert.match(store, /promoteProviderHealth\(providerId: string, checkVersion: string\): Promise<boolean>/);
  assert.match(store, /gigo_set_collection_provider_health/);
});
test("health mode is a separate zero-claim operation", () => {
  assert.match(worker, /--health-check/);
  assert.match(worker, /runHealthCheck/);
  assert.match(worker, /jobs_claimed: 0/);
  assert.match(worker, /safeHttpsGet\("https:\/\/example\.com\/robots\.txt"/);
  assert.match(worker, /egress_probe: "passed"/);
});


test("external provider health promotion is restricted to the exact Apify and Decodo configurations", () => {
  assert.match(externalMigration, /p_check_version = 'apify-web-scraper-v1'/);
  assert.match(externalMigration, /p_check_version = 'decodo-web-data-api-v1'/);
  assert.match(externalMigration, /credential_ref":"APIFY_API_TOKEN"/);
  assert.match(externalMigration, /credential_ref":"DECODO_API_KEY"/);
  assert.match(externalMigration, /revoke all on function public\.gigo_set_collection_provider_health\(uuid, text\) from public, anon, authenticated/i);
  assert.match(externalMigration, /grant execute on function public\.gigo_set_collection_provider_health\(uuid, text\) to service_role/i);
});


test("creator discovery health promotion is restricted to SearXNG and official YouTube configurations", () => {
  assert.match(creatorMigration, /p_check_version = 'searxng-json-v1'/);
  assert.match(creatorMigration, /p_check_version = 'youtube-data-api-v1'/);
  assert.match(creatorMigration, /credential_ref":"SEARXNG_BASE_URL"/);
  assert.match(creatorMigration, /credential_ref":"YOUTUBE_DATA_API_KEY"/);
  assert.match(creatorMigration, /grant execute on function public\.gigo_set_collection_provider_health\(uuid, text\) to service_role/i);
});


test("SearXNG provider health is tied to the private ephemeral runner contract", () => {
  assert.match(searxngMigration, /network_policy":"runner_loopback_http"/);
  assert.match(searxngMigration, /access_mode='self_hosted'/);
  assert.match(worker, /http:\/\/127\.0\.0\.1:8888/);
  assert.equal(worker.includes("SEARXNG_BASE_URL"), false);
  assert.equal(worker.includes("SEARXNG_API_TOKEN"), false);
});


test("targeted Apify/Decodo health mode excludes all unrelated providers and reserves Decodo quota first", () => {
  assert.match(worker, /runTargetedProviderHealthCheck\(providerKeys = \["apify", "decodo"\]\)/);
  assert.match(worker, /store\.reserveProviderHealthUsage\(provider\.id\)/);
  assert.match(worker, /await verifyDecodoCredential\(credential\)/);
  assert.match(worker, /await verifyApifyCredential\(credential\)/);
  assert.match(worker, /collection_jobs_claimed: 0/);
  assert.match(worker, /health_check: complete \? "passed" : "incomplete"/);
  assert.doesNotMatch(worker.slice(worker.indexOf("export async function runTargetedProviderHealthCheck"), worker.indexOf("export async function runHealthCheck")), /youtube_data_api|searxng|safeHttpsGet|runCollectionWorkerBatch/);
});
