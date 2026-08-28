import "server-only";

import { createHash } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  researchResultImportRequestSchema,
  researchResultImportResponseSchema,
} from "./contracts";
import type {
  ResearchResultImportRequest,
  ResearchResultImportResponse,
} from "./contracts";

const SAFE_DATABASE_CODES = [
  "IMPORT_DATABASE_POLICY_INVALID",
  "IMPORT_HUMAN_REVIEW_BOUNDARY_INVALID",
  "IMPORT_REVIEW_READY_RESULT_REQUIRED",
  "IMPORT_VERIFIED_EVIDENCE_REQUIRED",
  "IMPORT_DRAFT_SIGNAL_REQUIRED",
  "IMPORT_PLAYBOOK_BOUNDARY_INVALID",
  "IMPORT_RECORD_IDENTITY_INVALID",
  "IMPORT_CUSTOMER_IDENTITY_CONFLICT",
  "IMPORT_PLAYBOOK_IDENTITY_CONFLICT",
  "IMPORT_ACCOUNT_IDENTITY_CONFLICT",
  "IMPORT_EVIDENCE_IDENTITY_CONFLICT",
  "IMPORT_OPPORTUNITY_IDENTITY_CONFLICT",
  "IMPORT_SIGNAL_IDENTITY_CONFLICT",
  "IMPORT_PACKET_HASH_INVALID",
] as const;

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

export function fingerprintResearchResultImport(request: ResearchResultImportRequest) {
  return createHash("sha256")
    .update(JSON.stringify(stableValue(request)))
    .digest("hex");
}

export class ResearchResultImportError extends Error {
  constructor(public readonly safeCode: string) {
    super(safeCode);
    this.name = "ResearchResultImportError";
  }
}

function safeDatabaseCode(error: { message?: string; code?: string } | null) {
  if (!error) return null;
  const matched = SAFE_DATABASE_CODES.find((code) => error.message?.includes(code));
  return matched ?? "RESEARCH_RESULT_IMPORT_FAILED";
}

export async function importResearchWorkResult(
  database: SupabaseClient,
  input: unknown,
): Promise<ResearchResultImportResponse> {
  const request = researchResultImportRequestSchema.parse(input);
  const packetHash = fingerprintResearchResultImport(request);
  const { data, error } = await database.rpc("import_research_work_result_v0", {
    p_import: request,
    p_packet_hash: packetHash,
  });

  if (error) {
    throw new ResearchResultImportError(safeDatabaseCode(error)!);
  }

  return researchResultImportResponseSchema.parse(data);
}
