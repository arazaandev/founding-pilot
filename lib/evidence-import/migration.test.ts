import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "supabase", "migrations", "006_controlled_stage1_import_v0.sql"),
  "utf8",
);
const hardeningSql = readFileSync(
  join(process.cwd(), "supabase", "migrations", "008_harden_controlled_evidence_boundaries_v0.sql"),
  "utf8",
);

describe("controlled Stage 1 import migration", () => {
  it("defines a genuine server-only transaction RPC and durable idempotency", () => {
    expect(sql).toContain("function public.import_research_work_result_v0");
    expect(sql).toContain("pg_advisory_xact_lock");
    expect(sql).toContain("opportunity_import_runs_source_run_unique");
    expect(sql).toContain("packet_hash");
    expect(sql).toContain("completion_payload");
    expect(sql).toContain("grant execute on function public.import_research_work_result_v0(jsonb, text) to service_role");
  });

  it("creates a human-resolution conflict queue without changing review rows", () => {
    expect(sql).toContain("create table if not exists public.opportunity_import_conflicts");
    expect(sql).toContain("existing_opportunity_requires_resolution");
    expect(sql).not.toMatch(/update\s+public\.opportunity_reviews/i);
    expect(sql).not.toMatch(/delete\s+from\s+public\.opportunity_reviews/i);
  });

  it("imports every new opportunity as unassessed and review-required", () => {
    expect(sql).toMatch(/'human_review'[\s\S]*'unreviewed'[\s\S]*'unassessed'[\s\S]*'unassessed'[\s\S]*'unassessed'/);
    expect(sql).not.toMatch(/'contact_now'[\s\S]*insert into public\.opportunities/i);
  });

  it("enables RLS without public policies on every new import table", () => {
    for (const table of [
      "opportunity_import_runs",
      "opportunity_import_conflicts",
      "opportunity_import_audit_events",
    ]) {
      expect(sql).toContain(`alter table public.${table} enable row level security`);
    }
    expect(sql).not.toMatch(/create\s+policy/i);
  });

  it("revalidates import readiness inside the database and hides the unchecked RPC", () => {
    expect(hardeningSql).toContain("IMPORT_HUMAN_REVIEW_BOUNDARY_INVALID");
    expect(hardeningSql).toContain("IMPORT_REVIEW_READY_RESULT_REQUIRED");
    expect(hardeningSql).toContain("IMPORT_VERIFIED_EVIDENCE_REQUIRED");
    expect(hardeningSql).toContain("IMPORT_DRAFT_SIGNAL_REQUIRED");
    expect(hardeningSql).toContain(
      "revoke all on function public.import_research_work_result_v0_unchecked(jsonb, text)",
    );
    expect(hardeningSql).toContain("set search_path = ''");
  });
});
