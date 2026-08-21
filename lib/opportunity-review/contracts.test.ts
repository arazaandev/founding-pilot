import { describe, expect, it } from "vitest";

import {
  FICTIONAL_DEVELOPMENT_NOTICE,
  opportunityDetailSchema,
  opportunityReviewInputSchema,
} from "./contracts";
import { getFictionalOpportunityDetail } from "./fixture";
import { validReview } from "./test-fixtures";

describe("opportunity review domain", () => {
  it("rejects contact now when evidence confidence is low", () => {
    const result = opportunityReviewInputSchema.safeParse({
      ...validReview,
      evidenceConfidence: "low",
      recommendedAction: "contact_now",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toContain("Low evidence confidence");
  });

  it("requires a rejection reason", () => {
    const result = opportunityReviewInputSchema.safeParse({
      ...validReview,
      decision: "reject",
      recommendedAction: "do_not_pursue",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toContain("Rejection requires");
  });

  it("requires a postponement reason or next-review date", () => {
    expect(
      opportunityReviewInputSchema.safeParse({
        ...validReview,
        decision: "postpone",
        recommendedAction: "postpone",
      }).success,
    ).toBe(false);
    expect(
      opportunityReviewInputSchema.safeParse({
        ...validReview,
        decision: "postpone",
        recommendedAction: "postpone",
        nextReviewAt: "2026-09-21",
      }).success,
    ).toBe(true);
  });

  it("keeps missing information and contradictory evidence visible", () => {
    const detail = opportunityDetailSchema.parse(getFictionalOpportunityDetail());
    expect(detail.pattern.unknowns).toContain("Whether an approved modernization project exists");
    expect(detail.pattern.conflictingEvidenceIds).toHaveLength(1);
    expect(detail.evidence.some((item) => item.contradictoryEvidenceIds.length > 0)).toBe(true);
  });

  it("marks fixture records and the notice as fictional development data", () => {
    expect(getFictionalOpportunityDetail().summary.fictional).toBe(true);
    expect(FICTIONAL_DEVELOPMENT_NOTICE).toBe(
      "Fictional development data — not a customer opportunity or live research result.",
    );
  });
});
