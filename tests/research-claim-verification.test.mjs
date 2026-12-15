import test from "node:test";
import assert from "node:assert/strict";
import { evaluateClaimVerification } from "../src/research/claim-verification.ts";

const support = { relationship: "supports", passage_review_status: "relevant" };
const contradiction = { relationship: "contradicts", passage_review_status: "relevant" };
const unreviewedSupport = { relationship: "supports", passage_review_status: "unreviewed" };

test("supported claims require relevant supporting evidence and no relevant contradiction", () => {
  assert.equal(evaluateClaimVerification("supported", [support]).allowed, true);
  assert.equal(evaluateClaimVerification("supported", []).allowed, false);
  assert.equal(evaluateClaimVerification("supported", [support, contradiction]).allowed, false);
});

test("contradicted claims require relevant contradicting evidence and no relevant support", () => {
  assert.equal(evaluateClaimVerification("contradicted", [contradiction]).allowed, true);
  assert.equal(evaluateClaimVerification("contradicted", []).allowed, false);
  assert.equal(evaluateClaimVerification("contradicted", [support, contradiction]).allowed, false);
});

test("mixed claims require both relevant support and relevant contradiction", () => {
  assert.equal(evaluateClaimVerification("mixed", [support, contradiction]).allowed, true);
  assert.equal(evaluateClaimVerification("mixed", [support]).allowed, false);
  assert.equal(evaluateClaimVerification("mixed", [contradiction]).allowed, false);
});

test("unreviewed, irrelevant and disputed passages never count as verified evidence", () => {
  assert.equal(evaluateClaimVerification("supported", [unreviewedSupport]).allowed, false);
  assert.equal(evaluateClaimVerification("supported", [{ relationship: "supports", passage_review_status: "irrelevant" }]).allowed, false);
  assert.equal(evaluateClaimVerification("supported", [{ relationship: "supports", passage_review_status: "disputed" }]).allowed, false);
});

test("unverified and insufficient-evidence statuses remain available without affirmative evidence", () => {
  assert.equal(evaluateClaimVerification("unverified", []).allowed, true);
  assert.equal(evaluateClaimVerification("insufficient_evidence", []).allowed, true);
});
