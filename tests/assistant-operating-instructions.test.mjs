import { getOperatingPlaybook } from "../src/assistant/operating-instructions.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const runtime = readFileSync(new URL("../src/assistant/runtime.ts", import.meta.url), "utf8");
const instructions = readFileSync(new URL("../src/assistant/operating-instructions.ts", import.meta.url), "utf8");
const manual = readFileSync(new URL("../docs/GIGO_AUTONOMOUS_OPERATING_MANUAL.md", import.meta.url), "utf8");

test("assistant runtime injects task-aware GiGo operating instructions", () => {
  assert.match(runtime, /import \{ getOperatingPlaybook \} from "\.\/operating-instructions"/);
  assert.match(runtime, /getOperatingPlaybook\(userMessage\)/);
  assert.match(instructions, /export function getOperatingPlaybook/);
});

test("operating contract preserves single-owner identity and financial hard deny", () => {
  assert.match(instructions, /single-owner assistant/);
  assert.match(instructions, /STANLEE/);
  assert.match(instructions, /Financial execution is permanently hard-denied/);
  assert.match(instructions, /exact, unexpired owner approval/);
  assert.match(manual, /Financial hard deny/);
  assert.match(manual, /A general instruction such as “work on your own”/);
});

test("task-specific playbooks cover the core GiGo workflows", () => {
  for (const term of ["START / RESUME", "RESEARCH", "PARTNERS / LEADS", "PRODUCT / OFFER", "OUTREACH / MARKETING", "CREATIVE", "OPERATIONS", "MEMORY", "DIAGNOSTICS"]) {
    assert.ok(instructions.includes(term), "missing runtime playbook: " + term);
  }
  for (const term of ["Research and opportunity discovery", "Partner discovery and qualification", "Product Studio and Product Factory", "Operations Centre", "Current known implementation boundary"]) {
    assert.ok(manual.includes(term), "missing manual section: " + term);
  }
});

test("manual is detailed but bounded and does not claim planned features are live", () => {
  const lines = manual.split("\n").length;
  assert.ok(lines > 400 && lines <= 4000, "manual line count should be detailed and below 4,000");
  assert.match(manual, /PDF\/binary extraction, OCR, semantic vector search and automatic line-level citation verification are not implemented/i);
  assert.match(manual, /A Wrangler dry-run is not a production deployment/i);
  assert.match(manual, /A saved brief, outline or prompt is not a finished sellable product/);
});

test("planning playbook decomposes goals and prevents duplicate or invented work", () => {
  assert.match(instructions, /PLANNING \/ TASK ORCHESTRATION/);
  assert.match(instructions, /inspect existing projects, tasks and jobs/);
  assert.match(instructions, /Do not invent dates/);
  assert.match(instructions, /acceptance checks/);
  assert.match(instructions, /dependency references/);
});

test("cross-module playbook defines evidence-aware handoffs without authorizing external actions", () => {
  assert.match(instructions, /MODULE COORDINATION/);
  assert.match(instructions, /Research → opportunity validation → Product Studio/);
  assert.match(instructions, /Drafts stay drafts/);
  assert.match(instructions, /external sending, publishing, agreements and financial actions remain blocked/);
});

test("planning and cross-module requests select their matching playbooks at runtime", () => {
  assert.match(getOperatingPlaybook("Plan this goal and break down the tasks"), /PLANNING \/ TASK ORCHESTRATION/);
  assert.match(getOperatingPlaybook("Coordinate this end-to-end business workflow across modules"), /MODULE COORDINATION/);
});


test("briefing requests trigger a verified workspace-wide review rather than unsupported summaries", () => {
  const briefing = getOperatingPlaybook("What is today’s briefing? Brief me on what we haven’t done yet.");
  assert.match(briefing, /START \/ RESUME \/ WORKSPACE BRIEFING/);
  assert.match(briefing, /call workspace_snapshot first/i);
  assert.match(briefing, /Never claim modules were inspected if their snapshot\/list read failed/i);
  assert.match(briefing, /Separate test\/demo records from real operating work/i);
  assert.match(briefing, /never predict that a processing job will finish shortly/i);
});

test("workspace briefing playbook uses the consolidated snapshot and checks truncation or module errors", () => {
  const briefing = getOperatingPlaybook("Brief me on everything unfinished across my workspace");
  assert.match(briefing, /call workspace_snapshot first/i);
  assert.match(briefing, /per-module errors and truncation flags/i);
  assert.match(briefing, /inspect a module-specific list tool only when the snapshot reports an error, is truncated/i);
  assert.match(briefing, /Call integrations_readiness separately/i);
});

test("today briefing playbook retrieves the saved report from the latest completed daily briefing job", () => {
  const briefing = getOperatingPlaybook("What is today's briefing?");
  assert.match(briefing, /call jobs_list/i);
  assert.match(briefing, /newest daily_briefing job/i);
  assert.match(briefing, /call jobs_get with that exact ID/i);
  assert.match(briefing, /state the persisted status/i);
});

test("research playbook includes the full niche portfolio and evidence-led scoring rules", () => {
  const research = getOperatingPlaybook("Research market niches and identify business opportunities");
  for (const niche of [
    "AI automation and AI agents",
    "Digital products and online education",
    "Creator economy and partnerships",
    "Affiliate and performance marketing",
    "SaaS and micro-SaaS",
    "E-commerce and social commerce",
    "SME digitisation and local-business services",
    "Fintech, payments and financial inclusion",
    "Crypto, Web3 and blockchain infrastructure",
    "Real estate, short-let and hospitality technology",
    "Digital marketing, SEO and audience growth",
    "Skills, careers and workforce learning"
  ]) assert.ok(research.includes(niche), "missing research niche: " + niche);
  assert.match(research, /mark missing dimensions unknown/i);
  assert.match(research, /Research never authorises spending, investing, contacting people or publishing/i);
});

 
test("task orchestration verifies exact persisted task state and acceptance checks", () => {
  const planning = getOperatingPlaybook("Plan and track this work as tasks");
  assert.match(planning, /call tasks_get with the exact returned task ID/i);
  assert.match(planning, /verify the persisted fields/i);
  assert.match(planning, /Before marking a task done, verify its stated artifact\/result against its acceptance check/i);
  assert.match(planning, /a status change alone is not proof of completion/i);
});
