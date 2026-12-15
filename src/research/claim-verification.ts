export type ClaimVerificationStatus = "unverified" | "supported" | "mixed" | "contradicted" | "insufficient_evidence";
export type ClaimEvidenceRelationship = "supports" | "contradicts" | "context";

export interface ClaimEvidenceReview {
  relationship: ClaimEvidenceRelationship;
  passage_review_status: "unreviewed" | "relevant" | "irrelevant" | "disputed";
}

export interface ClaimVerificationResult {
  allowed: boolean;
  supporting_passages: number;
  contradicting_passages: number;
  reason: string;
}

/**
 * Validate an owner's claim status against linked passages that have themselves
 * been explicitly reviewed as relevant. This is a consistency guard, not an
 * automated truth detector: the owner still makes the final assessment.
 */
export function evaluateClaimVerification(
  status: ClaimVerificationStatus,
  evidence: ClaimEvidenceReview[]
): ClaimVerificationResult {
  const relevant = evidence.filter(item => item.passage_review_status === "relevant");
  const supporting = relevant.filter(item => item.relationship === "supports").length;
  const contradicting = relevant.filter(item => item.relationship === "contradicts").length;

  if (status === "unverified" || status === "insufficient_evidence") {
    return { allowed: true, supporting_passages: supporting, contradicting_passages: contradicting, reason: "No affirmative evidence threshold is required for this status." };
  }
  if (status === "supported" && supporting > 0 && contradicting === 0) {
    return { allowed: true, supporting_passages: supporting, contradicting_passages: contradicting, reason: "At least one relevant supporting passage is linked and no relevant contradiction is linked." };
  }
  if (status === "contradicted" && contradicting > 0 && supporting === 0) {
    return { allowed: true, supporting_passages: supporting, contradicting_passages: contradicting, reason: "At least one relevant contradicting passage is linked and no relevant support is linked." };
  }
  if (status === "mixed" && supporting > 0 && contradicting > 0) {
    return { allowed: true, supporting_passages: supporting, contradicting_passages: contradicting, reason: "Relevant supporting and contradicting passages are both linked." };
  }
  return {
    allowed: false,
    supporting_passages: supporting,
    contradicting_passages: contradicting,
    reason: status === "supported"
      ? "Mark at least one linked supporting passage relevant and resolve any relevant contradictions before marking this claim supported."
      : status === "contradicted"
        ? "Mark at least one linked contradicting passage relevant and resolve any relevant support before marking this claim contradicted."
        : "A mixed assessment requires at least one relevant supporting passage and one relevant contradicting passage."
  };
}
