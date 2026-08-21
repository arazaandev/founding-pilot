import { z } from "zod";

export const FICTIONAL_DEVELOPMENT_NOTICE =
  "Fictional development data — not a customer opportunity or live research result.";

export const assessmentLevels = ["unassessed", "low", "medium", "high"] as const;
export const reviewDecisions = ["approve", "edit", "reject", "postpone"] as const;
export const recommendedActions = [
  "unassessed",
  "contact_now",
  "verify_first",
  "monitor",
  "postpone",
  "do_not_pursue",
] as const;
export const reviewStatuses = [
  "unreviewed",
  "approved",
  "edited",
  "rejected",
  "postponed",
] as const;
export const lifecycleStatuses = [
  "human_review",
  "reviewed",
  "needs_research",
  "rejected",
  "postponed",
] as const;

export const opportunityIdSchema = z.string().uuid();
export const assessmentLevelSchema = z.enum(assessmentLevels);
export const reviewDecisionSchema = z.enum(reviewDecisions);
export const recommendedActionSchema = z.enum(recommendedActions);
export const reviewStatusSchema = z.enum(reviewStatuses);
export const lifecycleStatusSchema = z.enum(lifecycleStatuses);
export const isoDateSchema = z.string().date();
export const isoDateTimeSchema = z.string().datetime({ offset: true });

export const stakeholderRoleSchema = z
  .object({
    priority: z.number().int().positive(),
    role: z.string().trim().min(2).max(160),
    reason: z.string().trim().min(5).max(1_000),
    objective: z.string().trim().min(5).max(1_000),
  })
  .strict();

const opportunityReviewInputFields = {
    reviewer: z.string().trim().min(2, "Reviewer is required.").max(160),
    decision: reviewDecisionSchema,
    decisionRationale: z
      .string()
      .trim()
      .min(10, "Decision rationale must explain the judgment.")
      .max(5_000),
    commercialPotential: z.enum(["low", "medium", "high"]),
    evidenceConfidence: z.enum(["low", "medium", "high"]),
    recommendedAction: z.enum([
      "contact_now",
      "verify_first",
      "monitor",
      "postpone",
      "do_not_pursue",
    ]),
    verifyNext: z
      .array(z.string().trim().min(2).max(800))
      .min(1, "At least one verification step is required.")
      .max(20),
    resolutionReason: z.string().trim().max(2_000).nullable().default(null),
    nextReviewAt: isoDateSchema.nullable().default(null),
    expectedVersion: z.number().int().positive(),
} as const;

function enforceReviewRules(
  review: z.infer<z.ZodObject<typeof opportunityReviewInputFields>>,
  context: z.RefinementCtx,
) {
    if (review.evidenceConfidence === "low" && review.recommendedAction === "contact_now") {
      context.addIssue({
        code: "custom",
        message: "Low evidence confidence cannot support contact now.",
        path: ["recommendedAction"],
      });
    }

    if (review.decision === "reject" && !review.resolutionReason) {
      context.addIssue({
        code: "custom",
        message: "Rejection requires a reason.",
        path: ["resolutionReason"],
      });
    }

    if (
      review.decision === "postpone" &&
      !review.resolutionReason &&
      !review.nextReviewAt
    ) {
      context.addIssue({
        code: "custom",
        message: "Postponement requires a reason or next-review date.",
        path: ["resolutionReason"],
      });
    }
}

export const opportunityReviewInputSchema = z
  .object(opportunityReviewInputFields)
  .strict()
  .superRefine(enforceReviewRules);

export const opportunityReviewSchema = z
  .object({
    ...opportunityReviewInputFields,
    id: z.string().uuid(),
    opportunityId: z.string().uuid(),
    reviewedAt: isoDateTimeSchema,
    previousRecordVersion: z.number().int().positive(),
    resultingRecordVersion: z.number().int().positive(),
    previousValue: z.record(z.string(), z.unknown()),
    newValue: z.record(z.string(), z.unknown()),
  })
  .strict()
  .superRefine(enforceReviewRules);

export const opportunityAuditEventSchema = z
  .object({
    id: z.string().uuid(),
    opportunityId: z.string().uuid(),
    reviewId: z.string().uuid().nullable(),
    eventType: z.enum(["opportunity_imported", "human_review_saved"]),
    actor: z.string().min(1).max(160),
    occurredAt: isoDateTimeSchema,
    recordVersion: z.number().int().positive(),
    previousValue: z.record(z.string(), z.unknown()).nullable(),
    newValue: z.record(z.string(), z.unknown()),
    decisionRationale: z.string().max(5_000).nullable(),
  })
  .strict();

