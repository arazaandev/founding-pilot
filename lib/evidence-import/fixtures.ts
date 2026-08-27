import { researchResultImportRequestSchema } from "./contracts";
import { happyPathWorkResult } from "../research-workflow-v0/fixtures";

const verifiedResult = structuredClone(happyPathWorkResult);
for (const evidence of verifiedResult.results[0].evidence) {
  evidence.verificationStatus = "verified";
  evidence.reviewerId = "founder-operator";
  evidence.reviewedAt = "2026-08-18T03:10:00.000Z";
}

export const validResearchResultImportRequest = researchResultImportRequestSchema.parse({
  customer: {
    id: verifiedResult.customerId,
    key: "northstar-cloud",
    displayName: "Northstar Cloud (fictional)",
    fictional: true,
  },
  playbook: {
    versionKey: verifiedResult.playbookVersionId,
    name: "Cloud modernization playbook",
  },
  importedBy: "founder-operator",
  result: verifiedResult,
});
