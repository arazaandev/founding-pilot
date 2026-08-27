import "server-only";

import { createHash } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  controlledCollectionPersistenceResponseSchema,
  controlledCollectionResultSchema,
} from "./contracts";
import type {
  ControlledCollectionPersistenceResponse,
  ControlledCollectionResult,
} from "./contracts";

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, child]) => [key, stableValue(child)]),
    );
  }
  return value;
}

export function fingerprintControlledCollection(result: ControlledCollectionResult) {
  return createHash("sha256")
    .update(JSON.stringify(stableValue(result)))
    .digest("hex");
}

export class EvidenceCollectionPersistenceError extends Error {
  constructor(public readonly safeCode: string) {
    super(safeCode);
    this.name = "EvidenceCollectionPersistenceError";
  }
}

function safeCode(error: { message?: string } | null) {
  if (error?.message?.includes("EVIDENCE_COLLECTION_RUN_CONFLICT")) {
    return "EVIDENCE_COLLECTION_RUN_CONFLICT";
  }
  if (error?.message?.includes("EVIDENCE_SOURCE_NOT_APPROVED")) {
    return "EVIDENCE_SOURCE_NOT_APPROVED";
  }
  return "EVIDENCE_COLLECTION_PERSISTENCE_FAILED";
}

export async function persistControlledEvidenceCollection(
  database: SupabaseClient,
  input: unknown,
): Promise<ControlledCollectionPersistenceResponse> {
  const result = controlledCollectionResultSchema.parse(input);
  const payloadHash = fingerprintControlledCollection(result);
  const { data, error } = await database.rpc("record_evidence_collection_v0", {
    p_collection: result,
    p_payload_hash: payloadHash,
  });

  if (error) throw new EvidenceCollectionPersistenceError(safeCode(error));
  return controlledCollectionPersistenceResponseSchema.parse(data);
}
