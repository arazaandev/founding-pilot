import type {
  OpportunityAuditEvent,
  OpportunityDetail,
  OpportunityFilters,
  OpportunityReview,
  OpportunityReviewInput,
  OpportunitySummary,
} from "./contracts";

export class OpportunityNotFoundError extends Error {
  constructor() {
    super("Opportunity not found");
    this.name = "OpportunityNotFoundError";
  }
}
export class OpportunityVersionConflictError extends Error {
  constructor() {
    super("Opportunity record version conflict");
    this.name = "OpportunityVersionConflictError";
  }
}

export class OpportunityPersistenceError extends Error {
  constructor(public readonly safeCode = "OPPORTUNITY_PERSISTENCE_FAILED") {
    super(safeCode);
    this.name = "OpportunityPersistenceError";
  }
}

export type SavedOpportunityReview = {
  opportunity: OpportunitySummary;
  review: OpportunityReview;
  auditEvent: OpportunityAuditEvent;
};

export interface OpportunityRepository {
  listOpportunities(filters?: OpportunityFilters): Promise<OpportunitySummary[]>;
  getOpportunity(id: string): Promise<OpportunityDetail | null>;
  saveReview(
    opportunityId: string,
    input: OpportunityReviewInput,
  ): Promise<SavedOpportunityReview>;
  readReviewHistory(opportunityId: string): Promise<OpportunityReview[]>;
  readAuditEvents(opportunityId: string): Promise<OpportunityAuditEvent[]>;
}
