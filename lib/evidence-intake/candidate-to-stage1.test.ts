import { describe, expect, it } from "vitest";

import { manualResearchPacketSchema } from "../research-workflow-v0/manual-adapter";
import { happyPathWorkItem, happyPathWorkResult } from "../research-workflow-v0/fixtures";
import { buildSupervisedPacketFromApprovedCandidates } from "./candidate-to-stage1";
import { approvedCandidatesForHappyPath } from "./fixtures";

function validInput() {
  const result = happyPathWorkResult.results[0];
  return {
    workItem: happyPathWorkItem,
    candidates: structuredClone(approvedCandidatesForHappyPath),
    accountDrafts: [
      {
        recordVersion: result.recordVersion,
        accountId: result.account.accountId,
        evidenceCandidateIds: result.evidence.map((evidence) => evidence.evidenceId),
        categoryVerification: result.categoryVerification!,
        signalNominations: result.signalNominations,
        opportunityPatternDraft: result.opportunityPatternDraft!,
        metrics: {
          sourceRequests: 2,
          estimatedVariableCostIdr: 0,
          estimatedLlmCostIdr: 750,
        },
      },
    ],
  };
}

describe("approved evidence candidate Stage 1 boundary", () => {
  it("transforms approved candidates into a valid supervised Stage 1 packet", () => {
    const packet = buildSupervisedPacketFromApprovedCandidates(validInput());
    expect(manualResearchPacketSchema.safeParse(packet).success).toBe(true);
    const response = packet.accountResponses[happyPathWorkItem.accounts[0].accountId];
    expect(response.result.evidence.every((item) => item.verificationStatus === "verified")).toBe(
      true,
    );
  });

  it.each(["pending_verification", "rejected"] as const)(
    "prevents a %s candidate from entering Stage 1",
    (status) => {
      const input = validInput();
      input.candidates[0].status = status;
      if (status === "pending_verification") {
        input.candidates[0].reviewerId = null;
        input.candidates[0].reviewedAt = null;
        input.candidates[0].statusReason = null;
      }
      expect(() => buildSupervisedPacketFromApprovedCandidates(input)).toThrow(
        "EVIDENCE_CANDIDATE_NOT_APPROVED",
      );
    },
  );

  it("rejects a candidate bound to a different customer, account, or playbook", () => {
    const input = validInput();
    input.candidates[0].sourceCustomerId = "99000000-0000-4000-8000-000000000001";
    expect(() => buildSupervisedPacketFromApprovedCandidates(input)).toThrow(
      "EVIDENCE_CANDIDATE_BOUNDARY_MISMATCH",
    );
  });
});
