import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("site-wide motion is purposeful, keyboard-visible and respects reduced-motion preferences", () => {
  const css = readFileSync(new URL("../public/styles.css", import.meta.url), "utf8");
  assert.ok(css.includes("@keyframes gigo-enter"));
  assert.ok(css.includes("prefers-reduced-motion:reduce"));
  assert.ok(css.includes(":focus-visible"));
  assert.ok(css.includes("details[open]"));
  assert.ok(css.includes("animation-duration:.01ms!important"));
  assert.ok(css.includes("transition-duration:.01ms!important"));
});
