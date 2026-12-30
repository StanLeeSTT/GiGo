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


test("PDF text extraction reads page text from a bounded local PDF byte buffer", async () => {
  const { extractPdfResearchPages } = await import("../src/research/pdf.ts");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length 48 >>\\nstream\\nBT /F1 18 Tf 72 720 Td (Hello PDF evidence) Tj ET\\nendstream"
  ];
  let pdf = "%PDF-1.4\\n";
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf, "binary"));
    pdf += (i + 1) + " 0 obj\\n" + objects[i] + "\\nendobj\\n";
  }
  const xref = Buffer.byteLength(pdf, "binary");
  pdf += "xref\\n0 6\\n0000000000 65535 f \\n";
  for (const offset of offsets.slice(1)) pdf += String(offset).padStart(10, "0") + " 00000 n \\n";
  pdf += "trailer\\n<< /Size 6 /Root 1 0 R >>\\nstartxref\\n" + xref + "\\n%%EOF";
  const result = await extractPdfResearchPages(new Uint8Array(Buffer.from(pdf, "binary")));
  assert.equal(result.totalPages, 1);
  assert.equal(result.pages[0].pageNumber, 1);
  assert.match(result.pages[0].text, /Hello PDF evidence/);
  assert.equal(result.truncated, false);
});

test("PDF extraction rejects invalid signatures before invoking the parser", async () => {
  const { extractPdfResearchPages } = await import("../src/research/pdf.ts");
  await assert.rejects(() => extractPdfResearchPages(new TextEncoder().encode("not a pdf")), /PDF_SIZE_INVALID/);
  await assert.rejects(() => extractPdfResearchPages(new TextEncoder().encode("12345678")), /PDF_SIGNATURE_INVALID/);
});
