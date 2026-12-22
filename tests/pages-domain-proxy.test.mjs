import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
const proxy = readFileSync(new URL("../functions/api/[[path]].js", import.meta.url), "utf8");
const routes = JSON.parse(readFileSync(new URL("../public/_routes.json", import.meta.url), "utf8"));

test("Pages API bridge forwards only to the existing fixed GiGo Worker", () => {
  assert.match(proxy, /const API_ORIGIN = "https:\/\/gigo-api\.thegreatmind601\.workers\.dev"/);
  assert.match(proxy, /new URL\(incomingUrl\.pathname \+ incomingUrl\.search, API_ORIGIN\)/);
  assert.match(proxy, /new Request\(upstreamUrl\.toString\(\), request\)/);
  assert.doesNotMatch(proxy, /request\.headers\.get\(["']host["']\)|new URL\([^,]+,\s*request/);
});

test("Pages invokes the API bridge only for API paths", () => {
  assert.deepEqual(routes, { version: 1, include: ["/api/*"], exclude: [] });
});

test("Worker supports a validated HTTPS public app origin for auth confirmations", () => {
  assert.match(worker, /PUBLIC_APP_ORIGIN\?: string/);
  assert.match(worker, /function publicAppLoginUrl\(request: Request, env: Env\)/);
  assert.match(worker, /parsed\.protocol === "https:" && parsed\.origin === normalized/);
  assert.equal((worker.match(/publicAppLoginUrl\(request, env\)/g) || []).length, 2);
  assert.match(worker, /return new URL\("\/login", configuredPublicAppOrigin\(env\) \?\? request\.url\)\.toString\(\)/);
});

test("Telegram webhook setup prefers the configured public app origin", () => {
  assert.match(worker, /configuredPublicAppOrigin\(env\) \|\| \(env\.ALLOWED_ORIGINS/);
});
