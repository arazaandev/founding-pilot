import { z } from "zod";

import { sourceTypeSchema } from "../research-workflow-v0/contracts";

const isoDateSchema = z.string().date();
const isoDateTimeSchema = z.string().datetime({ offset: true });
const identifierSchema = z.string().trim().min(1).max(160);

export const evidenceCollectionMethodSchema = z.enum([
  "supervised_manual",
  "deterministic_fixture",
]);

export const evidenceSourceRegistrySchema = z
  .object({
    id: z.string().uuid(),
    sourceKey: identifierSchema,
    displayName: z.string().trim().min(2).max(200),
    sourceType: sourceTypeSchema,
    domain: z.string().trim().toLowerCase().min(3).max(253).nullable(),
    collectionMethod: evidenceCollectionMethodSchema,
    termsAccessStatus: z.enum(["pending_review", "approved", "rejected"]),
    termsReviewedBy: identifierSchema.nullable(),
    termsReviewedAt: isoDateTimeSchema.nullable(),
    permittedPaths: z.array(z.string().startsWith("/").max(500)).max(50),
    freshnessMaxAgeDays: z.number().int().positive().max(3650),
    rateLimitPolicy: z
      .object({
        maxRequests: z.number().int().positive().max(10000),
        windowSeconds: z.number().int().positive().max(86400),
      })
      .strict(),
    retentionPolicy: z.enum([
      "metadata_only",
      "short_excerpt",
      "storage_reference_allowed",
    ]),
    retentionDays: z.number().int().positive().max(3650).nullable(),
    enabled: z.boolean(),
  })
  .strict()
  .superRefine((source, context) => {
    if (
      source.enabled &&
      (source.termsAccessStatus !== "approved" ||
        !source.termsReviewedBy ||
        !source.termsReviewedAt)
    ) {
      context.addIssue({
        code: "custom",
        message: "An enabled source requires an explicit terms and access approval",
        path: ["termsAccessStatus"],
      });
    }

    if (
      source.retentionPolicy === "storage_reference_allowed" &&
      source.retentionDays === null
    ) {
      context.addIssue({
        code: "custom",
        message: "Retained storage references require a deletion period",
        path: ["retentionDays"],
      });
    }
  });

export const controlledCollectionRequestSchema = z
  .object({
    runId: z.string().uuid(),
    sourceId: z.string().uuid(),
    sourceKey: identifierSchema,
    collectionMethod: evidenceCollectionMethodSchema,
    adapterKey: identifierSchema,
    adapterVersion: identifierSchema,
    requestedAt: isoDateTimeSchema,
    collectedBy: identifierSchema,
  })
  .strict();

export const collectedDocumentSchema = z
  .object({
    documentId: z.string().uuid(),
    candidateId: z.string().uuid(),
    sourceCustomerId: z.string().uuid(),
    customerKey: identifierSchema,
    accountId: z.string().uuid(),
    playbookVersionId: identifierSchema,
    canonicalLocator: z.string().trim().min(1).max(2_000),
    pageTitle: z.string().trim().min(2).max(500),
    sourceUrl: z.string().url().optional(),
    sourceIdentifier: z.string().trim().min(1).max(500).optional(),
    sourceType: sourceTypeSchema,
    publishedAt: isoDateSchema.nullable(),
    observedAt: isoDateSchema,
    fetchedAt: isoDateTimeSchema,
    contentHash: z.string().regex(/^[a-f0-9]{64}$/),
    extractionVersion: identifierSchema,
    extractionMethod: z.enum(["manual", "ai_assisted", "structured_provider"]),
    observedFact: z.string().trim().min(5).max(2_000),
    shortExcerpt: z.string().trim().min(1).max(1_000).optional(),
    storageReference: z.string().trim().min(1).max(1_000).optional(),
    limitations: z.array(z.string().trim().min(2).max(800)).max(20),
  })
  .strict()
  .superRefine((document, context) => {
    if (!document.sourceUrl && !document.sourceIdentifier) {
      context.addIssue({
        code: "custom",
        message: "A collected document requires a source URL or identifier",
        path: ["sourceUrl"],
      });
    }

    const publishedAt = document.publishedAt
      ? Date.parse(`${document.publishedAt}T00:00:00.000Z`)
      : null;
    const observedAt = Date.parse(`${document.observedAt}T00:00:00.000Z`);
    const fetchedAt = Date.parse(document.fetchedAt);
    if ((publishedAt !== null && publishedAt > observedAt) || observedAt > fetchedAt) {
      context.addIssue({
        code: "custom",
        message: "Document dates must follow publication, observation, fetch order",
        path: ["observedAt"],
      });
    }
  });

const collectionMetricsSchema = z
  .object({
    sourceRequests: z.number().int().nonnegative(),
    researchMinutes: z.number().int().nonnegative(),
    variableCostIdr: z.number().nonnegative(),
  })
  .strict();

export const collectionAdapterResponseSchema = z
  .object({
    documents: z.array(collectedDocumentSchema).max(100),
    metrics: collectionMetricsSchema,
  })
  .strict();

export const evidenceCandidateStatusSchema = z.enum([
  "collected",
  "extracted",
  "pending_verification",
  "approved",
  "rejected",
  "needs_research",
]);

