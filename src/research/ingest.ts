import { extractResearchPassages, type ResearchPassageDraft } from "./extract.ts";
import type { ExtractedPdfPage } from "./pdf.ts";

export interface ResearchDocumentForIngestion {
  id: string;
  research_run_id: string;
  original_filename: string;
  content_type: string;
  content_sha256: string;
}

export interface ResearchDocumentIngestionPlan {
  source: {
    research_run_id: string;
    source_type: "report";
    title: string;
    url: string;
    publisher: string;
    excerpt: string;
    metadata: Record<string, unknown>;
  };
  passages: Array<ResearchPassageDraft & {
    research_run_id: string;
    research_document_id: string;
    content_sha256: string;
    review_status: "unreviewed";
  }>;
  extraction_method: string;
  truncated: boolean;
}

/**
 * Converts an already-authorized private document into owner-scoped research
 * source and passage records. The caller must verify the document/run owner,
 * read bytes from private storage, and persist these records with the user's
 * JWT/RLS. This function never fetches URLs, executes HTML, or verifies claims.
 */
export function buildResearchDocumentIngestionPlan(
  document: ResearchDocumentForIngestion,
  decodedText: string
): ResearchDocumentIngestionPlan {
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(document.id) ||
      !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(document.research_run_id)) {
    throw new Error("INVALID_RESEARCH_DOCUMENT_REFERENCE");
  }
  if (!/^[0-9a-f]{64}$/.test(document.content_sha256)) {
    throw new Error("INVALID_RESEARCH_DOCUMENT_HASH");
  }
  const contentType = document.content_type.toLowerCase().split(";")[0].trim();
  if (!["text/plain", "text/html", "text/csv"].includes(contentType)) {
    throw new Error("RESEARCH_DOCUMENT_TYPE_NOT_EXTRACTABLE");
  }
  const extraction = extractResearchPassages({
    content: decodedText,
    contentType,
    filename: document.original_filename
  });
  const title = document.original_filename.replace(/[\/\\\u0000-\u001f]/g, " ").trim().slice(0, 500) || "Uploaded research document";
  const passages = extraction.passages.map((passage) => ({
    ...passage,
    research_run_id: document.research_run_id,
    research_document_id: document.id,
    content_sha256: document.content_sha256,
    review_status: "unreviewed" as const
  }));
  return {
    source: {
      research_run_id: document.research_run_id,
      source_type: "report",
      title,
      url: `gigo://research-document/${document.id}`,
      publisher: "Owner-uploaded research document",
      excerpt: passages.slice(0, 2).map((passage) => passage.passage_text).join("\n\n").slice(0, 5000),
      metadata: {
        ingestion_origin: "private_supabase_storage_upload",
        research_document_id: document.id,
        content_type: contentType,
        content_sha256: document.content_sha256,
        extraction_method: extraction.extraction_method,
        passage_count: passages.length,
        truncated: extraction.truncated,
        claim_verification: "not_performed"
      }
    },
    passages,
    extraction_method: extraction.extraction_method,
    truncated: extraction.truncated
  };
}


/** Build page-addressable evidence from PDF text already extracted from private bytes. */
export function buildPdfResearchDocumentIngestionPlan(
  document: ResearchDocumentForIngestion,
  pages: ExtractedPdfPage[],
  truncated: boolean
): ResearchDocumentIngestionPlan {
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(document.id) ||
      !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(document.research_run_id)) {
    throw new Error("INVALID_RESEARCH_DOCUMENT_REFERENCE");
  }
  if (!/^[0-9a-f]{64}$/.test(document.content_sha256)) throw new Error("INVALID_RESEARCH_DOCUMENT_HASH");
  if (document.content_type.toLowerCase().split(";")[0].trim() !== "application/pdf") {
    throw new Error("RESEARCH_DOCUMENT_TYPE_NOT_PDF");
  }
  if (!Array.isArray(pages) || pages.length < 1 || pages.length > 30) throw new Error("PDF_PAGE_LIMIT_INVALID");
  const passages: ResearchDocumentIngestionPlan["passages"] = [];
  let totalChars = 0;
  let passageTruncated = truncated;
  for (const page of pages) {
    if (!Number.isInteger(page.pageNumber) || page.pageNumber < 1 || typeof page.text !== "string") {
      throw new Error("PDF_PAGE_CONTENT_INVALID");
    }
    const text = page.text.replace(/\\s+/g, " ").trim();
    if (!text) continue;
    totalChars += text.length;
    if (totalChars > 300_000) { passageTruncated = true; break; }
    for (let offset = 0; offset < text.length && passages.length < 50; offset += 12_000) {
      passages.push({
        passage_text: text.slice(offset, offset + 12_000),
        locator_type: "page",
        locator_value: offset === 0 ? String(page.pageNumber) : page.pageNumber + ":" + (Math.floor(offset / 12_000) + 1),
        extraction_method: "pdf_text",
        research_run_id: document.research_run_id,
        research_document_id: document.id,
        content_sha256: document.content_sha256,
        review_status: "unreviewed"
      });
    }
    if (passages.length >= 50) { passageTruncated = true; break; }
  }
  if (!passages.length) throw new Error("PDF_NO_TEXT_LAYER");
  const title = document.original_filename.replace(/[\\/\\\\\\u0000-\\u001f]/g, " ").trim().slice(0, 500) || "Uploaded PDF research document";
  return {
    source: {
      research_run_id: document.research_run_id,
      source_type: "report",
      title,
      url: "gigo://research-document/" + document.id,
      publisher: "Owner-uploaded research document",
      excerpt: passages.slice(0, 2).map(passage => passage.passage_text).join("\\n\\n").slice(0, 5000),
      metadata: {
        ingestion_origin: "private_supabase_storage_upload",
        research_document_id: document.id,
        content_type: "application/pdf",
        content_sha256: document.content_sha256,
        extraction_method: "pdf_text",
        passage_count: passages.length,
        truncated: passageTruncated,
        page_count_processed: pages.length,
        pages_without_text: pages.filter(page => !page.text.trim()).map(page => page.pageNumber),
        claim_verification: "not_performed"
      }
    },
    passages,
    extraction_method: "pdf_text",
    truncated: passageTruncated
  };
}
