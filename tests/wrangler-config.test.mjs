import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const wrangler = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");

test("production Wrangler config preserves dashboard-managed runtime variables", () => {
  const topLevelConfig = wrangler.split(/^\[/m, 1)[0];
  assert.match(topLevelConfig, /^keep_vars\s*=\s*true\s*$/m,
    "keep_vars must remain enabled at the top level so dashboard runtime vars survive deploys");
});
