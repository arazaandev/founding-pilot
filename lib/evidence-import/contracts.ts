import { z } from "zod";

import { researchWorkResultSchema } from "../research-workflow-v0/contracts";

const importCustomerSchema = z
  .object({
    id: z.string().uuid(),
    key: z.string().trim().min(1).max(120),
    displayName: z.string().trim().min(2).max(200),
    fictional: z.boolean(),
  })
  .strict();

const importPlaybookSchema = z
  .object({
    versionKey: z.string().trim().min(1).max(160),
    name: z.string().trim().min(2).max(200),
  })
  .strict();

export const researchResultImportRequestSchema = z
  .object({
    customer: importCustomerSchema,
    playbook: importPlaybookSchema,
    importedBy: z.string().trim().min(2).max(160),
    result: researchWorkResultSchema,
  })
  .strict()
  .superRefine((request, context) => {
    if (request.customer.id !== request.result.customerId) {
      context.addIssue({
        code: "custom",
        message: "Import customer does not match the validated research result",
        path: ["customer", "id"],
      });
    }

    if (request.playbook.versionKey !== request.result.playbookVersionId) {
      context.addIssue({
        code: "custom",
        message: "Import playbook does not match the validated research result",
        path: ["playbook", "versionKey"],
      });
    }

    const accountIds = new Set<string>();
    const domains = new Set<string>();

    for (const [resultIndex, accountResult] of request.result.results.entries()) {
      const accountPath = ["result", "results", resultIndex] as const;

      if (accountIds.has(accountResult.account.accountId)) {
        context.addIssue({
          code: "custom",
          message: "An import cannot contain duplicate account identities",
          path: [...accountPath, "account", "accountId"],
        });
      }
      if (domains.has(accountResult.account.canonicalDomain)) {
        context.addIssue({
          code: "custom",
          message: "An import cannot contain duplicate canonical account domains",
          path: [...accountPath, "account", "canonicalDomain"],
        });
      }
      accountIds.add(accountResult.account.accountId);
      domains.add(accountResult.account.canonicalDomain);

      if (
        accountResult.resultStatus !== "ready_for_review" ||
        accountResult.categoryVerification?.status !== "eligible" ||
        !accountResult.opportunityPatternDraft
      ) {
        context.addIssue({
          code: "custom",
          message: "Every imported account must be complete and ready for human review",
          path: [...accountPath, "resultStatus"],
        });
      }

      const evidenceIds = new Set(accountResult.evidence.map((item) => item.evidenceId));
      for (const [evidenceIndex, evidence] of accountResult.evidence.entries()) {
        const evidencePath = [...accountPath, "evidence", evidenceIndex] as const;
        if (evidence.verificationStatus !== "verified") {
          context.addIssue({
            code: "custom",
            message: "Only founder-verified evidence can enter Stage 2",
            path: [...evidencePath, "verificationStatus"],
          });
        }

        const publishedAt = evidence.publishedAt
          ? Date.parse(`${evidence.publishedAt}T00:00:00.000Z`)
          : null;
        const observedAt = Date.parse(`${evidence.observedAt}T00:00:00.000Z`);
        const retrievedAt = Date.parse(evidence.retrievedAt);
        if (
          (publishedAt !== null && publishedAt > observedAt) ||
          observedAt > retrievedAt
        ) {
          context.addIssue({
            code: "custom",
            message: "Evidence dates must follow publication, observation, retrieval order",
            path: [...evidencePath, "observedAt"],
          });
        }

        for (const contradictoryId of evidence.contradictoryEvidenceIds) {
          if (!evidenceIds.has(contradictoryId)) {
            context.addIssue({
              code: "custom",
              message: "Contradictory evidence must be present in the same account result",
              path: [...evidencePath, "contradictoryEvidenceIds"],
            });
          }
        }
      }
    }

    const startedAt = Date.parse(request.result.executionMetrics.startedAt);
    const completedAt = Date.parse(request.result.executionMetrics.completedAt);
    if (completedAt < startedAt) {
      context.addIssue({
        code: "custom",
        message: "Workflow completion cannot precede its start",
        path: ["result", "executionMetrics", "completedAt"],
      });
    }
  });

const importCountsSchema = z
  .object({
    customers: z.number().int().nonnegative(),
    playbooks: z.number().int().nonnegative(),
    accounts: z.number().int().nonnegative(),
    evidence: z.number().int().nonnegative(),
    signals: z.number().int().nonnegative(),
    opportunities: z.number().int().nonnegative(),
    workflowRuns: z.number().int().nonnegative(),
    auditEvents: z.number().int().nonnegative(),
  })
  .strict();

export const researchResultImportResponseSchema = z
  .object({
    importId: z.string().uuid(),
    sourceRunId: z.string().uuid(),
    status: z.enum(["imported", "conflict"]),
    replayed: z.boolean(),
    packetHash: z.string().regex(/^[a-f0-9]{64}$/),
    opportunityIds: z.array(z.string().uuid()),
    conflictIds: z.array(z.string().uuid()),
    counts: importCountsSchema,
  })
  .strict();

export type ResearchResultImportRequest = z.infer<
  typeof researchResultImportRequestSchema
>;
export type ResearchResultImportResponse = z.infer<
  typeof researchResultImportResponseSchema
>;
