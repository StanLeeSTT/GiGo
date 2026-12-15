import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const runtime = readFileSync(new URL("../src/assistant/runtime.ts", import.meta.url), "utf8");
const registry = readFileSync(new URL("../src/assistant/registry.ts", import.meta.url), "utf8");
const autonomy = readFileSync(new URL("../src/assistant/autonomy.ts", import.meta.url), "utf8");

test("every available capability has a matching executable runtime tool and vice versa", () => {
  const runtimeNames = [...runtime.matchAll(/function:\s*\{\s*name:\s*"([^"]+)"/g)].map(match => match[1]).sort();
  const availableNames = [...registry.matchAll(/\{\s*id:\s*"([^"]+)"[\s\S]*?state:\s*"(available|planned)"/g)]
    .filter(match => match[2] === "available")
    .map(match => match[1].replaceAll(".", "_"))
    .sort();
  assert.deepEqual(runtimeNames, availableNames);
});

test("every executable runtime tool has an autonomy classification", () => {
  const runtimeNames = [...runtime.matchAll(/function:\s*\{\s*name:\s*"([^"]+)"/g)].map(match => match[1]);
  const actionNames = [...autonomy.matchAll(/^\s{2}([a-zA-Z_][a-zA-Z0-9_]*):\s*"/gm)].map(match => match[1]);
  for (const name of runtimeNames) assert.ok(actionNames.includes(name), `Missing autonomy classification for ${name}`);
});
