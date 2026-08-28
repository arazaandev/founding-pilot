import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const migrationPath = join(
  process.cwd(),
  "supabase",
  "migrations",
  "004_opportunity_review_workspace_v0.sql",
);
const sql = readFileSync(migrationPath, "utf8");
const conflictMigrationPath = join(
  process.cwd(),
  "supabase",
  "migrations",
  "005_opportunity_review_conflict_sqlstate.sql",
);
const conflictSql = readFileSync(conflictMigrationPath, "utf8");
const hardeningSql = readFileSync(
  join(process.cwd(), "supabase", "migrations", "008_harden_controlled_evidence_boundaries_v0.sql"),
  "utf8",
);

const requiredTables = [
  "opportunity_customers",
  "opportunity_playbook_versions",
  "opportunity_accounts",
  "opportunity_workflow_runs",
  "opportunity_evidence",
  "opportunities",
  "opportunity_evidence_links",
  "opportunity_signals",
  "opportunity_signal_evidence",
  "opportunity_reviews",
  "opportunity_audit_events",
];

describe("Stage 2 migration contract", () => {
  it("creates the required UUID-keyed, foreign-keyed records", () => {
    for (const table of requiredTables) {
      expect(sql).toContain(`create table if not exists public.${table}`);
      expect(sql).toContain(`alter table public.${table} enable row level security`);
    }
    expect(sql).toMatch(/id uuid primary key/g);
    expect(sql).toContain("foreign key (opportunity_id)");
    expect(sql).toContain("foreign key (evidence_id)");
  });

  it("defines no public policy and protects the review safety rules", () => {
    expect(sql).not.toMatch(/create\s+policy/i);
    expect(sql).toContain("opportunity_reviews_low_confidence_contact_check");
    expect(sql).toContain("opportunity_reviews_rejection_reason_check");
    expect(sql).toContain("opportunity_reviews_postponement_condition_check");
  });

  it("atomically versions review state and records before/after audit values", () => {
    expect(sql).toContain("for update");
    expect(sql).toContain("OPPORTUNITY_VERSION_CONFLICT");
    expect(sql).toContain("new.previous_value := jsonb_build_object");
    expect(sql).toContain("new.new_value := jsonb_build_object");
    expect(sql).toContain("insert into public.opportunity_audit_events");
  });

  it("uses a non-retry SQLSTATE for optimistic conflicts after live verification", () => {
    expect(conflictSql).toContain("create or replace function public.apply_opportunity_review_v0");
    expect(conflictSql).toContain("message = 'OPPORTUNITY_VERSION_CONFLICT'");
    expect(conflictSql).toContain("errcode = 'P0001'");
    expect(conflictSql).not.toContain("errcode = '40001'");
  });

  it("hardens the review trigger function search path", () => {
    expect(hardeningSql).toContain(
      "alter function public.apply_opportunity_review_v0() set search_path = ''",
    );
  });

  it("does not introduce prohibited contact, campaign, mailbox, or billing tables", () => {
    expect(sql).not.toMatch(/create table[^;]+\b(contact|campaign|mailbox|billing)s?\b/i);
    expect(sql).not.toContain("instantly_id");
    expect(sql).not.toContain("crm_id");
  });
});
