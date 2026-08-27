import { describe, expect, it } from "vitest";

import {
  evidenceItemSchema,
  researchWorkItemSchema,
  researchWorkResultSchema,
} from "./contracts";
import {
  conflictingEvidenceWorkResult,
  duplicateAccountWorkItem,
  happyPathWorkItem,
  happyPathWorkResult,
} from "./fixtures";

describe("research workflow V0 contracts", () => {
  it("accepts the fictional happy-path work item and result", () => {
    expect(researchWorkItemSchema.safeParse(happyPathWorkItem).success).toBe(true);
    expect(researchWorkResultSchema.safeParse(happyPathWorkResult).success).toBe(true);
  });

  it("accepts a conflicting-evidence result that stops for more research", () => {
    const parsed = researchWorkResultSchema.parse(conflictingEvidenceWorkResult);

    expect(parsed.results[0].resultStatus).toBe("needs_research");
    expect(parsed.results[0].opportunityPatternDraft).toBeNull();
    expect(parsed.humanReviewCheckpoint.status).toBe("required");
  });

  it("rejects duplicate canonical domains in one work item", () => {
    const parsed = researchWorkItemSchema.safeParse(duplicateAccountWorkItem);

    expect(parsed.success).toBe(false);
  });

  it("rejects verified evidence without reviewer metadata", () => {
    const evidence = {
      ...happyPathWorkResult.results[0].evidence[0],
      verificationStatus: "verified",
    };

    expect(evidenceItemSchema.safeParse(evidence).success).toBe(false);
  });

  it("rejects a signal nomination that references missing evidence", () => {
    const invalidResult = structuredClone(happyPathWorkResult);
    invalidResult.results[0].signalNominations[0].evidenceIds = [
      "90000000-0000-4000-8000-000000000001",
    ];

    expect(researchWorkResultSchema.safeParse(invalidResult).success).toBe(false);
  });

  it("requires a non-automated human-review checkpoint", () => {
    const invalidResult = {
      ...happyPathWorkResult,
      humanReviewCheckpoint: {
        ...happyPathWorkResult.humanReviewCheckpoint,
        automatedActivationAllowed: true,
      },
    };

    expect(researchWorkResultSchema.safeParse(invalidResult).success).toBe(false);
  });

  it("rejects unresolved accounts that nominate an opportunity", () => {
    const invalidResult = structuredClone(happyPathWorkResult);
    const categoryVerification = invalidResult.results[0].categoryVerification;
    if (!categoryVerification) {
      throw new Error("Happy-path fixture requires category verification");
    }
    categoryVerification.status = "unresolved";

    expect(researchWorkResultSchema.safeParse(invalidResult).success).toBe(false);
  });

  it("rejects cross-account evidence references", () => {
    const invalidResult = structuredClone(happyPathWorkResult);
    invalidResult.results[0].evidence[0].accountId =
      "90000000-0000-4000-8000-000000000001";

    expect(researchWorkResultSchema.safeParse(invalidResult).success).toBe(false);
  });

  it("accepts a failed account without fabricated evidence", () => {
    const failedResult = structuredClone(happyPathWorkResult);
    failedResult.results[0] = {
      recordVersion: 1,
      account: happyPathWorkItem.accounts[0],
      categoryVerification: null,
      evidence: [],
      signalNominations: [],
      opportunityPatternDraft: null,
      resultStatus: "failed",
      safeErrorCodes: ["SOURCE_TIMEOUT"],
    };

    expect(researchWorkResultSchema.safeParse(failedResult).success).toBe(true);
  });

  it("binds result records to explicit customer, playbook, and source versions", () => {
    const wrongCustomer = structuredClone(happyPathWorkResult);
    delete (wrongCustomer as Partial<typeof wrongCustomer>).customerId;
    expect(researchWorkResultSchema.safeParse(wrongCustomer).success).toBe(false);

    const wrongPlaybook = structuredClone(happyPathWorkResult);
    wrongPlaybook.playbookVersionId = "different/playbook/v9";
    expect(researchWorkResultSchema.safeParse(wrongPlaybook).success).toBe(false);

    const unsupportedSource = structuredClone(happyPathWorkResult);
    unsupportedSource.approvedSourceTypes = ["official_company"];
    expect(researchWorkResultSchema.safeParse(unsupportedSource).success).toBe(false);
  });
});
