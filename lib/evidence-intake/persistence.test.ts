import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  fictionalApprovedSource,
  fictionalCollectionRequest,
  fictionalCollectionResponse,
} from "./fixtures";
import { SupervisedManualEvidenceAdapter } from "./manual-adapter";
import {
  fingerprintControlledCollection,
  persistControlledEvidenceCollection,
} from "./persistence";
import { executeControlledEvidenceCollection } from "./pipeline";

describe("server-only evidence collection persistence", () => {
  it("persists one validated collection result through one RPC", async () => {
    const result = await executeControlledEvidenceCollection(
      fictionalCollectionRequest,
      fictionalApprovedSource,
      new SupervisedManualEvidenceAdapter(fictionalCollectionResponse),
      () => new Date("2026-08-27T03:07:00.000Z"),
    );
    const payloadHash = fingerprintControlledCollection(result);
    const database = {
      rpc: vi.fn().mockResolvedValue({
        data: {
          collectionRunId: result.run.runId,
          status: "completed",
          replayed: false,
          payloadHash,
          documentIds: [result.documents[0].documentId],
          candidateIds: [result.candidates[0].id],
          counts: { documents: 1, candidates: 1, duplicates: 0, auditEvents: 2 },
        },
        error: null,
      }),
    };

    const persisted = await persistControlledEvidenceCollection(database as never, result);
    expect(persisted.status).toBe("completed");
    expect(database.rpc).toHaveBeenCalledTimes(1);
    expect(database.rpc).toHaveBeenCalledWith("record_evidence_collection_v0", {
      p_collection: result,
      p_payload_hash: payloadHash,
    });
  });

  it("sanitizes unexpected persistence errors", async () => {
    const result = await executeControlledEvidenceCollection(
      fictionalCollectionRequest,
      fictionalApprovedSource,
      new SupervisedManualEvidenceAdapter(fictionalCollectionResponse),
      () => new Date("2026-08-27T03:07:00.000Z"),
    );
    const database = {
      rpc: vi.fn().mockResolvedValue({ data: null, error: { message: "secret credential" } }),
    };
    await expect(
      persistControlledEvidenceCollection(database as never, result),
    ).rejects.toMatchObject({ safeCode: "EVIDENCE_COLLECTION_PERSISTENCE_FAILED" });
  });

  it.each(["approved", "rejected"] as const)(
    "refuses to persist a candidate already marked %s without calling the RPC",
    async (status) => {
      const result = await executeControlledEvidenceCollection(
        fictionalCollectionRequest,
        fictionalApprovedSource,
        new SupervisedManualEvidenceAdapter(fictionalCollectionResponse),
        () => new Date("2026-08-27T03:07:00.000Z"),
      );
      result.candidates[0] = {
        ...result.candidates[0],
        status,
        statusReason: "A terminal decision must be written through human review.",
        reviewerId: "bypassed-reviewer",
        reviewedAt: "2026-08-27T03:08:00.000Z",
      };
      const database = { rpc: vi.fn() };

      await expect(
        persistControlledEvidenceCollection(database as never, result),
      ).rejects.toThrow(/immutable human-review boundary/);
      expect(database.rpc).not.toHaveBeenCalled();
    },
  );
});
