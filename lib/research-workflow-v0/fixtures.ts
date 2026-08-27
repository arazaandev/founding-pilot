import { REQUIRED_HUMAN_DECISIONS } from "./contracts";
import type { ResearchWorkItem, ResearchWorkResult } from "./contracts";

export const happyPathWorkItem: ResearchWorkItem = {
  contractVersion: "0.2.0",
  runId: "00000000-0000-4000-8000-000000000001",
  customerId: "10000000-0000-4000-8000-000000000001",
  playbookVersionId: "northstar-cloud/cloud-modernization/v0.1",
  requestedAt: "2026-08-18T03:00:00.000Z",
  requestedBy: "founder-operator",
  approvedSourceTypes: ["official_company", "credible_news", "job_listing"],
  accounts: [
    {
      accountId: "20000000-0000-4000-8000-000000000001",
      canonicalName: "Harborline Manufacturing",
      canonicalDomain: "harborline.example",
      countryCode: "ID",
      proposedCategory: "industrial manufacturer",
      sourceReference: "fictional-stage-1-fixture",
      exclusionKeys: [],
    },
  ],
};

export const happyPathWorkResult: ResearchWorkResult = {
  contractVersion: "0.2.0",
  runId: happyPathWorkItem.runId,
  workflowVersion: "research-v0.2.0",
  customerId: happyPathWorkItem.customerId,
  playbookVersionId: happyPathWorkItem.playbookVersionId,
  approvedSourceTypes: happyPathWorkItem.approvedSourceTypes,
  results: [
    {
      recordVersion: 1,
      account: happyPathWorkItem.accounts[0],
      categoryVerification: {
        status: "eligible",
        evidenceIds: ["30000000-0000-4000-8000-000000000001"],
        rationale: "The official company description identifies an industrial manufacturing business.",
        requiresHumanDecision: true,
      },
      evidence: [
        {
          evidenceId: "30000000-0000-4000-8000-000000000001",
          accountId: happyPathWorkItem.accounts[0].accountId,
          observedFact: "The fictional company page describes Harborline as an industrial manufacturer.",
          sourceUrl: "https://harborline.example/about",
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
          contentHash: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        },
        {
          evidenceId: "30000000-0000-4000-8000-000000000002",
          accountId: happyPathWorkItem.accounts[0].accountId,
          observedFact: "Three fictional cloud-platform vacancies were published during August 2026.",
          sourceUrl: "https://jobs.harborline.example/cloud-platform",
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
          contradictoryEvidenceIds: [],
          contentHash: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        },
      ],
      signalNominations: [
        {
          signalId: "40000000-0000-4000-8000-000000000001",
          accountId: happyPathWorkItem.accounts[0].accountId,
          playbookVersionId: happyPathWorkItem.playbookVersionId,
          definitionKey: "cloud-team-hiring",
          label: "Increased cloud-team hiring activity",
          evidenceIds: ["30000000-0000-4000-8000-000000000002"],
          rationale: "Several related vacancies may indicate a change in internal cloud capability needs.",
          nominationStatus: "draft",
        },
      ],
      opportunityPatternDraft: {
        patternId: "50000000-0000-4000-8000-000000000001",
        accountId: happyPathWorkItem.accounts[0].accountId,
        playbookVersionId: happyPathWorkItem.playbookVersionId,
        relevantService: "cloud modernization consulting",
        hypothesis:
          "The hiring activity may indicate a cloud-capability change that could be relevant to the customer's modernization service.",
        supportingSignalIds: ["40000000-0000-4000-8000-000000000001"],
        supportingEvidenceIds: ["30000000-0000-4000-8000-000000000002"],
        conflictingEvidenceIds: [],
        unknowns: ["Whether an approved modernization project exists"],
        potentialDisqualifiers: ["The company may intend to deliver all work internally"],
        alternativeExplanations: ["The vacancies may be routine replacement hiring"],
        verifyNext: ["Confirm whether the roles are new headcount and which initiative they support"],
        draftStatus: "requires_human_review",
      },
      resultStatus: "ready_for_review",
      safeErrorCodes: [],
    },
  ],
  executionMetrics: {
    startedAt: "2026-08-18T03:00:00.000Z",
    completedAt: "2026-08-18T03:07:00.000Z",
    durationMs: 420_000,
    sourceRequests: 2,
    retryCount: 0,
    estimatedVariableCostIdr: 0,
    estimatedLlmCostIdr: 750,
  },
  humanReviewCheckpoint: {
    status: "required",
    requiredDecisions: [...REQUIRED_HUMAN_DECISIONS],
    automatedActivationAllowed: false,
  },
};

export const conflictingEvidenceWorkResult: ResearchWorkResult = {
  ...happyPathWorkResult,
  runId: "00000000-0000-4000-8000-000000000002",
  approvedSourceTypes: [...happyPathWorkResult.approvedSourceTypes, "approved_provider"],
  results: [
    {
      ...happyPathWorkResult.results[0],
      categoryVerification: {
        status: "unresolved",
        evidenceIds: [
          "30000000-0000-4000-8000-000000000001",
          "30000000-0000-4000-8000-000000000003",
        ],
        rationale: "The company page and provider category disagree, so a human must resolve category fit.",
        requiresHumanDecision: true,
      },
      evidence: [
        ...happyPathWorkResult.results[0].evidence,
        {
          evidenceId: "30000000-0000-4000-8000-000000000003",
          accountId: happyPathWorkItem.accounts[0].accountId,
          observedFact: "A fictional provider classifies the company as a software product business.",
          sourceIdentifier: "fictional-provider:harborline-001",
          sourceType: "approved_provider",
          publishedAt: null,
          observedAt: "2026-08-18",
          retrievedAt: "2026-08-18T03:06:30.000Z",
          excerpt: "Software product business",
          extractionMethod: "structured_provider",
          extractionVersion: "provider-adapter-v0.1",
          verificationStatus: "needs_review",
          freshnessStatus: "unknown",
          limitations: ["The provider classification remains fictional and unverified."],
          contradictoryEvidenceIds: ["30000000-0000-4000-8000-000000000001"],
          contentHash: "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
        },
      ],
      signalNominations: [],
      opportunityPatternDraft: null,
      resultStatus: "needs_research",
      safeErrorCodes: ["CATEGORY_CONFLICT"],
    },
  ],
  humanReviewCheckpoint: {
    status: "required",
    requiredDecisions: [...REQUIRED_HUMAN_DECISIONS],
    automatedActivationAllowed: false,
  },
};

export const duplicateAccountWorkItem = {
  ...happyPathWorkItem,
  runId: "00000000-0000-4000-8000-000000000003",
  accounts: [
    happyPathWorkItem.accounts[0],
    {
      ...happyPathWorkItem.accounts[0],
      accountId: "20000000-0000-4000-8000-000000000002",
      canonicalName: "Harborline Manufacturing Duplicate",
    },
  ],
};
