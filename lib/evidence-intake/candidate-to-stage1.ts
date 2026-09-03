import { z } from "zod";

import {
  accountResearchResultSchema,
  categoryVerificationDraftSchema,
  opportunityPatternDraftSchema,
  researchWorkItemSchema,
  signalNominationSchema,
} from "../research-workflow-v0/contracts";
import { manualResearchPacketSchema } from "../research-workflow-v0/manual-adapter";
import { evidenceCandidateSchema } from "./contracts";

const accountDraftSchema = z
  .object({
    recordVersion: z.number().int().positive(),
    accountId: z.string().uuid(),
    evidenceCandidateIds: z.array(z.string().uuid()).min(1),
    categoryVerification: categoryVerificationDraftSchema,
    signalNominations: z.array(signalNominationSchema),
    opportunityPatternDraft: opportunityPatternDraftSchema,
    metrics: z
      .object({
        sourceRequests: z.number().int().nonnegative(),
        estimatedVariableCostIdr: z.number().nonnegative(),
        estimatedLlmCostIdr: z.number().nonnegative(),
      })
      .strict(),
  })
  .strict();

export const approvedCandidatePacketInputSchema = z
  .object({
    workItem: researchWorkItemSchema,
    candidates: z.array(evidenceCandidateSchema).min(1),
    accountDrafts: z.array(accountDraftSchema).min(1),
  })
  .strict();

export function buildSupervisedPacketFromApprovedCandidates(input: unknown) {
  const parsed = approvedCandidatePacketInputSchema.parse(input);
  const candidatesById = new Map(parsed.candidates.map((candidate) => [candidate.id, candidate]));
  const accountById = new Map(
    parsed.workItem.accounts.map((account) => [account.accountId, account]),
  );
  const responses: Record<string, unknown> = {};

  for (const draft of parsed.accountDrafts) {
    const account = accountById.get(draft.accountId);
    if (!account) throw new Error("STAGE1_ACCOUNT_BOUNDARY_MISMATCH");

    const candidates = draft.evidenceCandidateIds.map((candidateId) => {
      const candidate = candidatesById.get(candidateId);
      if (!candidate) throw new Error("EVIDENCE_CANDIDATE_NOT_FOUND");
      if (candidate.status !== "approved") {
        throw new Error("EVIDENCE_CANDIDATE_NOT_APPROVED");
      }
      if (
        candidate.sourceCustomerId !== parsed.workItem.customerId ||
        candidate.accountId !== account.accountId ||
        candidate.playbookVersionId !== parsed.workItem.playbookVersionId ||
        !parsed.workItem.approvedSourceTypes.includes(candidate.sourceType)
      ) {
        throw new Error("EVIDENCE_CANDIDATE_BOUNDARY_MISMATCH");
      }
      return candidate;
    });

    const evidence = candidates.map((candidate) => ({
      evidenceId: candidate.id,
      accountId: candidate.accountId,
      observedFact: candidate.observedFact,
      sourceUrl: candidate.sourceUrl,
      sourceIdentifier: candidate.sourceIdentifier,
      sourceType: candidate.sourceType,
      publishedAt: candidate.publishedAt,
      observedAt: candidate.observedAt,
      retrievedAt: candidate.retrievedAt,
      excerpt: candidate.excerpt,
      extractionMethod: candidate.extractionMethod,
      extractionVersion: candidate.extractionVersion,
      verificationStatus: "verified" as const,
      freshnessStatus: candidate.freshnessStatus,
      limitations: candidate.limitations,
      contradictoryEvidenceIds: [],
      contentHash: candidate.contentHash,
      reviewerId: candidate.reviewerId!,
      reviewedAt: candidate.reviewedAt!,
    }));

    const result = accountResearchResultSchema.parse({
      recordVersion: draft.recordVersion,
      account,
      categoryVerification: draft.categoryVerification,
      evidence,
      signalNominations: draft.signalNominations,
      opportunityPatternDraft: draft.opportunityPatternDraft,
      resultStatus: "ready_for_review",
      safeErrorCodes: [],
    });

    responses[account.accountId] = { result, metrics: draft.metrics };
  }

  return manualResearchPacketSchema.parse({
    workItem: parsed.workItem,
    accountResponses: responses,
  });
}
