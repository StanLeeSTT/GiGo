import { getDocument } from "pdfjs-serverless";

export interface ExtractedPdfPage {
  pageNumber: number;
  text: string;
}

export interface PdfTextExtraction {
  pages: ExtractedPdfPage[];
  totalPages: number;
  truncated: boolean;
}

const MAX_PAGES = 30;
const MAX_TOTAL_CHARS = 300_000;

/**
 * Extract only the text layer from an already-authorized PDF byte buffer.
 * No URLs, embedded files, scripts, forms, OCR, or external services are used.
 */
export async function extractPdfResearchPages(bytes: Uint8Array): Promise<PdfTextExtraction> {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 8 || bytes.byteLength > 5 * 1024 * 1024) {
    throw new Error("PDF_SIZE_INVALID");
  }
  if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw new Error("PDF_SIGNATURE_INVALID");
  const loadingTask = getDocument({
    data: bytes,
    useSystemFonts: true,
    isEvalSupported: false,
    verbosity: 0
  });
  try {
    const document = await loadingTask.promise;
    if (!Number.isInteger(document.numPages) || document.numPages < 1) throw new Error("PDF_PAGE_COUNT_INVALID");
    const pageLimit = Math.min(document.numPages, MAX_PAGES);
    const pages: ExtractedPdfPage[] = [];
    let totalChars = 0;
    let truncated = document.numPages > MAX_PAGES;
    for (let pageNumber = 1; pageNumber <= pageLimit; pageNumber++) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent({ includeMarkedContent: false });
      const text = content.items.map(item => "str" in item ? item.str + (item.hasEOL ? "\\n" : " ") : "").join("")
        .replace(/[ \\t]+/g, " ").replace(/\\n{3,}/g, "\\n\\n").trim();
      const remaining = MAX_TOTAL_CHARS - totalChars;
      const bounded = text.slice(0, Math.max(0, remaining));
      if (bounded.length < text.length) truncated = true;
      totalChars += bounded.length;
      pages.push({ pageNumber, text: bounded });
      if (totalChars >= MAX_TOTAL_CHARS) { truncated = true; break; }
    }
    return { pages, totalPages: document.numPages, truncated };
  } finally {
    await loadingTask.destroy().catch(() => undefined);
  }
}
