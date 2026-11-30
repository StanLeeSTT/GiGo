import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

test("browser API requests replace opaque Failed to fetch errors with an actionable GiGo message", async () => {
  const source = readFileSync(new URL("../public/shared.js", import.meta.url), "utf8");
  const context = {
    window: {},
    document: { querySelectorAll: () => [] },
    sessionStorage: { getItem: (key) => key === "gigo_access_token" ? "test-access-token" : null, removeItem: () => {} },
    location: { pathname: "/assistant", replace: () => {} },
    fetch: async () => { throw new TypeError("Failed to fetch"); },
    FormData: class FormData {}
  };

  vm.runInNewContext(source, context);
  await assert.rejects(
    context.window.GIGO_API.request("/api/v1/assistant/chat", { method: "POST", body: "{}" }),
    /GiGo API could not be reached\. Check your internet connection or Worker availability, then retry\./
  );
});
