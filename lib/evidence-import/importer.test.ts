import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { validResearchResultImportRequest } from "./fixtures";
import {
  fingerprintResearchResultImport,
  importResearchWorkResult,
  ResearchResultImportError,
} from "./importer";

function fakeDatabase(response: { data: unknown; error: { message?: string } | null }) {
  return { rpc: vi.fn().mockResolvedValue(response) };
}

describe("server-only Stage 2 importer", () => {
  it("uses one RPC call with a deterministic packet hash", async () => {
    const packetHash = fingerprintResearchResultImport(validResearchResultImportRequest);
    const database = fakeDatabase({
      data: {
        importId: "80000000-0000-4000-8000-000000000001",
        sourceRunId: validResearchResultImportRequest.result.runId,
        status: "imported",
        replayed: false,
        packetHash,
        opportunityIds: ["50000000-0000-4000-8000-000000000001"],
        conflictIds: [],
        counts: {
          customers: 1,
          playbooks: 1,
          accounts: 1,
          evidence: 2,
          signals: 1,
          opportunities: 1,
          workflowRuns: 1,
          auditEvents: 2,
        },
      },
      error: null,
    });

    const result = await importResearchWorkResult(
      database as never,
      validResearchResultImportRequest,
    );

    expect(result.status).toBe("imported");
    expect(database.rpc).toHaveBeenCalledTimes(1);
    expect(database.rpc).toHaveBeenCalledWith("import_research_work_result_v0", {
      p_import: validResearchResultImportRequest,
      p_packet_hash: packetHash,
    });
  });

  it("distinguishes a changed packet from an exact packet", () => {
    const exact = fingerprintResearchResultImport(validResearchResultImportRequest);
    const changed = structuredClone(validResearchResultImportRequest);
    changed.result.results[0].recordVersion = 2;
    expect(fingerprintResearchResultImport(changed)).not.toBe(exact);
  });

  it("returns only stable safe database errors", async () => {
    const known = fakeDatabase({
      data: null,
      error: { message: "IMPORT_ACCOUNT_IDENTITY_CONFLICT: secret detail" },
    });
    await expect(
      importResearchWorkResult(known as never, validResearchResultImportRequest),
    ).rejects.toMatchObject({ safeCode: "IMPORT_ACCOUNT_IDENTITY_CONFLICT" });

    const unexpected = fakeDatabase({
      data: null,
      error: { message: "password=must-not-leak" },
    });
    await expect(
      importResearchWorkResult(unexpected as never, validResearchResultImportRequest),
    ).rejects.toMatchObject({
      name: ResearchResultImportError.name,
      safeCode: "RESEARCH_RESULT_IMPORT_FAILED",
    });
  });
});
