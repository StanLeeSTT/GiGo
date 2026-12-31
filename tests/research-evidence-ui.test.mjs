import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
const page = readFileSync(new URL("../public/research.html", import.meta.url), "utf8");
const client = readFileSync(new URL("../public/research.js", import.meta.url), "utf8");

test("research evidence can be assessed by the authenticated owner through the existing PATCH API", () => {
  assert.match(source, /research_sources: \["research_run_id","source_type","title","url","publisher","published_at","excerpt","relevance_score","evidence_status","metadata"\]/);
  assert.match(source, /resource === "research_sources" && input\.evidence_status !== undefined && !\["unreviewed","supports","contradicts","context","rejected"\]/);
  assert.match(source, /method === "PATCH" && \(!id/);
  assert.ok(page.includes('id="source-list"'));
  assert.ok(client.includes('data-evidence-status='));
  assert.ok(client.includes('data-save-evidence='));
  assert.ok(client.includes('method:"PATCH"'));
  assert.ok(client.includes("This is your review label, not an automatic fact-check."));
});

test("research evidence review labels are distinct and do not auto-verify claims", () => {
  for (const label of ["unreviewed","supports","contradicts","context","rejected"]) assert.ok(client.includes('value="'+label+'"'));
  assert.ok(client.includes("Evidence assessment saved"));
  assert.ok(client.includes("evidence_status:select.value"));
});

test("research UI supports exact passages, atomic claims and evidence linking", () => {
  for (const id of ["passage-form","claim-form","claim-evidence-form","passage-list","claim-list","claim-evidence-list"]) assert.ok(page.includes('id="'+id+'"'));
  for (const endpoint of ["/api/v1/research/evidence-passages","/api/v1/research/claims","/api/v1/research/claim-evidence"]) assert.ok(client.includes(endpoint));
  assert.ok(client.includes('verification_status:"unverified"'));
  assert.ok(client.includes("Claim review saved"));
  assert.ok(client.includes("not automatic fact-checking"));
});

test("owner can explicitly review exact passages before using them for claim verification", () => {
  assert.match(client, /data-passage-review/);
  assert.match(client, /data-save-passage-review/);
  assert.match(client, /review_status:select\.value/);
  assert.match(client, /Only passages marked relevant can support a verification decision/);
});


test("private PDF documents expose the existing text-extraction action in the Research UI", () => {
  assert.match(client, /\["text\/plain","text\/html","text\/csv","application\/pdf"\]/);
  assert.match(client, /toLowerCase\(\)\.split\(";"\)\[0\]\.trim\(\)/);
  assert.ok(client.includes("/api/v1/research/documents/extract"));
});


test("private document upload is visible in the selected research brief without expanding a disclosure", () => {
  assert.ok(page.includes('<h2>Upload research documents</h2>'));
  assert.ok(page.indexOf('id="research-document-upload"') < page.indexOf('id="research-detail"'));
  assert.ok(!page.slice(page.indexOf('id="research-detail"')).includes('id="research-document-form"'));
  assert.ok(page.includes('id="research-document-file"'));
  assert.ok(page.includes('id="research-document-form"'));
  assert.ok(page.includes('Choose a brief and file first'));
  assert.ok(client.includes('button.textContent=ready?"Upload "+file.name:"Choose a brief and file first"'));
  assert.ok(!page.includes('<summary>Manage private research documents</summary>'));
});


test("research upload explains readiness and only enables submit for a selected brief and valid file", () => {
  assert.ok(page.includes('id="research-document-brief-state"'));
  assert.ok(page.includes('id="research-document-submit"'));
  assert.match(client, /function updateResearchUploadReadiness\(\)/);
  assert.match(client, /selected&&getResearchRunId\(selected\)&&file&&file\.size>0&&file\.size<=5\*1024\*1024/);
  assert.match(client, /updateResearchUploadReadiness\(\);detail\.hidden=false/);
  assert.match(client, /researchDocumentForm\.addEventListener\("submit"/);
});


test("PDF extraction unwraps the API payload, reloads saved passages and opens the evidence panel", () => {
  assert.match(client, /const data=result\|\|\{\}/);
  assert.match(client, /const savedCount=Number\(data\.passages_saved\)/);
  assert.match(client, /const passages=await loadRelated\(\)/);
  assert.match(client, /passages\.length<savedCount/);
  assert.match(client, /document\.querySelector\("#passage-list"\)\?\.closest\("details"\)/);
  assert.match(client, /passageDisclosure\.open=true/);
  assert.match(client, /scrollIntoView\(\{behavior:"smooth",block:"start"\}\)/);
  assert.match(client, /Verified: .*saved evidence passage\(s\) are now visible below/);
  assert.match(client, /return passages\|\|\[\]/);
});


test("uploaded original documents can be opened in the Research viewer before or after extraction", () => {
  assert.match(source, /url\.searchParams\.get\("view"\) === "inline"/);
  assert.match(source, /safeInlineType/);
  assert.match(source, /DOCUMENT_PREVIEW_UNSUPPORTED/);
  assert.match(source, /requestedInline \? "inline" : "attachment"/);
  assert.ok(page.includes('id="research-document-viewer"'));
  assert.ok(page.includes('id="research-document-viewer-body"'));
  assert.match(client, /data-open-document=/);
  assert.match(client, /api\.blob\("\/api\/v1\/research\/documents\?id="/);
  assert.match(client, /Original file opened\. Extraction status:/);
  assert.match(client, /Use Download original to open it in a compatible app/);
});

test("PDF extraction confirms saved passages and opens the exact evidence disclosure", () => {
  assert.match(client, /const data=result\|\|\{\}/);
  assert.match(client, /const savedCount=Number\(data\.passages_saved\)/);
  assert.match(client, /const passages=await loadRelated\(\)/);
  assert.match(client, /passages\.length<savedCount/);
  assert.match(client, /passageDisclosure\.open=true/);
  assert.match(client, /scrollIntoView\(\{behavior:"smooth",block:"start"\}\)/);
  assert.match(client, /Verified: .*saved evidence passage\(s\) are now visible below/);
});
