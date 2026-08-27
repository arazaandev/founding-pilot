import { createHash } from "node:crypto";

import { z } from "zod";

import {
  accountResearchResultSchema,
  REQUIRED_HUMAN_DECISIONS,
  RESEARCH_WORKFLOW_V0_CONTRACT_VERSION,
  RESEARCH_WORKFLOW_V0_WORKFLOW_VERSION,
  researchWorkItemSchema,
  researchWorkResultSchema,
} from "./contracts";
import type {
  AccountCandidate,
  AccountResearchResult,
  ResearchWorkItem,
  ResearchWorkResult,
} from "./contracts";

const adapterMetricsSchema = z
  .object({
    sourceRequests: z.number().int().nonnegative(),
    estimatedVariableCostIdr: z.number().nonnegative(),
    estimatedLlmCostIdr: z.number().nonnegative(),
  })
  .strict();

export const researchAdapterResponseSchema = z
  .object({
    result: accountResearchResultSchema,
    metrics: adapterMetricsSchema,
  })
  .strict();

export type ResearchAdapterResponse = z.infer<typeof researchAdapterResponseSchema>;

export type ResearchAdapterContext = {
  workItem: ResearchWorkItem;
  account: AccountCandidate;
  attempt: number;
};

export interface AccountResearchAdapter {
  research(context: ResearchAdapterContext): Promise<unknown>;
}

type StoredRun = {
  inputFingerprint: string;
  result: ResearchWorkResult;
};

export interface WorkflowIdempotencyStore {
  get(runId: string): Promise<StoredRun | undefined>;
  save(runId: string, storedRun: StoredRun): Promise<void>;
}

export class MemoryWorkflowIdempotencyStore implements WorkflowIdempotencyStore {
  private readonly runs = new Map<string, StoredRun>();

  async get(runId: string): Promise<StoredRun | undefined> {
    const stored = this.runs.get(runId);
    return stored ? structuredClone(stored) : undefined;
  }

  async save(runId: string, storedRun: StoredRun): Promise<void> {
    this.runs.set(runId, structuredClone(storedRun));
  }
}

export class WorkflowAdapterError extends Error {
  constructor(
    public readonly safeCode: string,
    public readonly retryable: boolean,
  ) {
    super(safeCode);
    this.name = "WorkflowAdapterError";
  }
}

export class WorkflowIdempotencyConflictError extends Error {
  constructor() {
    super("The runId was already used with a different input payload");
    this.name = "WorkflowIdempotencyConflictError";
  }
}

export type WorkflowAuditEvent = {
  sequence: number;
  runId: string;
  accountId?: string;
  step: "workflow" | "idempotency" | "account_research" | "evidence_deduplication";
  status: "started" | "completed" | "retry_scheduled" | "failed" | "replayed";
  occurredAt: string;
  attempt?: number;
  safeErrorCode?: string;
  recordsAffected?: number;
};

export type WorkflowExecution = {
  result: ResearchWorkResult;
  auditEvents: WorkflowAuditEvent[];
  replayed: boolean;
};

export type WorkflowExecutionOptions = {
  adapter: AccountResearchAdapter;
  idempotencyStore: WorkflowIdempotencyStore;
  maxAttempts?: number;
  backoffMs?: (attempt: number) => number;
  now?: () => Date;
  sleep?: (milliseconds: number) => Promise<void>;
};

const defaultSleep = async (milliseconds: number) => {
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
};

const unique = (values: string[]) => [...new Set(values)];

