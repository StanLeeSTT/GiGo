import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/research.html", import.meta.url), "utf8");
const js = readFileSync(new URL("../public/research.js", import.meta.url), "utf8");

test("Research workspace exposes Markdown, JSON, CSV and print-to-PDF export paths", () => {
  for (const id of ["export-research-report","export-research-json","export-research-csv","print-research-report"]) {
    assert.ok(html.includes('id="' + id + '"'), "missing export control " + id);
    assert.ok(js.includes("#" + id), "missing export handler " + id);
  }
  assert.ok(js.includes("application/json;charset=utf-8"));
  assert.ok(js.includes("text/csv;charset=utf-8"));
  assert.ok(js.includes("printWindow.print()"));
});

test("Printable research report contains provenance, evidence, opportunities and charts", () => {
  assert.ok(js.includes("function researchReportHtml(report)"));
  assert.ok(js.includes("Claim verification status"));
  assert.ok(js.includes("Source review status"));
  assert.ok(js.includes("Exact evidence passages"));
  assert.ok(js.includes("Source register"));
  assert.ok(js.includes("Opportunities and validation plans"));
  assert.ok(js.includes("verification_notice"));
});

test("CSV export protects against spreadsheet formula injection and quotes cells", () => {
  assert.ok(js.includes("function researchCsvCell(value)"));
  assert.ok(js.includes("if(/^[=+@-]/.test(text))text="));
  assert.ok(js.includes("text.replaceAll"));
  assert.ok(js.includes("researchCsv(report)"));
});