export const opportunitySummarySchema = z
  .object({
    id: z.string().uuid(),
    accountName: z.string().min(2).max(200),
    accountDomain: z.string().min(3).max(253),
    hypothesis: z.string().min(10).max(3_000),
    lifecycleStatus: lifecycleStatusSchema,
    reviewStatus: reviewStatusSchema,
    commercialPotential: assessmentLevelSchema,
    evidenceConfidence: assessmentLevelSchema,
    recommendedAction: recommendedActionSchema,
    evidenceFreshness: z.enum(["current", "stale", "unknown"]),
    latestObservationAt: isoDateSchema.nullable(),
    lastReviewedAt: isoDateTimeSchema.nullable(),
    humanReviewRequired: z.boolean(),
    recordVersion: z.number().int().positive(),
    fictional: z.boolean(),
  })
  .strict();

export const opportunityDetailSchema = z
  .object({
    summary: opportunitySummarySchema,
    customer: z
      .object({
        id: z.string().uuid(),
        key: z.string().min(1).max(120),
        displayName: z.string().min(2).max(200),
        fictional: z.boolean(),
      })
      .strict(),
    account: z
      .object({
        id: z.string().uuid(),
        canonicalName: z.string().min(2).max(200),
        canonicalDomain: z.string().min(3).max(253),
        countryCode: z.string().length(2),
        proposedCategory: z.string().min(2).max(160),
        categoryVerificationStatus: z.enum(["eligible", "excluded", "unresolved"]),
        categoryVerificationRationale: z.string().min(5).max(2_000),
      })
      .strict(),
    playbook: z
      .object({
        id: z.string().uuid(),
        versionKey: z.string().min(1).max(160),
        name: z.string().min(2).max(200),
        workflowVersion: z.string().min(1).max(120),
        contractVersion: z.string().min(1).max(120),
      })
      .strict(),
    workflowRun: z
      .object({
        id: z.string().uuid(),
        status: z.enum(["completed", "partial", "failed"]),
        startedAt: isoDateTimeSchema,
        completedAt: isoDateTimeSchema,
        durationMs: z.number().int().nonnegative(),
        sourceRequests: z.number().int().nonnegative(),
        retryCount: z.number().int().nonnegative(),
        estimatedVariableCostIdr: z.number().nonnegative(),
        estimatedLlmCostIdr: z.number().nonnegative(),
      })
      .strict(),
    evidence: z.array(
      z
        .object({
          id: z.string().uuid(),
          observedFact: z.string().min(5).max(2_000),
          sourceUrl: z.string().url().nullable(),
          sourceIdentifier: z.string().min(1).max(500).nullable(),
          sourceType: z.string().min(1).max(120),
          publishedAt: isoDateSchema.nullable(),
          observedAt: isoDateSchema,
          retrievedAt: isoDateTimeSchema,
          excerpt: z.string().max(2_000).nullable(),
          extractionMethod: z.string().min(1).max(120),
          extractionVersion: z.string().min(1).max(120),
          verificationStatus: z.enum(["unverified", "verified", "rejected", "needs_review"]),
          freshnessStatus: z.enum(["current", "stale", "unknown"]),
          limitations: z.array(z.string().min(2).max(800)).max(20),
          contradictoryEvidenceIds: z.array(z.string().uuid()).max(20),
          relationships: z
            .array(z.enum(["category", "supporting", "conflicting"]))
            .min(1),
        })
        .strict(),
    ),
    signals: z.array(
      z
        .object({
          id: z.string().uuid(),
          definitionKey: z.string().min(1).max(160),
          label: z.string().min(2).max(160),
          rationale: z.string().min(5).max(1_500),
          evidenceIds: z.array(z.string().uuid()).min(1),
          nominationStatus: z.literal("draft"),
        })
        .strict(),
    ),
    pattern: z
      .object({
        relevantService: z.string().min(2).max(200),
        hypothesis: z.string().min(10).max(3_000),
        supportingEvidenceIds: z.array(z.string().uuid()).min(1),
        conflictingEvidenceIds: z.array(z.string().uuid()),
        unknowns: z.array(z.string().min(2).max(800)).min(1),
        potentialDisqualifiers: z.array(z.string().min(2).max(800)),
        alternativeExplanations: z.array(z.string().min(2).max(800)).min(1),
        verifyNext: z.array(z.string().min(2).max(800)).min(1),
      })
      .strict(),
    stakeholderRoles: z.array(stakeholderRoleSchema),
  })
  .strict();

export type AssessmentLevel = z.infer<typeof assessmentLevelSchema>;
export type OpportunityReviewInput = z.infer<typeof opportunityReviewInputSchema>;
export type OpportunityReview = z.infer<typeof opportunityReviewSchema>;
export type OpportunityAuditEvent = z.infer<typeof opportunityAuditEventSchema>;
export type OpportunitySummary = z.infer<typeof opportunitySummarySchema>;
export type OpportunityDetail = z.infer<typeof opportunityDetailSchema>;

export type OpportunityFilters = {
  reviewStatus?: (typeof reviewStatuses)[number];
  commercialPotential?: AssessmentLevel;
  evidenceConfidence?: AssessmentLevel;
  recommendedAction?: (typeof recommendedActions)[number];
  freshness?: "current" | "stale" | "unknown";
};
