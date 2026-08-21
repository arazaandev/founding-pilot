import {
  opportunityAuditEventSchema,
  opportunityDetailSchema,
  opportunitySummarySchema,
} from "./contracts";
import type {
  OpportunityAuditEvent,
  OpportunityDetail,
  OpportunityFilters,
  OpportunitySummary,
} from "./contracts";

export const HARBORLINE_OPPORTUNITY_ID = "50000000-0000-4000-8000-000000000001";

const detail: OpportunityDetail = opportunityDetailSchema.parse({
  summary: {
    id: HARBORLINE_OPPORTUNITY_ID,
    accountName: "Harborline Manufacturing",
    accountDomain: "harborline.example",
    hypothesis:
      "The hiring activity may indicate a cloud-capability change that could be relevant to the customer's modernization service.",
    lifecycleStatus: "human_review",
    reviewStatus: "unreviewed",
    commercialPotential: "unassessed",
    evidenceConfidence: "unassessed",
    recommendedAction: "unassessed",
    evidenceFreshness: "current",
    latestObservationAt: "2026-08-18",
    lastReviewedAt: null,
    humanReviewRequired: true,
    recordVersion: 1,
    fictional: true,
  },
  customer: {
    id: "10000000-0000-4000-8000-000000000001",
    key: "northstar-cloud",
    displayName: "Northstar Cloud (fictional)",
    fictional: true,
  },
  account: {
    id: "20000000-0000-4000-8000-000000000001",
    canonicalName: "Harborline Manufacturing",
    canonicalDomain: "harborline.example",
    countryCode: "ID",
    proposedCategory: "industrial manufacturer",
    categoryVerificationStatus: "eligible",
    categoryVerificationRationale:
      "The fictional official company description identifies an industrial manufacturing business. A contrary archive observation remains visible for human review.",
  },
  playbook: {
    id: "60000000-0000-4000-8000-000000000001",
    versionKey: "northstar-cloud/cloud-modernization/v0.1",
    name: "Cloud modernization playbook",
    workflowVersion: "research-v0.1.0",
    contractVersion: "0.1.0",
  },
  workflowRun: {
    id: "00000000-0000-4000-8000-000000000001",
    status: "completed",
    startedAt: "2026-08-18T03:00:00.000Z",
    completedAt: "2026-08-18T03:07:00.000Z",
    durationMs: 420_000,
    sourceRequests: 3,
    retryCount: 0,
    estimatedVariableCostIdr: 0,
    estimatedLlmCostIdr: 750,
  },
  evidence: [
    {
      id: "30000000-0000-4000-8000-000000000001",
      observedFact:
        "The fictional company page describes Harborline as an industrial manufacturer.",
      sourceUrl: "https://harborline.example/about",
      sourceIdentifier: null,
      sourceType: "official_company",
      publishedAt: null,
      observedAt: "2026-08-18",
      retrievedAt: "2026-08-18T03:05:00.000Z",
      excerpt: "Fictional manufacturer serving regional industrial customers.",
      extractionMethod: "ai_assisted",
      extractionVersion: "extractor-v0.1",
      verificationStatus: "needs_review",
      freshnessStatus: "unknown",
      limitations: ["The fictional page does not establish a live operating company."],
      contradictoryEvidenceIds: [],
      relationships: ["category"],
    },
    {
      id: "30000000-0000-4000-8000-000000000002",
      observedFact:
        "Three fictional cloud-platform vacancies were published during August 2026.",
      sourceUrl: "https://jobs.harborline.example/cloud-platform",
      sourceIdentifier: null,
      sourceType: "job_listing",
      publishedAt: "2026-08-11",
      observedAt: "2026-08-18",
      retrievedAt: "2026-08-18T03:06:00.000Z",
      excerpt: "Three fictional vacancies across platform engineering and cloud operations.",
      extractionMethod: "ai_assisted",
      extractionVersion: "extractor-v0.1",
      verificationStatus: "needs_review",
      freshnessStatus: "current",
      limitations: ["The listings do not say whether the roles are new or replacements."],
      contradictoryEvidenceIds: ["30000000-0000-4000-8000-000000000003"],
      relationships: ["supporting"],
    },
    {
      id: "30000000-0000-4000-8000-000000000003",
      observedFact:
        "A fictional careers archive shows a similar cloud-operations role closed earlier in 2026.",
      sourceUrl: "https://jobs.harborline.example/archive/cloud-operations",
      sourceIdentifier: null,
      sourceType: "job_listing",
      publishedAt: "2026-04-08",
      observedAt: "2026-08-18",
      retrievedAt: "2026-08-18T03:06:30.000Z",
      excerpt: "Archived fictional cloud-operations vacancy.",
      extractionMethod: "manual",
      extractionVersion: "manual-v0.1",
      verificationStatus: "needs_review",
      freshnessStatus: "stale",
      limitations: ["The archive does not explain whether the earlier role was filled."],
      contradictoryEvidenceIds: ["30000000-0000-4000-8000-000000000002"],
      relationships: ["conflicting"],
    },
  ],
  signals: [
    {
      id: "40000000-0000-4000-8000-000000000001",
      definitionKey: "cloud-team-hiring",
      label: "Increased cloud-team hiring activity",
      evidenceIds: ["30000000-0000-4000-8000-000000000002"],
      rationale:
        "Several related vacancies may indicate a change in internal cloud capability needs.",
      nominationStatus: "draft",
    },
  ],
  pattern: {
    relevantService: "Cloud modernization consulting",
    hypothesis:
      "The hiring activity may indicate a cloud-capability change that could be relevant to the customer's modernization service.",
    supportingEvidenceIds: ["30000000-0000-4000-8000-000000000002"],
    conflictingEvidenceIds: ["30000000-0000-4000-8000-000000000003"],
    unknowns: ["Whether an approved modernization project exists"],
    potentialDisqualifiers: ["The company may intend to deliver all work internally"],
    alternativeExplanations: ["The vacancies may be routine replacement hiring"],
    verifyNext: [
      "Confirm whether the roles are new headcount and which initiative they support",
    ],
  },
  stakeholderRoles: [
    {
      priority: 1,
      role: "Technology leader",
      reason: "Likely to understand the cloud roadmap and delivery constraints.",
      objective: "Verify whether a modernization initiative exists and how it will be delivered.",
    },
    {
      priority: 2,
      role: "Platform engineering leader",
      reason: "Likely to understand the vacancies and current internal capacity.",
      objective: "Distinguish new capability building from routine replacement hiring.",
    },
  ],
});

