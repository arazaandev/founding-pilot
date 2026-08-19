import { z } from "zod";

import { researchWorkItemSchema } from "./contracts";
import {
  researchAdapterResponseSchema,
  WorkflowAdapterError,
} from "./pipeline";
import type {
  AccountResearchAdapter,
  ResearchAdapterContext,
  ResearchAdapterResponse,
} from "./pipeline";

export const manualResearchPacketSchema = z
  .object({
    workItem: researchWorkItemSchema,
    accountResponses: z.record(z.string().uuid(), researchAdapterResponseSchema),
  })
  .strict()
  .superRefine((packet, context) => {
    const accountIds = new Set(packet.workItem.accounts.map((account) => account.accountId));

    for (const accountId of accountIds) {
      if (!packet.accountResponses[accountId]) {
        context.addIssue({
          code: "custom",
          message: "Every requested account requires a supervised response",
          path: ["accountResponses", accountId],
        });
      }
    }

    for (const accountId of Object.keys(packet.accountResponses)) {
      if (!accountIds.has(accountId)) {
        context.addIssue({
          code: "custom",
          message: "The packet contains a response for an unrequested account",
          path: ["accountResponses", accountId],
        });
      }
    }
  });

export type ManualResearchPacket = z.infer<typeof manualResearchPacketSchema>;

export class ManualPacketResearchAdapter implements AccountResearchAdapter {
  constructor(private readonly responses: Record<string, ResearchAdapterResponse>) {}

  async research(context: ResearchAdapterContext) {
    const response = this.responses[context.account.accountId];
    if (!response) {
      throw new WorkflowAdapterError("MANUAL_RESPONSE_MISSING", false);
    }

    return structuredClone(response);
  }
}
