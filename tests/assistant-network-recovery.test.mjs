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
