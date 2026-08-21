import { describe, expect, it } from "vitest";

import { getFictionalAuditHistory, getFictionalOpportunityDetail } from "./fixture";
import { InMemoryOpportunityRepository } from "./in-memory-repository";
import { OpportunityVersionConflictError } from "./repository";
import { validReview } from "./test-fixtures";

function createRepository() {
  return new InMemoryOpportunityRepository({
    opportunities: [getFictionalOpportunityDetail()],
    audits: getFictionalAuditHistory(),
  });
}

describe("opportunity repository contract", () => {
  it("lists and fetches a complete opportunity record", async () => {
    const repository = createRepository();
    const [summary] = await repository.listOpportunities({ reviewStatus: "unreviewed" });
    expect(summary.accountName).toBe("Harborline Manufacturing");
    const detail = await repository.getOpportunity(summary.id);
    expect(detail?.evidence).toHaveLength(3);
    expect(detail?.signals).toHaveLength(1);
  });

  it("preserves commercial potential and evidence confidence separately", async () => {
    const repository = createRepository();
    const opportunity = getFictionalOpportunityDetail();
    const saved = await repository.saveReview(opportunity.summary.id, {
      ...validReview,
      commercialPotential: "high",
      evidenceConfidence: "medium",
    });
    expect(saved.opportunity.commercialPotential).toBe("high");
    expect(saved.opportunity.evidenceConfidence).toBe("medium");
    expect(saved.review.commercialPotential).toBe("high");
    expect(saved.review.evidenceConfidence).toBe("medium");
  });

  it("writes immutable review history and a complete before/after audit event", async () => {
    const repository = createRepository();
    const opportunity = getFictionalOpportunityDetail();
    const saved = await repository.saveReview(opportunity.summary.id, validReview);
    const reviews = await repository.readReviewHistory(opportunity.summary.id);
    const audits = await repository.readAuditEvents(opportunity.summary.id);

    expect(reviews[0].id).toBe(saved.review.id);
    expect(saved.review.previousRecordVersion).toBe(1);
    expect(saved.review.resultingRecordVersion).toBe(2);
    expect(saved.auditEvent.previousValue).toMatchObject({
      commercialPotential: "unassessed",
      evidenceConfidence: "unassessed",
    });
    expect(saved.auditEvent.newValue).toMatchObject({
      commercialPotential: "high",
      evidenceConfidence: "medium",
    });
    expect(audits[0].reviewId).toBe(saved.review.id);
  });

  it("rejects a stale record version", async () => {
    const repository = createRepository();
    const opportunity = getFictionalOpportunityDetail();
    await repository.saveReview(opportunity.summary.id, validReview);
    await expect(repository.saveReview(opportunity.summary.id, validReview)).rejects.toBeInstanceOf(
      OpportunityVersionConflictError,
    );
  });
});
