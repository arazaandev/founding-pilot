import {
  opportunityAuditEventSchema,
  opportunityReviewInputSchema,
  opportunityReviewSchema,
  opportunitySummarySchema,
} from "./contracts";
import type {
  OpportunityAuditEvent,
  OpportunityDetail,
  OpportunityFilters,
  OpportunityReview,
  OpportunityReviewInput,
  OpportunitySummary,
} from "./contracts";
import {
  OpportunityNotFoundError,
  OpportunityVersionConflictError,
} from "./repository";
import type { OpportunityRepository, SavedOpportunityReview } from "./repository";

const decisionState = {
  approve: { reviewStatus: "approved", lifecycleStatus: "reviewed" },
  edit: { reviewStatus: "edited", lifecycleStatus: "reviewed" },
  reject: { reviewStatus: "rejected", lifecycleStatus: "rejected" },
  postpone: { reviewStatus: "postponed", lifecycleStatus: "postponed" },
} as const;

export class InMemoryOpportunityRepository implements OpportunityRepository {
  private readonly opportunities = new Map<string, OpportunityDetail>();
  private readonly reviews = new Map<string, OpportunityReview[]>();
  private readonly audits = new Map<string, OpportunityAuditEvent[]>();
  private sequence = 1;

  constructor(seed: {
    opportunities: OpportunityDetail[];
    reviews?: OpportunityReview[];
    audits?: OpportunityAuditEvent[];
  }) {
    for (const opportunity of seed.opportunities) {
      this.opportunities.set(opportunity.summary.id, structuredClone(opportunity));
    }
    for (const review of seed.reviews ?? []) {
      const existing = this.reviews.get(review.opportunityId) ?? [];
      existing.push(structuredClone(review));
      this.reviews.set(review.opportunityId, existing);
    }
    for (const audit of seed.audits ?? []) {
      const existing = this.audits.get(audit.opportunityId) ?? [];
      existing.push(structuredClone(audit));
      this.audits.set(audit.opportunityId, existing);
    }
  }

  async listOpportunities(filters: OpportunityFilters = {}) {
    return [...this.opportunities.values()]
      .map((item) => item.summary)
      .filter(
        (item) =>
          (!filters.reviewStatus || item.reviewStatus === filters.reviewStatus) &&
          (!filters.commercialPotential ||
            item.commercialPotential === filters.commercialPotential) &&
          (!filters.evidenceConfidence ||
            item.evidenceConfidence === filters.evidenceConfidence) &&
          (!filters.recommendedAction ||
            item.recommendedAction === filters.recommendedAction) &&
          (!filters.freshness || item.evidenceFreshness === filters.freshness),
      )
      .map((item) => structuredClone(item));
  }

  async getOpportunity(id: string) {
    const opportunity = this.opportunities.get(id);
    return opportunity ? structuredClone(opportunity) : null;
  }

  async saveReview(
    opportunityId: string,
    rawInput: OpportunityReviewInput,
  ): Promise<SavedOpportunityReview> {
    const input = opportunityReviewInputSchema.parse(rawInput);
    const opportunity = this.opportunities.get(opportunityId);
    if (!opportunity) throw new OpportunityNotFoundError();
    if (opportunity.summary.recordVersion !== input.expectedVersion) {
      throw new OpportunityVersionConflictError();
    }

    const previousValue = {
      lifecycleStatus: opportunity.summary.lifecycleStatus,
      reviewStatus: opportunity.summary.reviewStatus,
      commercialPotential: opportunity.summary.commercialPotential,
      evidenceConfidence: opportunity.summary.evidenceConfidence,
      recommendedAction: opportunity.summary.recommendedAction,
      humanReviewRequired: opportunity.summary.humanReviewRequired,
    };
    const state = decisionState[input.decision];
    const reviewedAt = new Date(Date.UTC(2026, 7, 21, 9, 0, this.sequence)).toISOString();
    const resultingVersion = input.expectedVersion + 1;
    const newValue = {
      lifecycleStatus: state.lifecycleStatus,
      reviewStatus: state.reviewStatus,
      commercialPotential: input.commercialPotential,
      evidenceConfidence: input.evidenceConfidence,
      recommendedAction: input.recommendedAction,
      humanReviewRequired: false,
      verifyNext: input.verifyNext,
      resolutionReason: input.resolutionReason,
      nextReviewAt: input.nextReviewAt,
    };
    const idSuffix = String(this.sequence).padStart(12, "0");
    const reviewId = `80000000-0000-4000-8000-${idSuffix}`;
    const auditId = `90000000-0000-4000-8000-${idSuffix}`;
    this.sequence += 1;

    const review = opportunityReviewSchema.parse({
      ...input,
      id: reviewId,
      opportunityId,
      reviewedAt,
      previousRecordVersion: input.expectedVersion,
      resultingRecordVersion: resultingVersion,
      previousValue,
      newValue,
    });
    const auditEvent = opportunityAuditEventSchema.parse({
      id: auditId,
      opportunityId,
      reviewId,
      eventType: "human_review_saved",
      actor: input.reviewer,
      occurredAt: reviewedAt,
      recordVersion: resultingVersion,
      previousValue,
      newValue,
      decisionRationale: input.decisionRationale,
    });

    opportunity.summary = opportunitySummarySchema.parse({
      ...opportunity.summary,
      lifecycleStatus: state.lifecycleStatus,
      reviewStatus: state.reviewStatus,
      commercialPotential: input.commercialPotential,
      evidenceConfidence: input.evidenceConfidence,
      recommendedAction: input.recommendedAction,
      humanReviewRequired: false,
      lastReviewedAt: reviewedAt,
      recordVersion: resultingVersion,
    });
    this.opportunities.set(opportunityId, opportunity);
    this.reviews.set(opportunityId, [
      review,
      ...(this.reviews.get(opportunityId) ?? []),
    ]);
    this.audits.set(opportunityId, [
      auditEvent,
      ...(this.audits.get(opportunityId) ?? []),
    ]);

    return {
      opportunity: structuredClone(opportunity.summary),
      review: structuredClone(review),
      auditEvent: structuredClone(auditEvent),
    };
  }

  async readReviewHistory(opportunityId: string) {
    return structuredClone(this.reviews.get(opportunityId) ?? []);
  }

  async readAuditEvents(opportunityId: string) {
    return structuredClone(this.audits.get(opportunityId) ?? []);
  }
}
