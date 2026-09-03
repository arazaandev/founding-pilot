import type {
  CollectionAdapterResponse,
  ControlledCollectionRequest,
  EvidenceCandidate,
  EvidenceSourceRegistry,
} from "./contracts";
import { validResearchResultImportRequest } from "../evidence-import/fixtures";
import { happyPathWorkItem } from "../research-workflow-v0/fixtures";

export const fictionalApprovedSource: EvidenceSourceRegistry = {
  id: "81000000-0000-4000-8000-000000000001",
  sourceKey: "fictional-official-company-source",
  displayName: "Fictional official company source",
  sourceType: "official_company",
  domain: "fixture-source.example",
  collectionMethod: "deterministic_fixture",
  termsAccessStatus: "approved",
  termsReviewedBy: "founder-operator",
  termsReviewedAt: "2026-08-27T03:00:00.000Z",
  permittedPaths: ["/allowed"],
  freshnessMaxAgeDays: 30,
  rateLimitPolicy: { maxRequests: 5, windowSeconds: 60 },
  retentionPolicy: "short_excerpt",
  retentionDays: null,
  enabled: true,
};

export const fictionalCollectionRequest: ControlledCollectionRequest = {
  runId: "82000000-0000-4000-8000-000000000001",
  sourceId: fictionalApprovedSource.id,
  sourceKey: fictionalApprovedSource.sourceKey,
  collectionMethod: "deterministic_fixture",
  adapterKey: "deterministic-fixture-adapter",
  adapterVersion: "fixture-v0.1",
  requestedAt: "2026-08-27T03:05:00.000Z",
  collectedBy: "founder-operator",
};

export const fictionalCollectionResponse: CollectionAdapterResponse = {
  documents: [
    {
      documentId: "83000000-0000-4000-8000-000000000001",
      candidateId: "84000000-0000-4000-8000-000000000001",
      sourceCustomerId: happyPathWorkItem.customerId,
      customerKey: "northstar-cloud",
      accountId: happyPathWorkItem.accounts[0].accountId,
      playbookVersionId: happyPathWorkItem.playbookVersionId,
      canonicalLocator: "https://fixture-source.example/allowed/about",
      pageTitle: "Fictional Harborline company page",
      sourceUrl: "https://fixture-source.example/allowed/about",
      sourceType: "official_company",
      publishedAt: "2026-08-20",
      observedAt: "2026-08-27",
      fetchedAt: "2026-08-27T03:06:00.000Z",
      contentHash: "d".repeat(64),
      extractionVersion: "manual-extraction-v0.1",
      extractionMethod: "manual",
      observedFact: "The fictional page describes an industrial manufacturing company.",
      shortExcerpt: "Fictional manufacturer serving industrial customers.",
      limitations: ["The fixture is not a live company record."],
    },
  ],
  metrics: { sourceRequests: 1, researchMinutes: 4, variableCostIdr: 125 },
};

export const approvedCandidatesForHappyPath: EvidenceCandidate[] =
  validResearchResultImportRequest.result.results[0].evidence.map((evidence) => ({
    id: evidence.evidenceId,
    documentId:
      evidence.evidenceId === "30000000-0000-4000-8000-000000000001"
        ? "83000000-0000-4000-8000-000000000011"
        : "83000000-0000-4000-8000-000000000012",
    sourceCustomerId: happyPathWorkItem.customerId,
    customerKey: "northstar-cloud",
    accountId: evidence.accountId,
    playbookVersionId: happyPathWorkItem.playbookVersionId,
    observedFact: evidence.observedFact,
    sourceUrl: evidence.sourceUrl,
    sourceIdentifier: evidence.sourceIdentifier,
    sourceType: evidence.sourceType,
    publishedAt: evidence.publishedAt,
    observedAt: evidence.observedAt,
    retrievedAt: evidence.retrievedAt,
    excerpt: evidence.excerpt,
    extractionMethod: evidence.extractionMethod,
    extractionVersion: evidence.extractionVersion,
    freshnessStatus: evidence.freshnessStatus,
    limitations: evidence.limitations,
    contentHash: evidence.contentHash,
    status: "approved",
    duplicateOfCandidateId: null,
    statusReason: "Founder verified the fictional factual extraction and provenance.",
    reviewerId: "founder-operator",
    reviewedAt: "2026-08-18T03:10:00.000Z",
    candidateVersion: 2,
  }));
