import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const assistant = await readFile(new URL("../public/assistant.js", import.meta.url), "utf8");
const shared = await readFile(new URL("../public/shared.js", import.meta.url), "utf8");

test("assistant keeps the submitted message until a successful response arrives", () => {
  assert.match(assistant, /if\(input\.value\.trim\(\)===text\)input\.value=""/);
  assert.match(assistant, /const value=input\.value\.trim\(\);send\(value\);/);
  assert.doesNotMatch(assistant, /const value=input\.value\.trim\(\);input\.value="";send\(value\);/);
});

test("assistant applies a bounded timeout and reports uncertain completion without automatic retry", () => {
  assert.match(assistant, /AbortSignal\.timeout\(180000\)/);
  assert.match(assistant, /completion is not confirmed|completion not confirmed/i);
  assert.match(assistant, /Check your saved conversation or workspace before sending it again/);
  assert.doesNotMatch(assistant, /catch\([^)]*\)\s*\{[^}]*send\(text\)/);
});

test("shared API distinguishes request timeout/interruption from generic network failure", () => {
  assert.match(shared, /error\?\.name==="TimeoutError"\|\|error\?\.name==="AbortError"/);
  assert.match(shared, /GiGo may still have completed it/);
});

test("AI provider requests have a bounded timeout and continue through eligible fallbacks", async () => {
  const providers = await readFile(new URL("../src/assistant/providers.ts", import.meta.url), "utf8");
  assert.match(providers, /AI_PROVIDER_REQUEST_TIMEOUT_MS\s*=\s*60_000/);
  assert.match(providers, /signal:\s*AbortSignal\.timeout\(AI_PROVIDER_REQUEST_TIMEOUT_MS\)/);
  assert.match(providers, /Provider \$\{entry\.provider\} timed out; GiGo will try another eligible provider\./);
  assert.match(providers, /for \(const entry of eligible\)/);
  assert.doesNotMatch(providers, /catch\s*\{\s*lastError = `Provider \$\{entry\.provider\} could not be reached/);
});

test("provider timeout does not rotate keys to bypass a provider rate limit", async () => {
  const providers = await readFile(new URL("../src/assistant/providers.ts", import.meta.url), "utf8");
  assert.match(providers, /result\.status === 429/);
  assert.match(providers, /will not rotate keys to bypass that limit/);
});
