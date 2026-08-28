import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { opportunityReviewInputSchema } from "../opportunity-review/contracts";
import { SupabaseOpportunityRepository } from "../opportunity-review/supabase-repository";
import type { ResearchResultImportRequest } from "./contracts";
import { validResearchResultImportRequest } from "./fixtures";
import {
  fingerprintResearchResultImport,
  importResearchWorkResult,
} from "./importer";

const integrationEnabled = process.env.CONTROLLED_IMPORT_INTEGRATION_TEST === "true";
const integrationDescribe = integrationEnabled ? describe.sequential : describe.skip;

const IDS = {
  success: {
    customer: "11000000-0000-4000-8000-000000000001",
    account: "21000000-0000-4000-8000-000000000001",
    run: "01000000-0000-4000-8000-000000000001",
    evidence: [
      "31000000-0000-4000-8000-000000000001",
      "31000000-0000-4000-8000-000000000002",
    ],
    signal: "41000000-0000-4000-8000-000000000001",
    pattern: "51000000-0000-4000-8000-000000000001",
  },
  concurrent: {
    customer: "11000000-0000-4000-8000-000000000002",
    account: "21000000-0000-4000-8000-000000000002",
    run: "01000000-0000-4000-8000-000000000002",
    evidence: [
      "31000000-0000-4000-8000-000000000011",
      "31000000-0000-4000-8000-000000000012",
    ],
    signal: "41000000-0000-4000-8000-000000000002",
    pattern: "51000000-0000-4000-8000-000000000002",
  },
  failure: {
    customer: "11000000-0000-4000-8000-000000000003",
    account: "21000000-0000-4000-8000-000000000003",
    run: "01000000-0000-4000-8000-000000000003",
    evidence: [
      "31000000-0000-4000-8000-000000000021",
      "31000000-0000-4000-8000-000000000022",
    ],
    signal: "41000000-0000-4000-8000-000000000003",
    pattern: "51000000-0000-4000-8000-000000000003",
  },
  boundary: {
    customer: "11000000-0000-4000-8000-000000000004",
    account: "21000000-0000-4000-8000-000000000004",
    run: "01000000-0000-4000-8000-000000000004",
    evidence: [
      "31000000-0000-4000-8000-000000000031",
      "31000000-0000-4000-8000-000000000032",
    ],
    signal: "41000000-0000-4000-8000-000000000004",
    pattern: "51000000-0000-4000-8000-000000000004",
  },
} as const;

function requestFor(
  identity: (typeof IDS)[keyof typeof IDS],
  suffix: string,
): ResearchResultImportRequest {
  const request = structuredClone(validResearchResultImportRequest);
  request.customer.id = identity.customer;
  request.customer.key = `controlled-import-${suffix}`;
  request.customer.displayName = `Controlled Import ${suffix} (fictional)`;
  request.result.customerId = identity.customer;
  request.result.runId = identity.run;
  request.result.results[0].recordVersion = 1;
  request.result.results[0].account.accountId = identity.account;
  request.result.results[0].account.canonicalName = `Controlled Import ${suffix} Account`;
  request.result.results[0].account.canonicalDomain = `controlled-import-${suffix}.example`;

  const [firstEvidence, secondEvidence] = request.result.results[0].evidence;
  firstEvidence.evidenceId = identity.evidence[0];
  firstEvidence.accountId = identity.account;
  secondEvidence.evidenceId = identity.evidence[1];
  secondEvidence.accountId = identity.account;
  request.result.results[0].categoryVerification!.evidenceIds = [identity.evidence[0]];
  request.result.results[0].signalNominations[0].signalId = identity.signal;
  request.result.results[0].signalNominations[0].accountId = identity.account;
  request.result.results[0].signalNominations[0].evidenceIds = [identity.evidence[1]];
  request.result.results[0].opportunityPatternDraft!.patternId = identity.pattern;
  request.result.results[0].opportunityPatternDraft!.accountId = identity.account;
  request.result.results[0].opportunityPatternDraft!.supportingSignalIds = [identity.signal];
  request.result.results[0].opportunityPatternDraft!.supportingEvidenceIds = [
    identity.evidence[1],
  ];
  return request;
}