export const evidenceCandidateSchema = z
  .object({
    id: z.string().uuid(),
    documentId: z.string().uuid(),
    sourceCustomerId: z.string().uuid(),
    customerKey: identifierSchema,
    accountId: z.string().uuid(),
    playbookVersionId: identifierSchema,
    observedFact: z.string().trim().min(5).max(2_000),
    sourceUrl: z.string().url().optional(),
    sourceIdentifier: z.string().trim().min(1).max(500).optional(),
    sourceType: sourceTypeSchema,
    publishedAt: isoDateSchema.nullable(),
    observedAt: isoDateSchema,
    retrievedAt: isoDateTimeSchema,
    excerpt: z.string().trim().min(1).max(1_000).optional(),
    extractionMethod: z.enum(["manual", "ai_assisted", "structured_provider"]),
    extractionVersion: identifierSchema,
    freshnessStatus: z.enum(["current", "stale", "unknown"]),
    limitations: z.array(z.string().trim().min(2).max(800)).max(20),
    contentHash: z.string().regex(/^[a-f0-9]{64}$/),
    status: evidenceCandidateStatusSchema,
    duplicateOfCandidateId: z.string().uuid().nullable(),
    statusReason: z.string().trim().min(2).max(2_000).nullable(),
    reviewerId: identifierSchema.nullable(),
    reviewedAt: isoDateTimeSchema.nullable(),
    candidateVersion: z.number().int().positive(),
  })
  .strict()
  .superRefine((candidate, context) => {
    if (!candidate.sourceUrl && !candidate.sourceIdentifier) {
      context.addIssue({
        code: "custom",
        message: "An evidence candidate requires source provenance",
        path: ["sourceUrl"],
      });
    }

    if (
      ["approved", "rejected", "needs_research"].includes(candidate.status) &&
      (!candidate.reviewerId || !candidate.reviewedAt || !candidate.statusReason)
    ) {
      context.addIssue({
        code: "custom",
        message: "A reviewed candidate requires reviewer, time, and reason",
        path: ["status"],
      });
    }

    if (candidate.status === "approved" && candidate.freshnessStatus === "stale") {
      context.addIssue({
        code: "custom",
        message: "A stale candidate must return to research before approval",
        path: ["freshnessStatus"],
      });
    }

    if (candidate.status === "approved" && candidate.duplicateOfCandidateId) {
      context.addIssue({
        code: "custom",
        message: "A duplicate candidate cannot be approved as canonical evidence",
        path: ["duplicateOfCandidateId"],
      });
    }
  });

export const controlledCollectionResultSchema = z
  .object({
    run: z
      .object({
        ...controlledCollectionRequestSchema.shape,
        status: z.enum(["completed", "failed"]),
        startedAt: isoDateTimeSchema,
        completedAt: isoDateTimeSchema,
        safeErrorCode: z.string().trim().min(1).max(120).nullable(),
        metrics: collectionMetricsSchema,
      })
      .strict(),
    documents: z.array(collectedDocumentSchema).max(100),
    candidates: z.array(evidenceCandidateSchema).max(100),
  })
  .strict()
  .superRefine((result, context) => {
    for (const [candidateIndex, candidate] of result.candidates.entries()) {
      if (candidate.status === "approved" || candidate.status === "rejected") {
        context.addIssue({
          code: "custom",
          message:
            "Collection persistence cannot create a terminal candidate decision; use the immutable human-review boundary",
          path: ["candidates", candidateIndex, "status"],
        });
      }
    }

    if (
      result.run.status === "failed" &&
      (result.documents.length > 0 ||
        result.candidates.length > 0 ||
        !result.run.safeErrorCode)
    ) {
      context.addIssue({
        code: "custom",
        message: "A failed collection retains no document conclusions and requires a safe code",
        path: ["run", "status"],
      });
    }
    if (result.run.status === "completed" && result.run.safeErrorCode !== null) {
      context.addIssue({
        code: "custom",
        message: "A completed collection cannot carry a failure code",
        path: ["run", "safeErrorCode"],
      });
    }
  });

export const controlledCollectionPersistenceResponseSchema = z
  .object({
    collectionRunId: z.string().uuid(),
    status: z.enum(["completed", "failed"]),
    replayed: z.boolean(),
    payloadHash: z.string().regex(/^[a-f0-9]{64}$/),
    documentIds: z.array(z.string().uuid()),
    candidateIds: z.array(z.string().uuid()),
    counts: z
      .object({
        documents: z.number().int().nonnegative(),
        candidates: z.number().int().nonnegative(),
        duplicates: z.number().int().nonnegative(),
        auditEvents: z.number().int().nonnegative(),
      })
      .strict(),
  })
  .strict();

export type EvidenceSourceRegistry = z.infer<typeof evidenceSourceRegistrySchema>;
export type ControlledCollectionRequest = z.infer<typeof controlledCollectionRequestSchema>;
export type CollectedDocument = z.infer<typeof collectedDocumentSchema>;
export type CollectionAdapterResponse = z.infer<typeof collectionAdapterResponseSchema>;
export type EvidenceCandidate = z.infer<typeof evidenceCandidateSchema>;
export type ControlledCollectionResult = z.infer<typeof controlledCollectionResultSchema>;
export type ControlledCollectionPersistenceResponse = z.infer<
  typeof controlledCollectionPersistenceResponseSchema
>;
