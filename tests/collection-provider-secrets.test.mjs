import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const batchWorkflow = readFileSync(new URL("../.github/workflows/collection-batch.yml", import.meta.url), "utf8");
const healthWorkflow = readFileSync(new URL("../.github/workflows/collection-provider-health.yml", import.meta.url), "utf8");

test("Apify and Decodo credentials are passed only to the trusted batch runner", () => {
  assert.match(batchWorkflow, /workflow_dispatch:/);
  assert.ok(batchWorkflow.includes('schedule:'));
  assert.ok(batchWorkflow.includes('cron: "*/5 * * * *"'));
  assert.ok(batchWorkflow.includes("github.ref == 'refs/heads/main'"));
  assert.ok(batchWorkflow.includes("ref: ${{ github.ref }}"));
  assert.match(batchWorkflow, /github\.ref == 'refs\/heads\/feat\/universal-collection-engine'/);
  assert.match(batchWorkflow, /APIFY_API_TOKEN:\s*\$\{\{\s*secrets\.APIFY_API_TOKEN\s*\}\}/);
  assert.match(batchWorkflow, /DECODO_API_KEY:\s*\$\{\{\s*secrets\.DECODO_API_KEY\s*\}\}/);
  assert.match(batchWorkflow, /node --experimental-strip-types scripts\/collection-batch-worker\.mjs/);
});

test("provider health workflow runs only on reviewed branches and receives optional provider secrets only for credential verification", () => {
  assert.ok(healthWorkflow.includes("github.ref == 'refs/heads/feat/universal-collection-engine' || github.ref == 'refs/heads/main'"));
  assert.ok(healthWorkflow.includes("ref: ${{ github.ref }}"));
  assert.match(healthWorkflow, /APIFY_API_TOKEN:\\s*\\$\\{\\{\\s*secrets\\.APIFY_API_TOKEN\\s*\\}\\}/);\n  assert.match(healthWorkflow, /DECODO_API_KEY:\\s*\\$\\{\\{\\s*secrets\\.DECODO_API_KEY\\s*\\}\\}/);\n  assert.ok(healthWorkflow.includes("node scripts/collection-batch-worker.mjs --health-check"));
});


test("collection workflow keeps the server dispatch token out of the runner and supports main recovery", () => {
  assert.ok(batchWorkflow.includes("github.ref == 'refs/heads/feat/universal-collection-engine' || github.ref == 'refs/heads/main'"));
  assert.ok(batchWorkflow.includes("vars.GIGO_COLLECTION_WORKER_ENABLED == 'true'"));
  assert.equal(batchWorkflow.includes("GITHUB_COLLECTION_DISPATCH_TOKEN"), false);
  assert.ok(batchWorkflow.includes("timeout-minutes: 5"));
});
