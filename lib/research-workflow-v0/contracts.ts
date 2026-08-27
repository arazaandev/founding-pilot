import { z } from "zod";

export const RESEARCH_WORKFLOW_V0_CONTRACT_VERSION = "0.2.0" as const;
export const RESEARCH_WORKFLOW_V0_WORKFLOW_VERSION = "research-v0.2.0" as const;

export const REQUIRED_HUMAN_DECISIONS = [
  "source_verification",
  "category_verification",
  "evidence_confidence",
  "commercial_qualification",
  "stakeholder_priority",
  "recommended_action",
  "customer_facing_approval",
] as const;

const identifierSchema = z.string().min(1).max(120);
const isoDateSchema = z.string().date();
const isoDateTimeSchema = z.string().datetime({ offset: true });

export const sourceTypeSchema = z.enum([
  "official_company",
  "official_registry",
  "public_tender",
  "credible_news",
  "job_listing",
  "customer_provided",
  "approved_provider",
]);

export const accountCandidateSchema = z
  .object({
    accountId: z.string().uuid(),
    canonicalName: z.string().min(2).max(200),
    canonicalDomain: z.string().min(3).max(253).toLowerCase(),
    countryCode: z.string().length(2).toUpperCase(),
    proposedCategory: z.string().min(2).max(160),
    sourceReference: z.string().min(1).max(500),
    exclusionKeys: z.array(z.string().min(1).max(160)).max(20).default([]),
  })
  .strict();

export const researchWorkItemSchema = z
  .object({
    contractVersion: z.literal(RESEARCH_WORKFLOW_V0_CONTRACT_VERSION),
    runId: z.string().uuid(),
    customerId: z.string().uuid(),
    playbookVersionId: identifierSchema,
    requestedAt: isoDateTimeSchema,
    requestedBy: identifierSchema,
    approvedSourceTypes: z.array(sourceTypeSchema).min(1),
    accounts: z.array(accountCandidateSchema).min(1).max(25),
  })
  .strict()
  .superRefine((workItem, context) => {
    const accountIds = new Set<string>();
    const domains = new Set<string>();

    for (const [index, account] of workItem.accounts.entries()) {
      if (accountIds.has(account.accountId)) {
        context.addIssue({
          code: "custom",
          message: "Duplicate accountId in work item",
          path: ["accounts", index, "accountId"],
        });
      }

      if (domains.has(account.canonicalDomain)) {
        context.addIssue({
          code: "custom",
          message: "Duplicate canonicalDomain in work item",
          path: ["accounts", index, "canonicalDomain"],
        });
      }

      accountIds.add(account.accountId);
      domains.add(account.canonicalDomain);
    }
  });

export const evidenceItemSchema = z
  .object({
    evidenceId: z.string().uuid(),
    accountId: z.string().uuid(),
    observedFact: z.string().min(5).max(2_000),
    sourceUrl: z.string().url().optional(),
    sourceIdentifier: z.string().min(1).max(500).optional(),
    sourceType: sourceTypeSchema,
    publishedAt: isoDateSchema.nullable(),
    observedAt: isoDateSchema,
    retrievedAt: isoDateTimeSchema,
    excerpt: z.string().min(1).max(2_000).optional(),
    extractionMethod: z.enum(["manual", "ai_assisted", "structured_provider"]),
    extractionVersion: identifierSchema,
    verificationStatus: z.enum(["unverified", "verified", "rejected", "needs_review"]),
    freshnessStatus: z.enum(["current", "stale", "unknown"]),
    limitations: z.array(z.string().min(2).max(800)).max(20).default([]),
    contradictoryEvidenceIds: z.array(z.string().uuid()).max(20).default([]),
    contentHash: z.string().regex(/^[a-f0-9]{64}$/),
    rawSnapshotRef: z.string().min(1).max(500).optional(),
    reviewerId: identifierSchema.optional(),
    reviewedAt: isoDateTimeSchema.optional(),
  })
  .strict()
  .superRefine((evidence, context) => {
    if (!evidence.sourceUrl && !evidence.sourceIdentifier) {
      context.addIssue({
        code: "custom",
        message: "Evidence requires a sourceUrl or sourceIdentifier",
        path: ["sourceUrl"],
      });
    }

    if (
      evidence.verificationStatus === "verified" &&
      (!evidence.reviewerId || !evidence.reviewedAt)
    ) {
      context.addIssue({
        code: "custom",
        message: "Verified evidence requires reviewerId and reviewedAt",
        path: ["verificationStatus"],
      });
    }
  });

