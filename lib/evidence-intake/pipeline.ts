import {
  collectionAdapterResponseSchema,
  controlledCollectionRequestSchema,
  controlledCollectionResultSchema,
  evidenceCandidateSchema,
  evidenceSourceRegistrySchema,
} from "./contracts";
import type {
  CollectionAdapterResponse,
  ControlledCollectionResult,
  EvidenceCandidate,
  EvidenceSourceRegistry,
} from "./contracts";
import type { EvidenceCollectionAdapter } from "./manual-adapter";

export class EvidenceIntakePolicyError extends Error {
  constructor(public readonly safeCode: string) {
    super(safeCode);
    this.name = "EvidenceIntakePolicyError";
  }
}

export class EvidenceCollectionAdapterError extends Error {
  constructor(
    public readonly safeCode: string,
    public readonly metrics: CollectionAdapterResponse["metrics"],
  ) {
    super(safeCode);
    this.name = "EvidenceCollectionAdapterError";
  }
}

function normalizedLocator(locator: string) {
  try {
    const url = new URL(locator);
    url.hash = "";
    url.hostname = url.hostname.toLowerCase();
    return url.toString();
  } catch {
    return locator.trim();
  }
}

function assertSourceBoundary(
  source: EvidenceSourceRegistry,
  request: ReturnType<typeof controlledCollectionRequestSchema.parse>,
) {
  if (!source.enabled || source.termsAccessStatus !== "approved") {
    throw new EvidenceIntakePolicyError("SOURCE_NOT_APPROVED");
  }
  if (source.id !== request.sourceId || source.sourceKey !== request.sourceKey) {
    throw new EvidenceIntakePolicyError("SOURCE_IDENTITY_MISMATCH");
  }
  if (source.collectionMethod !== request.collectionMethod) {
    throw new EvidenceIntakePolicyError("COLLECTION_METHOD_NOT_ALLOWED");
  }
}

function assertDocumentBoundary(
  source: EvidenceSourceRegistry,
  document: CollectionAdapterResponse["documents"][number],
) {
  if (document.sourceType !== source.sourceType) {
    throw new EvidenceIntakePolicyError("SOURCE_TYPE_MISMATCH");
  }

  if (document.sourceUrl) {
    const url = new URL(document.sourceUrl);
    if (
      !source.domain ||
      (url.hostname !== source.domain && !url.hostname.endsWith(`.${source.domain}`))
    ) {
      throw new EvidenceIntakePolicyError("SOURCE_DOMAIN_NOT_ALLOWED");
    }
    if (
      source.permittedPaths.length > 0 &&
      !source.permittedPaths.some((path) => url.pathname.startsWith(path))
    ) {
      throw new EvidenceIntakePolicyError("SOURCE_PATH_NOT_ALLOWED");
    }
  }

  if (document.storageReference && source.retentionPolicy !== "storage_reference_allowed") {
    throw new EvidenceIntakePolicyError("SOURCE_RETENTION_NOT_ALLOWED");
  }
  if (document.shortExcerpt && source.retentionPolicy === "metadata_only") {
    throw new EvidenceIntakePolicyError("SOURCE_EXCERPT_NOT_ALLOWED");
  }
}

function candidateFromDocument(
  document: CollectionAdapterResponse["documents"][number],
  source: EvidenceSourceRegistry,
  duplicateOfCandidateId: string | null,
): EvidenceCandidate {
  const observedAt = Date.parse(`${document.observedAt}T00:00:00.000Z`);
  const fetchedAt = Date.parse(document.fetchedAt);
  const ageDays = Math.floor((fetchedAt - observedAt) / 86_400_000);
  const stale = ageDays > source.freshnessMaxAgeDays;
  const status = duplicateOfCandidateId || stale ? "needs_research" : "pending_verification";
  const statusReason = duplicateOfCandidateId
    ? "Duplicate locator and content hash require canonical-record review."
    : stale
      ? `Observation exceeds the ${source.freshnessMaxAgeDays}-day freshness policy.`
      : null;

  return evidenceCandidateSchema.parse({
    id: document.candidateId,
    documentId: document.documentId,
    sourceCustomerId: document.sourceCustomerId,
    customerKey: document.customerKey,
    accountId: document.accountId,
    playbookVersionId: document.playbookVersionId,
    observedFact: document.observedFact,
    sourceUrl: document.sourceUrl,
    sourceIdentifier: document.sourceIdentifier,
    sourceType: document.sourceType,
    publishedAt: document.publishedAt,
    observedAt: document.observedAt,
    retrievedAt: document.fetchedAt,
    excerpt: document.shortExcerpt,
    extractionMethod: document.extractionMethod,
    extractionVersion: document.extractionVersion,
    freshnessStatus: stale ? "stale" : "current",
    limitations: document.limitations,
    contentHash: document.contentHash,
    status,
    duplicateOfCandidateId,
    statusReason,
    reviewerId: status === "needs_research" ? "controlled-intake-policy" : null,
    reviewedAt: status === "needs_research" ? document.fetchedAt : null,
    candidateVersion: 1,
  });
}

export async function executeControlledEvidenceCollection(
  rawRequest: unknown,
  rawSource: unknown,
  adapter: EvidenceCollectionAdapter,
  now: () => Date = () => new Date(),
): Promise<ControlledCollectionResult> {
  const request = controlledCollectionRequestSchema.parse(rawRequest);
  const source = evidenceSourceRegistrySchema.parse(rawSource);
  assertSourceBoundary(source, request);
  const startedAt = now();

  try {
    const response = collectionAdapterResponseSchema.parse(
      await adapter.collect({ request }),
    );
    const firstCandidateByKey = new Map<string, string>();
    const candidates: EvidenceCandidate[] = [];

    for (const document of response.documents) {
      assertDocumentBoundary(source, document);
      const key = [
        document.sourceCustomerId,
        document.accountId,
        normalizedLocator(document.canonicalLocator),
        document.contentHash,
      ].join("|");
      const duplicateOfCandidateId = firstCandidateByKey.get(key) ?? null;
      const candidate = candidateFromDocument(document, source, duplicateOfCandidateId);
      candidates.push(candidate);
      if (!duplicateOfCandidateId) firstCandidateByKey.set(key, candidate.id);
    }

    return controlledCollectionResultSchema.parse({
      run: {
        ...request,
        status: "completed",
        startedAt: startedAt.toISOString(),
        completedAt: now().toISOString(),
        safeErrorCode: null,
        metrics: response.metrics,
      },
      documents: response.documents,
      candidates,
    });
  } catch (error) {
    if (error instanceof EvidenceIntakePolicyError) throw error;
    const safeError =
      error instanceof EvidenceCollectionAdapterError
        ? error
        : new EvidenceCollectionAdapterError("COLLECTION_ADAPTER_FAILED", {
            sourceRequests: 0,
            researchMinutes: 0,
            variableCostIdr: 0,
          });

    return controlledCollectionResultSchema.parse({
      run: {
        ...request,
        status: "failed",
        startedAt: startedAt.toISOString(),
        completedAt: now().toISOString(),
        safeErrorCode: safeError.safeCode,
        metrics: safeError.metrics,
      },
      documents: [],
      candidates: [],
    });
  }
}
