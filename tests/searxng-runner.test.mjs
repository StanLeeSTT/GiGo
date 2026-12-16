import test from "node:test";
import assert from "node:assert/strict";
import { createSearxngAdapter } from "../src/collection/searxng.ts";

test("SearXNG adapter accepts only runner loopback HTTP", () => {
  assert.equal(createSearxngAdapter("http://127.0.0.1:8888").key, "searxng");
  assert.throws(() => createSearxngAdapter("https://search.example.com"), /loopback/);
  assert.throws(() => createSearxngAdapter("http://10.0.0.2:8888"), /loopback/);
  assert.throws(() => createSearxngAdapter("http://127.0.0.1:8888/path"), /loopback/);
});
