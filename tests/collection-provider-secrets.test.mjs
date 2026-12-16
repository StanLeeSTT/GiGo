import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const batchWorkflow = readFileSync(new URL("../.github/workflows/collection-batch.yml", import.meta.url), "utf8");
const healthWorkflow = readFileSync(new URL("../.github/workflows/collection-provider-health.yml", import.meta.url), "utf8");

test("trusted batch runner receives only configured provider secrets", () => {
  assert.match(batchWorkflow, /workflow_dispatch:/);
  assert.ok(batchWorkflow.includes('schedule:'));
  assert.ok(batchWorkflow.includes('cron: "*/5 * * * *"'));
  assert.ok(batchWorkflow.includes("github.ref == 'refs/heads/main'"));
  assert.ok(batchWorkflow.includes("github.ref == 'refs/heads/feat/evidence-backed-creator-discovery-v1'"));
  assert.ok(batchWorkflow.includes("ref: ${{ github.ref }}"));
  for (const secret of ["SUPABASE_URL", "SUPABASE_SECRET_KEY", "APIFY_API_TOKEN", "DECODO_API_KEY", "YOUTUBE_DATA_API_KEY"]) {
    assert.ok(batchWorkflow.includes("secrets." + secret), secret + " must be passed to the runner");
  }
  assert.equal(batchWorkflow.includes("GITHUB_COLLECTION_DISPATCH_TOKEN"), false);
  assert.ok(batchWorkflow.includes("vars.GIGO_COLLECTION_WORKER_ENABLED == 'true'"));
  assert.ok(batchWorkflow.includes("timeout-minutes: 10"));
  assert.ok(batchWorkflow.includes("127.0.0.1:8888"));
  assert.ok(batchWorkflow.includes("docker rm --force gigo-searxng"));
  assert.equal((batchWorkflow.match(/YOUTUBE_DATA_API_KEY:/g) ?? []).length, 1);
});

test("provider health workflow supports the reviewed discovery branch and optional credentials", () => {
  assert.ok(healthWorkflow.includes("github.ref == 'refs/heads/feat/universal-collection-engine'"));
  assert.ok(healthWorkflow.includes("github.ref == 'refs/heads/feat/evidence-backed-creator-discovery-v1'"));
  assert.ok(healthWorkflow.includes("github.ref == 'refs/heads/main'"));
  assert.ok(healthWorkflow.includes("github.ref == 'refs/heads/feat/ephemeral-searxng-runner'"));
  assert.ok(healthWorkflow.includes("docker rm --force gigo-searxng"));
  assert.ok(healthWorkflow.includes("ref: ${{ github.ref }}"));
  for (const secret of ["SUPABASE_URL", "SUPABASE_SECRET_KEY", "APIFY_API_TOKEN", "DECODO_API_KEY", "YOUTUBE_DATA_API_KEY"]) {
    assert.ok(healthWorkflow.includes("secrets." + secret), secret + " must be passed to the health check");
  }
  assert.ok(healthWorkflow.includes("node scripts/collection-batch-worker.mjs --health-check"));
  assert.equal(healthWorkflow.includes("SEARXNG_BASE_URL"), false);
  assert.equal(healthWorkflow.includes("SEARXNG_API_TOKEN"), false);
});