export const categoryVerificationDraftSchema = z
  .object({
    status: z.enum(["eligible", "excluded", "unresolved"]),
    evidenceIds: z.array(z.string().uuid()).min(1),
    rationale: z.string().min(5).max(1_500),
    requiresHumanDecision: z.literal(true),
  })
  .strict();

export const signalNominationSchema = z
  .object({
    signalId: z.string().uuid(),
    accountId: z.string().uuid(),
    playbookVersionId: identifierSchema,
    definitionKey: identifierSchema,
    label: z.string().min(2).max(160),
    evidenceIds: z.array(z.string().uuid()).min(1),
    rationale: z.string().min(5).max(1_500),
    nominationStatus: z.literal("draft"),
  })
  .strict();

export const opportunityPatternDraftSchema = z
  .object({
    patternId: z.string().uuid(),
    accountId: z.string().uuid(),
    playbookVersionId: identifierSchema,
    relevantService: z.string().min(2).max(200),
    hypothesis: z.string().min(10).max(3_000),
    supportingSignalIds: z.array(z.string().uuid()).min(1),
    supportingEvidenceIds: z.array(z.string().uuid()).min(1),
    conflictingEvidenceIds: z.array(z.string().uuid()).max(20).default([]),
    unknowns: z.array(z.string().min(2).max(500)).min(1).max(20),
    potentialDisqualifiers: z.array(z.string().min(2).max(500)).max(20),
    alternativeExplanations: z.array(z.string().min(2).max(800)).min(1).max(20),
    verifyNext: z.array(z.string().min(2).max(800)).min(1).max(20),
    draftStatus: z.literal("requires_human_review"),
  })
  .strict();

const executionMetricsSchema = z
  .object({
    startedAt: isoDateTimeSchema,
    completedAt: isoDateTimeSchema,
    durationMs: z.number().int().nonnegative(),
    sourceRequests: z.number().int().nonnegative(),
    retryCount: z.number().int().nonnegative(),
    estimatedVariableCostIdr: z.number().nonnegative(),
    estimatedLlmCostIdr: z.number().nonnegative(),
  })
  .strict();

const humanReviewCheckpointSchema = z
  .object({
    status: z.literal("required"),
    requiredDecisions: z
      .array(z.enum(REQUIRED_HUMAN_DECISIONS))
      .min(7)
      .max(7),
    automatedActivationAllowed: z.literal(false),
  })
  .strict()
  .superRefine((checkpoint, context) => {
    if (new Set(checkpoint.requiredDecisions).size !== 7) {
      context.addIssue({
        code: "custom",
        message: "Every required human decision must appear exactly once",
        path: ["requiredDecisions"],
      });
    }
  });

