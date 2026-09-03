import { describe, expect, it } from "vitest";

import { researchResultImportRequestSchema } from "./contracts";
import { validResearchResultImportRequest } from "./fixtures";

describe("controlled Stage 1 import contract", () => {
  it("accepts a complete founder-verified ResearchWorkResult", () => {
    expect(
      researchResultImportRequestSchema.safeParse(validResearchResultImportRequest).success,
    ).toBe(true);
  });

  it("rejects invalid or incomplete research packets", () => {
    const invalid = structuredClone(validResearchResultImportRequest);
    invalid.result.results[0].opportunityPatternDraft = null;
    invalid.result.results[0].resultStatus = "needs_research";
    expect(researchResultImportRequestSchema.safeParse(invalid).success).toBe(false);
  });

  it("rejects unknown customer, playbook, and account boundaries", () => {
    const wrongCustomer = structuredClone(validResearchResultImportRequest);
    wrongCustomer.customer.id = "90000000-0000-4000-8000-000000000001";
    expect(researchResultImportRequestSchema.safeParse(wrongCustomer).success).toBe(false);

    const wrongPlaybook = structuredClone(validResearchResultImportRequest);
    wrongPlaybook.playbook.versionKey = "unknown/playbook/v1";
    expect(researchResultImportRequestSchema.safeParse(wrongPlaybook).success).toBe(false);

    const wrongAccount = structuredClone(validResearchResultImportRequest);
    wrongAccount.result.results[0].evidence[0].accountId =
      "90000000-0000-4000-8000-000000000002";
    expect(researchResultImportRequestSchema.safeParse(wrongAccount).success).toBe(false);
  });

  it("rejects an unsupported source type and missing provenance", () => {
    const unsupported = structuredClone(validResearchResultImportRequest) as unknown as {
      result: { results: Array<{ evidence: Array<{ sourceType: string }> }> };
    };
    unsupported.result.results[0].evidence[0].sourceType = "social_profile_scrape";
    expect(researchResultImportRequestSchema.safeParse(unsupported).success).toBe(false);

    const missingProvenance = structuredClone(validResearchResultImportRequest);
    delete missingProvenance.result.results[0].evidence[0].sourceUrl;
    expect(researchResultImportRequestSchema.safeParse(missingProvenance).success).toBe(false);
  });

  it("rejects invalid date order and unsupported versions", () => {
    const invalidDates = structuredClone(validResearchResultImportRequest);
    invalidDates.result.results[0].evidence[0].publishedAt = "2026-08-20";
    invalidDates.result.results[0].evidence[0].observedAt = "2026-08-18";
    expect(researchResultImportRequestSchema.safeParse(invalidDates).success).toBe(false);

    const invalidVersion = structuredClone(validResearchResultImportRequest) as unknown as {
      result: { contractVersion: string };
    };
    invalidVersion.result.contractVersion = "99.0.0";
    expect(researchResultImportRequestSchema.safeParse(invalidVersion).success).toBe(false);
  });

  it("requires founder verification metadata before import", () => {
    const pending = structuredClone(validResearchResultImportRequest);
    pending.result.results[0].evidence[0].verificationStatus = "needs_review";
    delete pending.result.results[0].evidence[0].reviewerId;
    delete pending.result.results[0].evidence[0].reviewedAt;
    expect(researchResultImportRequestSchema.safeParse(pending).success).toBe(false);
  });
});