const importedAuditEvent: OpportunityAuditEvent = opportunityAuditEventSchema.parse({
  id: "70000000-0000-4000-8000-000000000001",
  opportunityId: HARBORLINE_OPPORTUNITY_ID,
  reviewId: null,
  eventType: "opportunity_imported",
  actor: "fictional-stage-2-fixture",
  occurredAt: "2026-08-18T03:07:00.000Z",
  recordVersion: 1,
  previousValue: null,
  newValue: {
    lifecycleStatus: "human_review",
    reviewStatus: "unreviewed",
    humanReviewRequired: true,
  },
  decisionRationale: null,
});

export function getFictionalOpportunityDetail() {
  return structuredClone(detail);
}

export function getFictionalOpportunitySummary() {
  return opportunitySummarySchema.parse(structuredClone(detail.summary));
}

export function getFictionalAuditHistory() {
  return [structuredClone(importedAuditEvent)];
}

export function listFictionalOpportunities(filters: OpportunityFilters): OpportunitySummary[] {
  const item = getFictionalOpportunitySummary();
  const matches =
    (!filters.reviewStatus || item.reviewStatus === filters.reviewStatus) &&
    (!filters.commercialPotential || item.commercialPotential === filters.commercialPotential) &&
    (!filters.evidenceConfidence || item.evidenceConfidence === filters.evidenceConfidence) &&
    (!filters.recommendedAction || item.recommendedAction === filters.recommendedAction) &&
    (!filters.freshness || item.evidenceFreshness === filters.freshness);

  return matches ? [item] : [];
}