export const accountResearchResultSchema = z
  .object({
    recordVersion: z.number().int().positive(),
    account: accountCandidateSchema,
    categoryVerification: categoryVerificationDraftSchema.nullable(),
    evidence: z.array(evidenceItemSchema),
    signalNominations: z.array(signalNominationSchema),
    opportunityPatternDraft: opportunityPatternDraftSchema.nullable(),
    resultStatus: z.enum(["ready_for_review", "needs_research", "excluded", "failed"]),
    safeErrorCodes: z.array(z.string().min(1).max(120)).max(20).default([]),
  })
  .strict()
  .superRefine((result, context) => {
    const evidenceIds = new Set(result.evidence.map((item) => item.evidenceId));
    const signalIds = new Set(result.signalNominations.map((signal) => signal.signalId));

    for (const [index, evidence] of result.evidence.entries()) {
      if (evidence.accountId !== result.account.accountId) {
        context.addIssue({
          code: "custom",
          message: "Evidence belongs to a different account",
          path: ["evidence", index, "accountId"],
        });
      }
    }

    const categoryVerification = result.categoryVerification;

    if (categoryVerification) {
      for (const evidenceId of categoryVerification.evidenceIds) {
        if (!evidenceIds.has(evidenceId)) {
          context.addIssue({
            code: "custom",
            message: "Category verification references missing evidence",
            path: ["categoryVerification", "evidenceIds"],
          });
        }
      }
    }

    for (const [index, signal] of result.signalNominations.entries()) {
      if (signal.accountId !== result.account.accountId) {
        context.addIssue({
          code: "custom",
          message: "Signal nomination belongs to a different account",
          path: ["signalNominations", index, "accountId"],
        });
      }

      for (const evidenceId of signal.evidenceIds) {
        if (!evidenceIds.has(evidenceId)) {
          context.addIssue({
            code: "custom",
            message: "Signal nomination references missing evidence",
            path: ["signalNominations", index, "evidenceIds"],
          });
        }
      }
    }

    const pattern = result.opportunityPatternDraft;
    if (pattern) {
      if (pattern.accountId !== result.account.accountId) {
        context.addIssue({
          code: "custom",
          message: "Opportunity pattern belongs to a different account",
          path: ["opportunityPatternDraft", "accountId"],
        });
      }

      for (const signalId of pattern.supportingSignalIds) {
        if (!signalIds.has(signalId)) {
          context.addIssue({
            code: "custom",
            message: "Opportunity pattern references missing signal",
            path: ["opportunityPatternDraft", "supportingSignalIds"],
          });
        }
      }

      for (const evidenceId of [
        ...pattern.supportingEvidenceIds,
        ...pattern.conflictingEvidenceIds,
      ]) {
        if (!evidenceIds.has(evidenceId)) {
          context.addIssue({
            code: "custom",
            message: "Opportunity pattern references missing evidence",
            path: ["opportunityPatternDraft"],
          });
        }
      }
    }

    if (result.resultStatus === "failed") {
      if (
        categoryVerification ||
        result.evidence.length > 0 ||
        result.signalNominations.length > 0 ||
        result.opportunityPatternDraft
      ) {
        context.addIssue({
          code: "custom",
          message: "A failed result cannot contain research conclusions",
          path: ["resultStatus"],
        });
      }

      if (result.safeErrorCodes.length === 0) {
        context.addIssue({
          code: "custom",
          message: "A failed result requires a safe error code",
          path: ["safeErrorCodes"],
        });
      }

      return;
    }

    if (!categoryVerification) {
      context.addIssue({
        code: "custom",
        message: "A non-failed result requires category verification",
        path: ["categoryVerification"],
      });
      return;
    }

    if (
      categoryVerification.status !== "eligible" &&
      (result.signalNominations.length > 0 || result.opportunityPatternDraft)
    ) {
      context.addIssue({
        code: "custom",
        message: "Unresolved or excluded accounts cannot produce signals or opportunity patterns",
        path: ["categoryVerification", "status"],
      });
    }

    if (
      result.resultStatus === "ready_for_review" &&
      (categoryVerification.status !== "eligible" || !result.opportunityPatternDraft)
    ) {
      context.addIssue({
        code: "custom",
        message: "A review-ready result requires eligible category evidence and an opportunity pattern",
        path: ["resultStatus"],
      });
    }
  });

export const researchWorkResultSchema = z
  .object({
    contractVersion: z.literal(RESEARCH_WORKFLOW_V0_CONTRACT_VERSION),
    runId: z.string().uuid(),
    workflowVersion: z.literal(RESEARCH_WORKFLOW_V0_WORKFLOW_VERSION),
    customerId: z.string().uuid(),
    playbookVersionId: identifierSchema,
    approvedSourceTypes: z.array(sourceTypeSchema).min(1),
    results: z.array(accountResearchResultSchema).min(1).max(25),
    executionMetrics: executionMetricsSchema,
    humanReviewCheckpoint: humanReviewCheckpointSchema,
  })
  .strict()
  .superRefine((result, context) => {
    const approvedSourceTypes = new Set(result.approvedSourceTypes);

    for (const [resultIndex, accountResult] of result.results.entries()) {
      for (const [evidenceIndex, evidence] of accountResult.evidence.entries()) {
        if (!approvedSourceTypes.has(evidence.sourceType)) {
          context.addIssue({
            code: "custom",
            message: "Result evidence uses a source type outside the approved boundary",
            path: ["results", resultIndex, "evidence", evidenceIndex, "sourceType"],
          });
        }
      }

      const wrongPlaybook =
        accountResult.signalNominations.some(
          (signal) => signal.playbookVersionId !== result.playbookVersionId,
        ) ||
        (accountResult.opportunityPatternDraft !== null &&
          accountResult.opportunityPatternDraft.playbookVersionId !==
            result.playbookVersionId);

      if (wrongPlaybook) {
        context.addIssue({
          code: "custom",
          message: "Result records must use the declared playbook version",
          path: ["results", resultIndex],
        });
      }
    }
  });

export type ResearchWorkItem = z.infer<typeof researchWorkItemSchema>;
export type AccountCandidate = z.infer<typeof accountCandidateSchema>;
export type AccountResearchResult = z.infer<typeof accountResearchResultSchema>;
export type EvidenceItem = z.infer<typeof evidenceItemSchema>;
export type ResearchWorkResult = z.infer<typeof researchWorkResultSchema>;
export type SourceType = z.infer<typeof sourceTypeSchema>;
