import { describe, expect, it } from "vitest";

import { happyPathWorkItem, happyPathWorkResult } from "./fixtures";
import {
  executeResearchWorkflowV0,
  MemoryWorkflowIdempotencyStore,
  WorkflowAdapterError,
  WorkflowIdempotencyConflictError,
} from "./pipeline";
import type { AccountResearchAdapter, ResearchAdapterResponse } from "./pipeline";

const happyResponse: ResearchAdapterResponse = {
  result: happyPathWorkResult.results[0],
  metrics: {
    sourceRequests: 2,
    estimatedVariableCostIdr: 0,
    estimatedLlmCostIdr: 750,
  },
};

const execute = (
  adapter: AccountResearchAdapter,
  idempotencyStore = new MemoryWorkflowIdempotencyStore(),
) =>
  executeResearchWorkflowV0(happyPathWorkItem, {
    adapter,
    idempotencyStore,
    backoffMs: () => 0,
  });

describe("research workflow V0 pipeline", () => {
  it("executes a supervised account response and stops at human review", async () => {
    const execution = await execute({ research: async () => happyResponse });

    expect(execution.replayed).toBe(false);
    expect(execution.result.results[0].resultStatus).toBe("ready_for_review");
    expect(execution.result.humanReviewCheckpoint.status).toBe("required");
    expect(execution.result.humanReviewCheckpoint.automatedActivationAllowed).toBe(false);
    expect(execution.result.executionMetrics.sourceRequests).toBe(2);
  });

  it("replays an idempotent run without calling the adapter twice", async () => {
    const store = new MemoryWorkflowIdempotencyStore();
    let calls = 0;
    const adapter = {
      research: async () => {
        calls += 1;
        return happyResponse;
      },
    };

    await execute(adapter, store);
    const replay = await execute(adapter, store);

    expect(calls).toBe(1);
    expect(replay.replayed).toBe(true);
    expect(replay.auditEvents[0].status).toBe("replayed");
  });

  it("rejects reuse of a run id for a different input", async () => {
    const store = new MemoryWorkflowIdempotencyStore();
    const adapter = { research: async () => happyResponse };
    await execute(adapter, store);

    const changedInput = structuredClone(happyPathWorkItem);
    changedInput.requestedBy = "different-operator";

    await expect(
      executeResearchWorkflowV0(changedInput, {
        adapter,
        idempotencyStore: store,
        backoffMs: () => 0,
      }),
    ).rejects.toBeInstanceOf(WorkflowIdempotencyConflictError);
  });

  it("retries transient adapter failures and records retry count", async () => {
    let calls = 0;
    const execution = await execute({
      research: async () => {
        calls += 1;
        if (calls < 3) {
          throw new WorkflowAdapterError("SOURCE_TIMEOUT", true);
        }
        return happyResponse;
      },
    });

    expect(calls).toBe(3);
    expect(execution.result.executionMetrics.retryCount).toBe(2);
    expect(execution.auditEvents.filter((event) => event.status === "retry_scheduled")).toHaveLength(
      2,
    );
  });

  it("represents permanent failure without fabricated evidence", async () => {
    const execution = await execute({
      research: async () => {
        throw new WorkflowAdapterError("SOURCE_PERMISSION_DENIED", false);
      },
    });

    expect(execution.result.results[0]).toMatchObject({
      categoryVerification: null,
      evidence: [],
      resultStatus: "failed",
      safeErrorCodes: ["SOURCE_PERMISSION_DENIED"],
    });
  });

  it("blocks evidence from a source type not approved by the work item", async () => {
    const response = structuredClone(happyResponse);
    response.result.evidence[0].sourceType = "approved_provider";

    const execution = await execute({ research: async () => response });

    expect(execution.result.results[0].resultStatus).toBe("failed");
    expect(execution.result.results[0].safeErrorCodes).toEqual(["UNAPPROVED_SOURCE_TYPE"]);
  });

  it("deduplicates matching evidence and preserves references", async () => {
    const response = structuredClone(happyResponse);
    const duplicate = {
      ...response.result.evidence[0],
      evidenceId: "30000000-0000-4000-8000-000000000099",
    };
    response.result.evidence.push(duplicate);
    response.result.categoryVerification?.evidenceIds.push(duplicate.evidenceId);

    const execution = await execute({ research: async () => response });

    expect(execution.result.results[0].evidence).toHaveLength(2);
    expect(
      execution.auditEvents.find((event) => event.step === "evidence_deduplication")
        ?.recordsAffected,
    ).toBe(1);
  });

  it("converts malformed adapter output into a safe failed result", async () => {
    const execution = await execute({ research: async () => ({ unsafe: "output" }) });

    expect(execution.result.results[0].resultStatus).toBe("failed");
    expect(execution.result.results[0].safeErrorCodes).toEqual(["ADAPTER_OUTPUT_INVALID"]);
  });
});