integrationDescribe("controlled import persistence", () => {
  let admin: SupabaseClient;
  let anonymous: SupabaseClient;

  async function removeFixtureCustomers() {
    const customerIds = Object.values(IDS).map((identity) => identity.customer);
    const accountIds = Object.values(IDS).map((identity) => identity.account);
    const runIds = Object.values(IDS).map((identity) => identity.run);
    const opportunityIds = Object.values(IDS).map((identity) => identity.pattern);
    const signalIds = Object.values(IDS).flatMap((identity) => [
      identity.signal,
      identity.signal.replace(/.$/, "9"),
    ]);
    const evidenceIds = Object.values(IDS).flatMap((identity) => [...identity.evidence]);

    await admin.from("opportunity_audit_events").delete().in("opportunity_id", opportunityIds);
    await admin.from("opportunity_reviews").delete().in("opportunity_id", opportunityIds);
    await admin.from("opportunity_signal_evidence").delete().in("signal_id", signalIds);
    await admin.from("opportunity_signals").delete().in("id", signalIds);
    await admin.from("opportunity_evidence_links").delete().in("opportunity_id", opportunityIds);
    await admin.from("opportunities").delete().in("id", opportunityIds);
    await admin.from("opportunity_evidence").delete().in("id", evidenceIds);
    await admin.from("opportunity_workflow_runs").delete().in("id", runIds);
    await admin.from("opportunity_import_runs").delete().in("source_customer_id", customerIds);
    await admin.from("opportunity_accounts").delete().in("id", accountIds);
    await admin.from("opportunity_playbook_versions").delete().in("customer_id", customerIds);
    await admin.from("opportunity_customers").delete().in("id", customerIds);
  }

  beforeAll(async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const anonymousKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    expect(url).toBeTruthy();
    expect(serviceRoleKey).toBeTruthy();
    expect(anonymousKey).toBeTruthy();
    expect(process.env.STAGE2_FORCE_FIXTURE_MODE).not.toBe("true");
    expect(new URL(url!).hostname.split(".")[0]).toBe("icchhxbuxuqzyxuwexyu");

    admin = createClient(url!, serviceRoleKey!, { auth: { persistSession: false } });
    anonymous = createClient(url!, anonymousKey!, { auth: { persistSession: false } });
    await removeFixtureCustomers();
  });

  afterAll(async () => {
    await removeFixtureCustomers();
  });

  it("imports the complete graph, workflow cost, and audit atomically", async () => {
    const request = requestFor(IDS.success, "success");
    const imported = await importResearchWorkResult(admin, request);
    expect(imported).toMatchObject({ status: "imported", replayed: false });
    expect(imported.opportunityIds).toEqual([IDS.success.pattern]);

    const [opportunity, run, importAudits] = await Promise.all([
      admin.from("opportunities").select("*").eq("id", IDS.success.pattern).single(),
      admin.from("opportunity_workflow_runs").select("*").eq("id", IDS.success.run).single(),
      admin
        .from("opportunity_import_audit_events")
        .select("event_type")
        .eq("import_run_id", imported.importId),
    ]);
    expect(opportunity.error).toBeNull();
    expect(opportunity.data).toMatchObject({
      review_status: "unreviewed",
      commercial_potential: "unassessed",
      evidence_confidence: "unassessed",
      recommended_action: "unassessed",
      human_review_required: true,
      source_record_version: 1,
    });
    expect(run.data).toMatchObject({
      estimated_variable_cost_idr: 0,
      estimated_llm_cost_idr: 750,
    });
    expect(importAudits.data).toEqual([{ event_type: "import_completed" }]);
  });

  it("replays exactly without duplicate opportunity, cost, or completion audit", async () => {
    const request = requestFor(IDS.success, "success");
    const replay = await importResearchWorkResult(admin, request);
    expect(replay).toMatchObject({ status: "imported", replayed: true });

    const [opportunities, runs, audits] = await Promise.all([
      admin.from("opportunities").select("id").eq("workflow_run_id", IDS.success.run),
      admin.from("opportunity_workflow_runs").select("id").eq("id", IDS.success.run),
      admin
        .from("opportunity_import_audit_events")
        .select("id")
        .eq("import_run_id", replay.importId)
        .eq("event_type", "import_completed"),
    ]);
    expect(opportunities.data).toHaveLength(1);
    expect(runs.data).toHaveLength(1);
    expect(audits.data).toHaveLength(1);
  });

  it("distinguishes a changed packet and preserves a human review byte-for-byte", async () => {
    const repository = new SupabaseOpportunityRepository(admin);
    await repository.saveReview(
      IDS.success.pattern,
      opportunityReviewInputSchema.parse({
        reviewer: "controlled-import-reviewer",
        decision: "approve",
        decisionRationale:
          "The fictional evidence remains subject to verification before any approach.",
        commercialPotential: "high",
        evidenceConfidence: "medium",
        recommendedAction: "verify_first",
        verifyNext: ["Confirm the fictional initiative scope"],
        resolutionReason: null,
        nextReviewAt: null,
        expectedVersion: 1,
      }),
    );
    const before = await admin
      .from("opportunity_reviews")
      .select("*")
      .eq("opportunity_id", IDS.success.pattern)
      .single();

    const changedSameRun = requestFor(IDS.success, "success");
    changedSameRun.result.results[0].recordVersion = 2;
    const changed = await importResearchWorkResult(admin, changedSameRun);
    expect(changed).toMatchObject({ status: "conflict", replayed: false });

    const reviewedVersion = requestFor(IDS.success, "success");
    reviewedVersion.result.runId = "01000000-0000-4000-8000-000000000011";
    reviewedVersion.result.results[0].recordVersion = 2;
    reviewedVersion.result.results[0].opportunityPatternDraft!.patternId =
      "51000000-0000-4000-8000-000000000011";
    reviewedVersion.result.results[0].signalNominations[0].signalId =
      "41000000-0000-4000-8000-000000000011";
    reviewedVersion.result.results[0].opportunityPatternDraft!.supportingSignalIds = [
      "41000000-0000-4000-8000-000000000011",
    ];
    const reviewedConflict = await importResearchWorkResult(admin, reviewedVersion);
    expect(reviewedConflict).toMatchObject({ status: "conflict", replayed: false });
    const conflictRow = await admin
      .from("opportunity_import_conflicts")
      .select("opportunity_id,conflict_type,resolution_status")
      .eq("id", reviewedConflict.conflictIds[0])
      .single();
    expect(conflictRow.data).toEqual({
      opportunity_id: IDS.success.pattern,
      conflict_type: "existing_opportunity_requires_resolution",
      resolution_status: "pending",
    });

    const after = await admin
      .from("opportunity_reviews")
      .select("*")
      .eq("opportunity_id", IDS.success.pattern)
      .single();
    expect(after.data).toEqual(before.data);
    expect(changed.conflictIds).toHaveLength(1);
  });

  it("serializes concurrent exact imports into one canonical graph", async () => {
    const request = requestFor(IDS.concurrent, "concurrent");
    const results = await Promise.all([
      importResearchWorkResult(admin, request),
      importResearchWorkResult(admin, request),
    ]);
    expect(results.filter((result) => result.replayed)).toHaveLength(1);
    expect(results.filter((result) => !result.replayed)).toHaveLength(1);

    const [opportunities, runs] = await Promise.all([
      admin.from("opportunities").select("id").eq("workflow_run_id", IDS.concurrent.run),
      admin.from("opportunity_workflow_runs").select("id").eq("id", IDS.concurrent.run),
    ]);
    expect(opportunities.data).toHaveLength(1);
    expect(runs.data).toHaveLength(1);
  });

  it("rolls back every related write when a late signal constraint fails", async () => {
    const request = requestFor(IDS.failure, "rollback");
    const duplicateSignal = structuredClone(request.result.results[0].signalNominations[0]);
    duplicateSignal.signalId = duplicateSignal.signalId.replace(/.$/, "9");
    request.result.results[0].signalNominations.push(duplicateSignal);

    await expect(importResearchWorkResult(admin, request)).rejects.toMatchObject({
      safeCode: "RESEARCH_RESULT_IMPORT_FAILED",
    });

    const [customer, account, run, evidence, opportunity, imports] = await Promise.all([
      admin.from("opportunity_customers").select("id").eq("id", IDS.failure.customer),
      admin.from("opportunity_accounts").select("id").eq("id", IDS.failure.account),
      admin.from("opportunity_workflow_runs").select("id").eq("id", IDS.failure.run),
      admin.from("opportunity_evidence").select("id").in("id", [...IDS.failure.evidence]),
      admin.from("opportunities").select("id").eq("id", IDS.failure.pattern),
      admin.from("opportunity_import_runs").select("id").eq("source_run_id", IDS.failure.run),
    ]);
    for (const result of [customer, account, run, evidence, opportunity, imports]) {
      expect(result.data).toEqual([]);
    }
  });

  it("rejects unverified evidence when the RPC is called directly", async () => {
    const request = requestFor(IDS.boundary, "database-boundary");
    request.result.results[0].evidence[0].verificationStatus = "unverified";
    delete request.result.results[0].evidence[0].reviewerId;
    delete request.result.results[0].evidence[0].reviewedAt;

    const response = await admin.rpc("import_research_work_result_v0", {
      p_import: request,
      p_packet_hash: fingerprintResearchResultImport(request),
    });
    expect(response.error?.message).toContain("IMPORT_VERIFIED_EVIDENCE_REQUIRED");

    const imports = await admin
      .from("opportunity_import_runs")
      .select("id")
      .eq("source_run_id", IDS.boundary.run);
    expect(imports.data).toEqual([]);
  });

  it("denies anonymous reads, writes, and import RPC execution", async () => {
    const read = await anonymous.from("opportunity_import_runs").select("id");
    expect(read.error).toBeNull();
    expect(read.data).toEqual([]);

    const write = await anonymous.from("opportunity_import_runs").insert({
      source_run_id: "99000000-0000-4000-8000-000000000001",
      source_customer_id: "99000000-0000-4000-8000-000000000002",
      customer_key: "anonymous-must-fail",
      playbook_version_key: "anonymous/v1",
      workflow_version: "research-v0.2.0",
      contract_version: "0.2.0",
      packet_hash: "a".repeat(64),
      imported_by: "anonymous",
    });
    expect(write.error?.code).toBe("42501");

    const rpc = await anonymous.rpc("import_research_work_result_v0", {
      p_import: {},
      p_packet_hash: "a".repeat(64),
    });
    expect(rpc.error).toBeTruthy();
  });
});