function normalizeEvidenceDuplicates(result: AccountResearchResult) {
  const normalized = structuredClone(result);
  const evidenceByKey = new Map<string, string>();
  const evidenceKeyById = new Map<string, string>();
  const replacementIds = new Map<string, string>();
  const evidence = [] as AccountResearchResult["evidence"];

  for (const item of normalized.evidence) {
    const locator = item.sourceUrl ?? item.sourceIdentifier ?? "missing-source";
    const evidenceKey = [locator, item.publishedAt ?? item.observedAt, item.contentHash].join("|");
    const previousKeyForId = evidenceKeyById.get(item.evidenceId);

    if (previousKeyForId && previousKeyForId !== evidenceKey) {
      throw new WorkflowAdapterError("DUPLICATE_EVIDENCE_ID", false);
    }

    evidenceKeyById.set(item.evidenceId, evidenceKey);
    const existingEvidenceId = evidenceByKey.get(evidenceKey);

    if (existingEvidenceId) {
      replacementIds.set(item.evidenceId, existingEvidenceId);
      continue;
    }

    evidenceByKey.set(evidenceKey, item.evidenceId);
    evidence.push(item);
  }

  const remap = (ids: string[]) => unique(ids.map((id) => replacementIds.get(id) ?? id));

  normalized.evidence = evidence;
  if (normalized.categoryVerification) {
    normalized.categoryVerification.evidenceIds = remap(
      normalized.categoryVerification.evidenceIds,
    );
  }
  normalized.signalNominations = normalized.signalNominations.map((signal) => ({
    ...signal,
    evidenceIds: remap(signal.evidenceIds),
  }));
  if (normalized.opportunityPatternDraft) {
    normalized.opportunityPatternDraft.supportingEvidenceIds = remap(
      normalized.opportunityPatternDraft.supportingEvidenceIds,
    );
    normalized.opportunityPatternDraft.conflictingEvidenceIds = remap(
      normalized.opportunityPatternDraft.conflictingEvidenceIds,
    );
  }

  return {
    result: accountResearchResultSchema.parse(normalized),
    removedCount: result.evidence.length - evidence.length,
  };
}

function assertAdapterBoundary(
  result: AccountResearchResult,
  account: AccountCandidate,
  workItem: ResearchWorkItem,
) {
  if (
    result.account.accountId !== account.accountId ||
    result.account.canonicalDomain !== account.canonicalDomain
  ) {
    throw new WorkflowAdapterError("ACCOUNT_MISMATCH", false);
  }

  const approvedSourceTypes = new Set(workItem.approvedSourceTypes);
  if (result.evidence.some((item) => !approvedSourceTypes.has(item.sourceType))) {
    throw new WorkflowAdapterError("UNAPPROVED_SOURCE_TYPE", false);
  }

  const hasWrongPlaybook =
    result.signalNominations.some(
      (signal) => signal.playbookVersionId !== workItem.playbookVersionId,
    ) ||
    (result.opportunityPatternDraft !== null &&
      result.opportunityPatternDraft.playbookVersionId !== workItem.playbookVersionId);

  if (hasWrongPlaybook) {
    throw new WorkflowAdapterError("PLAYBOOK_VERSION_MISMATCH", false);
  }
}

function toSafeAdapterError(error: unknown) {
  if (error instanceof WorkflowAdapterError) {
    return error;
  }

  if (error instanceof z.ZodError) {
    return new WorkflowAdapterError("ADAPTER_OUTPUT_INVALID", false);
  }

  return new WorkflowAdapterError("UNEXPECTED_ADAPTER_ERROR", false);
}

function failedAccountResult(
  account: AccountCandidate,
  safeErrorCode: string,
): AccountResearchResult {
  return accountResearchResultSchema.parse({
    recordVersion: 1,
    account,
    categoryVerification: null,
    evidence: [],
    signalNominations: [],
    opportunityPatternDraft: null,
    resultStatus: "failed",
    safeErrorCodes: [safeErrorCode],
  });
}

function fingerprintWorkItem(workItem: ResearchWorkItem) {
  return createHash("sha256").update(JSON.stringify(workItem)).digest("hex");
}

