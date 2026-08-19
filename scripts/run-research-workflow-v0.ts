import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { happyPathWorkItem, happyPathWorkResult } from "../lib/research-workflow-v0/fixtures";
import {
  ManualPacketResearchAdapter,
  manualResearchPacketSchema,
} from "../lib/research-workflow-v0/manual-adapter";
import {
  executeResearchWorkflowV0,
  MemoryWorkflowIdempotencyStore,
} from "../lib/research-workflow-v0/pipeline";

const defaultPacket = {
  workItem: happyPathWorkItem,
  accountResponses: {
    [happyPathWorkItem.accounts[0].accountId]: {
      result: happyPathWorkResult.results[0],
      metrics: {
        sourceRequests: 2,
        estimatedVariableCostIdr: 0,
        estimatedLlmCostIdr: 750,
      },
    },
  },
};

async function loadPacket() {
  const requestedPath = process.argv[2];
  if (!requestedPath) {
    return manualResearchPacketSchema.parse(defaultPacket);
  }

  const absolutePath = resolve(process.cwd(), requestedPath);
  const contents = await readFile(absolutePath, "utf8");
  return manualResearchPacketSchema.parse(JSON.parse(contents));
}

async function main() {
  const packet = await loadPacket();
  const adapter = new ManualPacketResearchAdapter(packet.accountResponses);
  const execution = await executeResearchWorkflowV0(packet.workItem, {
    adapter,
    idempotencyStore: new MemoryWorkflowIdempotencyStore(),
    backoffMs: () => 0,
  });

  process.stdout.write(`${JSON.stringify(execution, null, 2)}\n`);
}

main().catch((error: unknown) => {
  const safeMessage = error instanceof Error ? error.name : "UnknownWorkflowError";
  process.stderr.write(`Workflow V0 failed: ${safeMessage}\n`);
  process.exitCode = 1;
});
