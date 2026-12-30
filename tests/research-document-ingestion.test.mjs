import test from "node:test";
import assert from "node:assert/strict";
import { buildResearchDocumentIngestionPlan } from "../src/research/ingest.ts";

const document = {
  id: "11111111-1111-4111-8111-111111111111",
  research_run_id: "22222222-2222-4222-8222-222222222222",
  original_filename: "market-notes.txt",
  content_type: "text/plain",
  content_sha256: "a".repeat(64)
};

test("document ingestion maps decoded text to a provenance source and unreviewed passages", () => {
  const plan = buildResearchDocumentIngestionPlan(document, "First paragraph.\n\nSecond paragraph.");
  assert.equal(plan.source.url, "gigo://research-document/" + document.id);
  assert.equal(plan.source.source_type, "report");
  assert.equal(plan.source.metadata.research_document_id, document.id);
  assert.equal(plan.source.metadata.ingestion_origin, "private_supabase_storage_upload");
  assert.equal(plan.source.metadata.claim_verification, "not_performed");
  assert.equal(plan.passages.length, 2);
  assert.equal(plan.passages[1].locator_value, "2");
  assert.equal(plan.passages[0].review_status, "unreviewed");
  assert.equal(plan.passages[0].content_sha256, document.content_sha256);
  assert.equal(plan.passages[0].research_document_id, document.id);
});

test("HTML and CSV uploads use the bounded existing extractors", () => {
  const html = buildResearchDocumentIngestionPlan({ ...document, content_type: "text/html" }, "<p>Useful text</p><script>ignore()</script>");
  assert.match(html.passages[0].passage_text, /Useful text/);
  assert.doesNotMatch(html.passages[0].passage_text, /ignore/);
  const csv = buildResearchDocumentIngestionPlan({ ...document, content_type: "text/csv" }, 'name,note\nAda,"hello, world"');
  assert.equal(csv.passages[1].locator_type, "row");
  assert.match(csv.passages[1].passage_text, /hello, world/);
});

test("unsupported formats, invalid provenance and oversized content fail closed", () => {
  assert.throws(() => buildResearchDocumentIngestionPlan({ ...document, content_type: "application/pdf" }, "text"), /NOT_EXTRACTABLE/);
  assert.throws(() => buildResearchDocumentIngestionPlan({ ...document, content_sha256: "bad" }, "text"), /HASH/);
  assert.throws(() => buildResearchDocumentIngestionPlan({ ...document, id: "bad" }, "text"), /REFERENCE/);
  assert.throws(() => buildResearchDocumentIngestionPlan(document, "x".repeat(500001)), /TOO_LARGE/);
});


test("PDF page passages preserve page locators and unreviewed evidence provenance", async () => {
  const { buildPdfResearchDocumentIngestionPlan } = await import("../src/research/ingest.ts");
  const plan = buildPdfResearchDocumentIngestionPlan(
    { ...document, original_filename: "market-report.pdf", content_type: "application/pdf" },
    [{ pageNumber: 1, text: "First page evidence." }, { pageNumber: 2, text: "Second page evidence." }],
    false
  );
  assert.equal(plan.extraction_method, "pdf_text");
  assert.equal(plan.passages.length, 2);
  assert.deepEqual(plan.passages.map(item => [item.locator_type, item.locator_value]), [["page", "1"], ["page", "2"]]);
  assert.ok(plan.passages.every(item => item.review_status === "unreviewed"));
  assert.equal(plan.source.metadata.claim_verification, "not_performed");
});

test("PDF passage planning rejects scans without a text layer and enforces page bounds", async () => {
  const { buildPdfResearchDocumentIngestionPlan } = await import("../src/research/ingest.ts");
  const input = { ...document, content_type: "application/pdf" };
  assert.throws(() => buildPdfResearchDocumentIngestionPlan(input, [{ pageNumber: 1, text: "  " }], false), /PDF_NO_TEXT_LAYER/);
  assert.throws(() => buildPdfResearchDocumentIngestionPlan(input, Array.from({length:31}, (_,i) => ({pageNumber:i+1,text:"x"})), false), /PDF_PAGE_LIMIT_INVALID/);
});