export async function executeResearchWorkflowV0(
  input: unknown,
  options: WorkflowExecutionOptions,
): Promise<WorkflowExecution> {
  const workItem = researchWorkItemSchema.parse(input);
  const now = options.now ?? (() => new Date());
  const sleep = options.sleep ?? defaultSleep;
  const maxAttempts = options.maxAttempts ?? 3;
  const backoffMs = options.backoffMs ?? ((attempt) => 250 * 2 ** (attempt - 1));

  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 5) {
    throw new Error("maxAttempts must be an integer between 1 and 5");
  }

  const inputFingerprint = fingerprintWorkItem(workItem);
  const storedRun = await options.idempotencyStore.get(workItem.runId);
  const auditEvents: WorkflowAuditEvent[] = [];
  let sequence = 0;
  const audit = (event: Omit<WorkflowAuditEvent, "sequence" | "runId" | "occurredAt">) => {
    auditEvents.push({
      sequence: ++sequence,
      runId: workItem.runId,
      occurredAt: now().toISOString(),
      ...event,
    });
  };

  if (storedRun) {
    if (storedRun.inputFingerprint !== inputFingerprint) {
      throw new WorkflowIdempotencyConflictError();
    }

    audit({ step: "idempotency", status: "replayed" });
    return {
      result: researchWorkResultSchema.parse(storedRun.result),
      auditEvents,
      replayed: true,
    };
  }

  const startedAt = now();
  audit({ step: "workflow", status: "started" });

  let sourceRequests = 0;
  let retryCount = 0;
  let estimatedVariableCostIdr = 0;
  let estimatedLlmCostIdr = 0;
  const results: AccountResearchResult[] = [];

  for (const account of workItem.accounts) {
    audit({ accountId: account.accountId, step: "account_research", status: "started" });
    let completed = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const rawResponse = await options.adapter.research({ workItem, account, attempt });
        const response = researchAdapterResponseSchema.parse(rawResponse);
        assertAdapterBoundary(response.result, account, workItem);

        const normalized = normalizeEvidenceDuplicates(response.result);
        sourceRequests += response.metrics.sourceRequests;
        estimatedVariableCostIdr += response.metrics.estimatedVariableCostIdr;
        estimatedLlmCostIdr += response.metrics.estimatedLlmCostIdr;
        results.push(normalized.result);

        if (normalized.removedCount > 0) {
          audit({
            accountId: account.accountId,
            step: "evidence_deduplication",
            status: "completed",
            recordsAffected: normalized.removedCount,
          });
        }

        audit({
          accountId: account.accountId,
          step: "account_research",
          status: "completed",
          attempt,
        });
        completed = true;
        break;
      } catch (error) {
        const safeError = toSafeAdapterError(error);
        const willRetry = safeError.retryable && attempt < maxAttempts;

        if (willRetry) {
          retryCount += 1;
          audit({
            accountId: account.accountId,
            step: "account_research",
            status: "retry_scheduled",
            attempt,
            safeErrorCode: safeError.safeCode,
          });
          const delay = Math.max(0, backoffMs(attempt));
          if (delay > 0) {
            await sleep(delay);
          }
          continue;
        }

        results.push(failedAccountResult(account, safeError.safeCode));
        audit({
          accountId: account.accountId,
          step: "account_research",
          status: "failed",
          attempt,
          safeErrorCode: safeError.safeCode,
        });
        completed = true;
        break;
      }
    }

    if (!completed) {
      results.push(failedAccountResult(account, "RETRY_EXHAUSTED"));
    }
  }

  const completedAt = now();
  const result = researchWorkResultSchema.parse({
    contractVersion: RESEARCH_WORKFLOW_V0_CONTRACT_VERSION,
    runId: workItem.runId,
    workflowVersion: RESEARCH_WORKFLOW_V0_WORKFLOW_VERSION,
    customerId: workItem.customerId,
    playbookVersionId: workItem.playbookVersionId,
    approvedSourceTypes: workItem.approvedSourceTypes,
    results,
    executionMetrics: {
      startedAt: startedAt.toISOString(),
      completedAt: completedAt.toISOString(),
      durationMs: Math.max(0, completedAt.getTime() - startedAt.getTime()),
      sourceRequests,
      retryCount,
      estimatedVariableCostIdr,
      estimatedLlmCostIdr,
    },
    humanReviewCheckpoint: {
      status: "required",
      requiredDecisions: [...REQUIRED_HUMAN_DECISIONS],
      automatedActivationAllowed: false,
    },
  });

  await options.idempotencyStore.save(workItem.runId, { inputFingerprint, result });
  audit({ step: "workflow", status: "completed" });

  return { result, auditEvents, replayed: false };
}
