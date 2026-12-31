import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"));

test("Wrangler tooling resolves the patched ws release through an explicit npm override", () => {
  assert.equal(packageJson.overrides?.ws, "8.23.4");
  assert.equal(lock.packages["node_modules/ws"]?.version, "8.23.4");
  assert.equal(lock.packages["node_modules/ws"]?.resolved, "https://registry.npmjs.org/ws/-/ws-8.23.4.tgz");
  assert.equal(lock.packages["node_modules/miniflare"]?.dependencies?.ws, "8.23.4");
});
