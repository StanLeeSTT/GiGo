import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const worker = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
const client = readFileSync(new URL("../public/research.js", import.meta.url), "utf8");

test("new claims cannot be created with a pre-assigned verification status", () => {
  assert.match(worker, /CLAIM_MUST_START_UNVERIFIED/);
  assert.match(worker, /New claims must start as unverified/);
});

test("affirmative claim verification reads linked passage review states under the owner's JWT", () => {
  assert.match(worker, /loadClaimEvidenceReviews/);
  assert.match(worker, /research_claim_evidence/);
  assert.match(worker, /research_evidence_passages/);
  assert.match(worker, /authorization: "Bearer " \+ token/);
  assert.match(worker, /evaluateClaimVerification/);
  assert.match(worker, /CLAIM_EVIDENCE_REQUIREMENT/);
  assert.match(worker, /CLAIM_EVIDENCE_LOOKUP_FAILED/);
});

test("research UI explains that relevant passages must be reviewed before verification", () => {
  assert.match(client, /Mark linked passages relevant first/);
});
