import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source=readFileSync(new URL("../src/index.ts",import.meta.url),"utf8");
const migration=readFileSync(new URL("../supabase/migrations/0044_private_research_documents.sql",import.meta.url),"utf8");
const page=readFileSync(new URL("../public/research.html",import.meta.url),"utf8");
const client=readFileSync(new URL("../public/research.js",import.meta.url),"utf8");
const shared=readFileSync(new URL("../public/shared.js",import.meta.url),"utf8");
const wrangler=readFileSync(new URL("../wrangler.toml",import.meta.url),"utf8");
const storageMigration=readFileSync(new URL("../supabase/migrations/0052_supabase_private_research_storage.sql",import.meta.url),"utf8");
const anyFileMigration=readFileSync(new URL("../supabase/migrations/0053_allow_all_research_file_types.sql",import.meta.url),"utf8");

test("private research document storage uses Supabase Storage, owner session and a verified owner research run",()=>{
 const start=source.indexOf("async function handleResearchDocuments");
 const end=source.indexOf("async function handleResearchReport",start);
 const handler=source.slice(start,end);
 assert.ok(start>=0&&end>start);
 for(const text of ["fetchSupabaseResearchObject","verifiedUserId(token, env)","research_runs?select=id","file.size>5*1024*1024","application/octet-stream","reportedType","INVALID_FILE_SIGNATURE","crypto.subtle.digest","fetchSupabaseResearchObject","deleteSupabaseResearchObject"]) assert.ok(handler.includes(text),text);
 assert.ok(source.includes('url.pathname === "/api/v1/research/documents"'));
 assert.match(handler,/request\.method === "DELETE"/);
 assert.match(handler,/deleteSupabaseResearchObject\(env,token/);
 assert.match(handler,/DOCUMENT_METADATA_DELETE_FAILED/);
});

test("multipart upload validates Blob bytes and filename without realm-sensitive File instanceof",()=>{
 const start=source.indexOf("async function handleResearchDocuments");
 const end=source.indexOf("async function handleResearchDocumentExtraction",start);
 const handler=source.slice(start,end);
 assert.match(handler,/file instanceof Blob/);
 assert.match(handler,/const fileName = isUploadBlob/);
 assert.match(handler,/!isUploadBlob \\|\\| !fileName/);
 assert.match(handler,/const originalName = fileName\\.replace/);
 assert.doesNotMatch(handler,/file instanceof File/);
});

test("research document metadata is private and owner/run scoped",()=>{
 assert.match(migration,/enable row level security/i);
 assert.match(migration,/research_run_id uuid not null references public\.research_runs/);
 assert.match(migration,/gigo_check_research_document_owner/);
 assert.match(migration,/byte_size between 1 and 5242880/);
 assert.match(migration,/content_sha256 ~ '\^\[0-9a-f\]\{64\}\$'/);
});

test("research page supports private document uploads and safe multipart authorization",()=>{
 assert.ok(page.includes('id="research-document-form"'));
 assert.ok(page.includes('id="research-document-list"'));
 assert.ok(client.includes('new FormData()'));
 assert.ok(client.includes('"/api/v1/research/documents"'));
 assert.ok(client.includes('data-extract-document'));
 assert.ok(client.includes('"/api/v1/research/documents/extract"'));
 assert.match(shared,/options\.body&&!\(options\.body instanceof FormData\)/);
});

test("private document extraction verifies integrity and persists idempotent owner-scoped evidence",()=>{
 const start=source.indexOf("async function handleResearchDocumentExtraction");
 const end=source.indexOf("async function handleResearchReport",start);
 const handler=source.slice(start,end);
 assert.ok(start>=0&&end>start);
 for(const text of ["verifiedUserId(token, env)","fetchSupabaseResearchObject","crypto.subtle.digest","DOCUMENT_INTEGRITY_FAILED","buildResearchDocumentIngestionPlan","research_sources?on_conflict=research_run_id,url","research_document_id,locator_type,locator_value","review_status: \"unreviewed\"","claim_verification"]) assert.ok(handler.includes(text),text);
 assert.ok(source.includes('url.pathname === "/api/v1/research/documents/extract"'));
});

test("document extraction requires acknowledgement of every passage upsert",()=>{
 const start=source.indexOf("async function handleResearchDocumentExtraction");
 const end=source.indexOf("async function handleResearchReport",start);
 const handler=source.slice(start,end);
 assert.match(handler,/DOCUMENT_PASSAGE_COUNT_MISMATCH/);
 assert.match(handler,/savedPassages\.length !== passageRows\.length/);
});

test("private upload catch path cleans up Supabase Storage objects when metadata was not persisted",()=>{
 const start=source.indexOf("async function handleResearchDocuments");
 const end=source.indexOf("async function handleResearchDocumentExtraction",start);
 const handler=source.slice(start,end);
 assert.match(handler,/let pendingObjectKey: string \| null = null/);
 assert.match(handler,/let metadataPersisted = false/);
 assert.match(handler,/pendingObjectKey = objectKey/);
 assert.match(handler,/metadataPersisted = true/);
 assert.match(handler,/pendingObjectKey && !metadataPersisted/);
 assert.match(handler,/deleteSupabaseResearchObject/);
});

test("production document routes use Supabase Storage without Cloudflare R2",()=>{
 assert.doesNotMatch(wrangler,/\[\[r2_buckets\]\]/);
 const upload=source.slice(source.indexOf("async function handleResearchDocuments"),source.indexOf("async function handleResearchDocumentExtraction"));
 assert.match(upload,/fetchSupabaseResearchObject/);
 assert.match(upload,/deleteSupabaseResearchObject/);
 const extraction=source.slice(source.indexOf("async function handleResearchDocumentExtraction"),source.indexOf("async function handleResearchReport"));
 assert.match(extraction,/fetchSupabaseResearchObject/);
 assert.doesNotMatch(extraction,/PRIVATE_STORAGE_NOT_CONFIGURED/);
});

test("Supabase research storage is private, capped and owner-folder isolated",()=>{
 assert.match(storageMigration,/false,5242880/);
 assert.match(storageMigration,/gigo-research-private/);
 assert.match(storageMigration,/storage\.foldername\(name\).*auth\.uid\(\)/s);
 assert.match(source,/storage\/v1\/object/);
 assert.match(source,/authorization: "Bearer " \+ token/);
});

test("research document deletion is exposed in the owner UI with explicit confirmation",()=>{
 assert.match(client,/data-delete-document/);
 assert.match(client,/method:"DELETE"/);
 assert.match(client,/Permanently delete this private research document/);
});


test("private research upload accepts arbitrary file extensions and MIME types",()=>{
 const start=source.indexOf("async function handleResearchDocuments");
 const end=source.indexOf("async function handleResearchDocumentExtraction",start);
 const handler=source.slice(start,end);
 assert.match(handler,/const reportedType = file\.type/);
 assert.match(handler,/application\/octet-stream/);
 assert.doesNotMatch(handler,/expectedExtensions|UNSUPPORTED_FILE_TYPE/);
 assert.match(page,/accept="\*\/\*"/);
 assert.match(anyFileMigration,/allowed_mime_types = null/);
});


test("research page registers every research and document control at page load",()=>{
 const researchFormStart=client.indexOf('document.querySelector("#research-form").addEventListener("submit"');
 const passageFormStart=client.indexOf('document.querySelector("#passage-form").addEventListener("submit"');
 assert.ok(researchFormStart>=0&&passageFormStart>researchFormStart);
 const researchFormHandler=client.slice(researchFormStart,passageFormStart);
 assert.match(researchFormHandler,/await loadRuns\(\)/);
 assert.match(researchFormHandler,/if\(result\?\.\[0\]\)await selectRun\(result\[0\]\)/);
 assert.doesNotMatch(researchFormHandler,/research-document-form|research-document-list/);
 assert.match(client,/researchDocumentForm\.addEventListener\("submit"/);
 assert.match(client,/data-download-document/);
 assert.match(client,/data-delete-document/);
 assert.match(client,/data-extract-document/);
});
test("research upload UI explains selected-brief destination and Android file-picker path",()=>{
 assert.match(page,/First select a saved research brief/);
 assert.match(page,/Downloads, Documents, or your device storage/);
 assert.match(page,/id="research-document-file" type="file" name="file" accept="\*\/\*"/);
 assert.match(client,/First select a saved research brief above/);
 assert.match(client,/5 MiB/);
});
test("research upload validates and propagates the selected research run ID",()=>{
 assert.match(client,/function getResearchRunId/);
 assert.match(client,/row\?\.id,row\?\.research_run_id,row\?\.run_id/);
 assert.match(client,/selected=\{\.\.\.row,id:runId\}/);
 assert.match(client,/const runId=getResearchRunId\(selected\)/);
 assert.match(client,/data\.append\("research_run_id",runId\)/);
 assert.doesNotMatch(client,/data\.append\("research_run_id",selected\.id\)/);
 assert.match(client,/No file was uploaded/);
});

test("research upload reports actionable Supabase Storage failure codes",()=>{
 const start=source.indexOf("async function handleResearchDocuments");
 const end=source.indexOf("async function handleResearchDocumentExtraction",start);
 const handler=source.slice(start,end);
 assert.ok(handler.includes("SUPABASE_STORAGE_UPLOAD_FAILED:(\\d{3})"));
 assert.match(handler,/SUPABASE_STORAGE_NOT_CONFIGURED/);
});


test("research upload has visible local feedback, a bounded wait and post-timeout reconciliation",()=>{
 assert.match(page,/id="research-document-status" class="welcome-copy" role="status" aria-live="polite"/);
 assert.match(client,/new AbortController\(\)/);
 assert.match(client,/setTimeout\(\(\)=>controller\.abort\(\),60000\)/);
 assert.match(client,/await loadResearchDocuments\(\)/);
 assert.match(client,/Upload appears in your private documents/);
});
