import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pages = [
  ["marketing", "Drafts only", "does not publish posts, send email campaigns or buy ads"],
  ["outreach", "Preparation only", "documented contact authorization and provider marketing-audience registration"],
  ["commerce", "Financial execution disabled", "cannot accept payments, issue refunds, transfer money"],
  ["creative", "Free-only image generation", "no paid provider fallback"],
  ["customers", "Internal support only", "does not send customer messages or make refunds"],
  ["analytics", "Evidence-based reporting", "not revenue, profit, conversion, cost or ROI metrics"]
];

test("module constraint explanations are progressively disclosed without hiding essential state", () => {
  for (const [page, summary, policy] of pages) {
    const html = readFileSync(new URL(`../public/${page}.html`, import.meta.url), "utf8");
    assert.match(html, /<details class="gigo-context-note">/);
    assert.ok(html.includes(summary), `${page} keeps its concise constraint visible`);
    assert.ok(html.includes(policy), `${page} preserves its full policy explanation`);
    assert.match(html, /<summary[\s\S]*?<\/summary>[\s\S]*?<div class="notice">/);
  }
});

test("the contextual notice styling remains accessible and responsive to user motion preferences", () => {
  const css = readFileSync(new URL("../public/styles.css", import.meta.url), "utf8");
  assert.ok(css.includes(".gigo-context-note>summary"));
  assert.ok(css.includes(".gigo-context-note[open]>summary"));
  assert.ok(css.includes("prefers-reduced-motion:reduce"));
});
