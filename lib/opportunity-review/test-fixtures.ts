import type { OpportunityReviewInput } from "./contracts";

export const validReview: OpportunityReviewInput = {
  reviewer: "founder-operator",
  decision: "approve",
  decisionRationale: "The evidence is sufficient to verify the initiative before an approach.",
  commercialPotential: "high",
  evidenceConfidence: "medium",
  recommendedAction: "verify_first",
  verifyNext: ["Confirm whether the vacancies support a funded modernization initiative"],
  resolutionReason: null,
  nextReviewAt: null,
  expectedVersion: 1,
};
