import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "supabase", "migrations", "007_controlled_evidence_intake_v0.sql"),
  "utf8",
);
const hardeningSql = readFileSync(
  join(process.cwd(), "supabase", "migrations", "008_harden_controlled_evidence_boundaries_v0.sql"),
  "utf8",
);

const tables = [
  "evidence_source_registry",
  "evidence_collection_runs",
  "evidence_raw_document_metadata",
  "evidence_candidates",
  "evidence_candidate_reviews",
  "evidence_intake_audit_events",
];

describe("controlled evidence intake migration", () => {
  it("creates only the operationally required intake records with RLS", () => {
    for (const table of tables) {
      expect(sql).toContain(`create table if not exists public.${table}`);
      expect(sql).toContain(`alter table public.${table} enable row level security`);
    }
    expect(sql).not.toMatch(/create\s+policy/i);
  });

  it("limits V0 collection to supervised manual and deterministic fixture methods", () => {
    expect(sql).toContain("'supervised_manual', 'deterministic_fixture'");
    expect(sql).not.toMatch(/firecrawl|linkedin|google|captcha|session_scrap/i);
  });

  it("stores metadata and bounded excerpts without a raw page-body field", () => {
    expect(sql).toContain("short_excerpt");
    expect(sql).toContain("storage_reference");
    expect(sql).toContain("retention_expires_at");
    expect(sql).not.toMatch(/raw_(body|content|html)|page_(body|content|html)/i);
  });

  it("protects approval, stale, duplicate, and immutable-review boundaries", () => {
    expect(sql).toContain("evidence_candidates_stale_approval_check");
    expect(sql).toContain("evidence_candidates_duplicate_approval_check");
    expect(sql).toContain("EVIDENCE_CANDIDATE_REVIEW_IMMUTABLE");
    expect(sql).toContain("insert into public.evidence_intake_audit_events");
  });

  it("keeps collection persistence server-only and transaction-capable", () => {
    expect(sql).toContain("function public.record_evidence_collection_v0");
    expect(sql).toContain("pg_advisory_xact_lock");
    expect(sql).toContain("grant execute on function public.record_evidence_collection_v0(jsonb, text) to service_role");
  });

  it("prevents terminal candidate insertion and repeats source policy in PostgreSQL", () => {
    expect(hardeningSql).toContain("EVIDENCE_CANDIDATE_INITIAL_STATE_INVALID");
    expect(hardeningSql).toContain("EVIDENCE_SOURCE_DOMAIN_NOT_ALLOWED");
    expect(hardeningSql).toContain("EVIDENCE_SOURCE_PATH_NOT_ALLOWED");
    expect(hardeningSql).toContain("EVIDENCE_CANDIDATE_DOCUMENT_MISMATCH");
    expect(hardeningSql).toContain(
      "revoke all on function public.record_evidence_collection_v0_unchecked(jsonb, text)",
    );
  });
});
