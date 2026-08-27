import { describe, expect, it } from "vitest";

import {
  fictionalApprovedSource,
  fictionalCollectionRequest,
  fictionalCollectionResponse,
} from "./fixtures";
import { SupervisedManualEvidenceAdapter } from "./manual-adapter";
import {
  EvidenceCollectionAdapterError,
  EvidenceIntakePolicyError,
  executeControlledEvidenceCollection,
} from "./pipeline";

const clock = () => new Date("2026-08-27T03:07:00.000Z");

describe("controlled evidence collection pipeline", () => {
  it("creates a pending candidate from an approved source and permitted domain", async () => {
    const result = await executeControlledEvidenceCollection(
      fictionalCollectionRequest,
      fictionalApprovedSource,
      new SupervisedManualEvidenceAdapter(fictionalCollectionResponse),
      clock,
    );
    expect(result.run.status).toBe("completed");
    expect(result.candidates[0]).toMatchObject({
      status: "pending_verification",
      freshnessStatus: "current",
      reviewerId: null,
    });
  });

  it("rejects an unapproved source before adapter execution", async () => {
    const source = { ...fictionalApprovedSource, enabled: false };
    await expect(
      executeControlledEvidenceCollection(
        fictionalCollectionRequest,
        source,
        new SupervisedManualEvidenceAdapter(fictionalCollectionResponse),
        clock,
      ),
    ).rejects.toEqual(new EvidenceIntakePolicyError("SOURCE_NOT_APPROVED"));
  });

  it("rejects an unknown source domain and a path outside the registry boundary", async () => {
    const unknownDomain = structuredClone(fictionalCollectionResponse);
    unknownDomain.documents[0].sourceUrl = "https://unknown.example/allowed/about";
    await expect(
      executeControlledEvidenceCollection(
        fictionalCollectionRequest,
        fictionalApprovedSource,
        new SupervisedManualEvidenceAdapter(unknownDomain),
        clock,
      ),
    ).rejects.toMatchObject({ safeCode: "SOURCE_DOMAIN_NOT_ALLOWED" });

    const wrongPath = structuredClone(fictionalCollectionResponse);
    wrongPath.documents[0].sourceUrl = "https://fixture-source.example/private/about";
    await expect(
      executeControlledEvidenceCollection(
        fictionalCollectionRequest,
        fictionalApprovedSource,
        new SupervisedManualEvidenceAdapter(wrongPath),
        clock,
      ),
    ).rejects.toMatchObject({ safeCode: "SOURCE_PATH_NOT_ALLOWED" });
  });

  it("detects duplicate locator and hash deterministically", async () => {
    const response = structuredClone(fictionalCollectionResponse);
    response.documents.push({
      ...structuredClone(response.documents[0]),
      documentId: "83000000-0000-4000-8000-000000000002",
      candidateId: "84000000-0000-4000-8000-000000000002",
    });
    const result = await executeControlledEvidenceCollection(
      fictionalCollectionRequest,
      fictionalApprovedSource,
      new SupervisedManualEvidenceAdapter(response),
      clock,
    );
    expect(result.candidates[0].duplicateOfCandidateId).toBeNull();
    expect(result.candidates[1]).toMatchObject({
      status: "needs_research",
      duplicateOfCandidateId: result.candidates[0].id,
    });
  });

  it("routes stale evidence to research according to the source freshness policy", async () => {
    const response = structuredClone(fictionalCollectionResponse);
    response.documents[0].publishedAt = "2026-01-01";
    response.documents[0].observedAt = "2026-01-02";
    const result = await executeControlledEvidenceCollection(
      fictionalCollectionRequest,
      fictionalApprovedSource,
      new SupervisedManualEvidenceAdapter(response),
      clock,
    );
    expect(result.candidates[0]).toMatchObject({
      freshnessStatus: "stale",
      status: "needs_research",
      reviewerId: "controlled-intake-policy",
    });
  });

  it("records collection failure time and cost with only a safe code", async () => {
    const result = await executeControlledEvidenceCollection(
      fictionalCollectionRequest,
      fictionalApprovedSource,
      {
        collect: async () => {
          throw new EvidenceCollectionAdapterError("FIXTURE_COLLECTION_FAILED", {
            sourceRequests: 1,
            researchMinutes: 3,
            variableCostIdr: 50,
          });
        },
      },
      clock,
    );
    expect(result).toMatchObject({
      run: {
        status: "failed",
        safeErrorCode: "FIXTURE_COLLECTION_FAILED",
        metrics: { sourceRequests: 1, researchMinutes: 3, variableCostIdr: 50 },
      },
      documents: [],
      candidates: [],
    });
    expect(JSON.stringify(result)).not.toContain("credential");
  });
});
