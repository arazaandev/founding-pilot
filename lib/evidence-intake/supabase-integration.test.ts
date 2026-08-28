import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  fictionalApprovedSource,
  fictionalCollectionRequest,
  fictionalCollectionResponse,
} from "./fixtures";
import { SupervisedManualEvidenceAdapter } from "./manual-adapter";
import {
  fingerprintControlledCollection,
  persistControlledEvidenceCollection,
} from "./persistence";
import {
  EvidenceCollectionAdapterError,
  executeControlledEvidenceCollection,
} from "./pipeline";

const integrationEnabled = process.env.CONTROLLED_INTAKE_INTEGRATION_TEST === "true";
const integrationDescribe = integrationEnabled ? describe.sequential : describe.skip;

const IDS = {
  source: fictionalApprovedSource.id,
  runs: [
    fictionalCollectionRequest.runId,
    "82000000-0000-4000-8000-000000000002",
    "82000000-0000-4000-8000-000000000003",
    "82000000-0000-4000-8000-000000000004",
    "82000000-0000-4000-8000-000000000005",
  ],
  documents: [
    fictionalCollectionResponse.documents[0].documentId,
    "83000000-0000-4000-8000-000000000002",
    "83000000-0000-4000-8000-000000000004",
    "83000000-0000-4000-8000-000000000005",
  ],
  candidates: [
    fictionalCollectionResponse.documents[0].candidateId,
    "84000000-0000-4000-8000-000000000002",
    "84000000-0000-4000-8000-000000000004",
    "84000000-0000-4000-8000-000000000005",
  ],
} as const;

const clock = () => new Date("2026-08-27T03:07:00.000Z");

integrationDescribe("controlled evidence intake persistence", () => {
  let admin: SupabaseClient;
  let anonymous: SupabaseClient;

  async function cleanup() {
    await admin.from("evidence_intake_audit_events").delete().in("collection_run_id", [...IDS.runs]);
    await admin.from("evidence_candidate_reviews").delete().in("candidate_id", [...IDS.candidates]);
    await admin.from("evidence_candidates").delete().in("id", [...IDS.candidates]);
    await admin.from("evidence_raw_document_metadata").delete().in("id", [...IDS.documents]);
    await admin.from("evidence_collection_runs").delete().in("id", [...IDS.runs]);
    await admin.from("evidence_source_registry").delete().eq("id", IDS.source);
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
    await cleanup();
    const sourceInsert = await admin.from("evidence_source_registry").insert({
      id: fictionalApprovedSource.id,
      source_key: fictionalApprovedSource.sourceKey,
      display_name: fictionalApprovedSource.displayName,
      source_type: fictionalApprovedSource.sourceType,
      domain: fictionalApprovedSource.domain,
      collection_method: fictionalApprovedSource.collectionMethod,
      terms_access_status: fictionalApprovedSource.termsAccessStatus,
      terms_reviewed_by: fictionalApprovedSource.termsReviewedBy,
      terms_reviewed_at: fictionalApprovedSource.termsReviewedAt,
      permitted_paths: fictionalApprovedSource.permittedPaths,
      freshness_max_age_days: fictionalApprovedSource.freshnessMaxAgeDays,
      rate_limit_policy: fictionalApprovedSource.rateLimitPolicy,
      retention_policy: fictionalApprovedSource.retentionPolicy,
      retention_days: fictionalApprovedSource.retentionDays,
      enabled: fictionalApprovedSource.enabled,
    });
    expect(sourceInsert.error).toBeNull();
  });

  afterAll(async () => {
    await cleanup();
  });

  it("persists a supervised collection, pending candidate, cost, and audit", async () => {
    const result = await executeControlledEvidenceCollection(
      fictionalCollectionRequest,
      fictionalApprovedSource,
      new SupervisedManualEvidenceAdapter(fictionalCollectionResponse),
      clock,
    );
    const saved = await persistControlledEvidenceCollection(admin, result);
    expect(saved).toMatchObject({ status: "completed", replayed: false });

    const [run, document, candidate, audits] = await Promise.all([
      admin.from("evidence_collection_runs").select("*").eq("id", IDS.runs[0]).single(),
      admin
        .from("evidence_raw_document_metadata")
        .select("*")
        .eq("id", IDS.documents[0])
        .single(),
      admin.from("evidence_candidates").select("*").eq("id", IDS.candidates[0]).single(),
      admin.from("evidence_intake_audit_events").select("event_type").eq("collection_run_id", IDS.runs[0]),
    ]);
    expect(run.data).toMatchObject({
      run_status: "completed",
      research_minutes: 4,
      variable_cost_idr: 125,
      document_count: 1,
      candidate_count: 1,
    });
    expect(document.data).toMatchObject({
      canonical_locator: fictionalCollectionResponse.documents[0].canonicalLocator,
      content_hash: "d".repeat(64),
      storage_reference: null,
    });
    expect(candidate.data).toMatchObject({
      candidate_status: "pending_verification",
      candidate_version: 1,
    });
    expect(audits.data?.map((item) => item.event_type).sort()).toEqual([
      "candidate_created",
      "collection_completed",
    ]);
  });

  it("replays exactly and records a cross-run duplicate relationship", async () => {
    const first = await executeControlledEvidenceCollection(
      fictionalCollectionRequest,
      fictionalApprovedSource,
      new SupervisedManualEvidenceAdapter(fictionalCollectionResponse),
      clock,
    );
    const replay = await persistControlledEvidenceCollection(admin, first);
    expect(replay.replayed).toBe(true);

    const duplicateRequest = {
      ...fictionalCollectionRequest,
      runId: IDS.runs[1],
    };
    const duplicateResponse = structuredClone(fictionalCollectionResponse);
    duplicateResponse.documents[0].documentId = IDS.documents[1];
    duplicateResponse.documents[0].candidateId = IDS.candidates[1];
    const duplicate = await executeControlledEvidenceCollection(
      duplicateRequest,
      fictionalApprovedSource,
      new SupervisedManualEvidenceAdapter(duplicateResponse),
      clock,
    );
    const saved = await persistControlledEvidenceCollection(admin, duplicate);
    expect(saved.counts).toMatchObject({ documents: 0, candidates: 1, duplicates: 1 });

    const row = await admin
      .from("evidence_candidates")
      .select("candidate_status,duplicate_of_candidate_id")
      .eq("id", IDS.candidates[1])
      .single();
    expect(row.data).toEqual({
      candidate_status: "needs_research",
      duplicate_of_candidate_id: IDS.candidates[0],
    });
  });

  it("applies one human approval atomically and keeps its history", async () => {
    const review = await admin
      .from("evidence_candidate_reviews")
      .insert({
        candidate_id: IDS.candidates[0],
        reviewer: "controlled-intake-reviewer",
        decision: "approved",
        rationale: "The fictional fact and provenance were manually verified.",
        expected_candidate_version: 1,
      })
      .select("*")
      .single();
    expect(review.error).toBeNull();
    expect(review.data).toMatchObject({
      previous_candidate_version: 1,
      resulting_candidate_version: 2,
    });

    const [candidate, audit] = await Promise.all([
      admin
        .from("evidence_candidates")
        .select("candidate_status,reviewer_id,candidate_version")
        .eq("id", IDS.candidates[0])
        .single(),
      admin
        .from("evidence_intake_audit_events")
        .select("event_type,candidate_review_id")
        .eq("candidate_review_id", review.data.id)
        .single(),
    ]);
    expect(candidate.data).toEqual({
      candidate_status: "approved",
      reviewer_id: "controlled-intake-reviewer",
      candidate_version: 2,
    });
    expect(audit.data).toEqual({
      event_type: "candidate_reviewed",
      candidate_review_id: review.data.id,
    });

    const secondReview = await admin.from("evidence_candidate_reviews").insert({
      candidate_id: IDS.candidates[0],
      reviewer: "second-reviewer",
      decision: "rejected",
      rationale: "This terminal decision must remain immutable.",
      expected_candidate_version: 2,
    });
    expect(secondReview.error?.message).toContain("EVIDENCE_CANDIDATE_REVIEW_IMMUTABLE");
  });

  it("prevents approval of a stale candidate", async () => {
    const staleRequest = { ...fictionalCollectionRequest, runId: IDS.runs[3] };
    const staleResponse = structuredClone(fictionalCollectionResponse);
    staleResponse.documents[0].documentId = IDS.documents[2];
    staleResponse.documents[0].candidateId = IDS.candidates[2];
    staleResponse.documents[0].canonicalLocator =
      "https://fixture-source.example/allowed/stale";
    staleResponse.documents[0].sourceUrl = "https://fixture-source.example/allowed/stale";
    staleResponse.documents[0].contentHash = "e".repeat(64);
    staleResponse.documents[0].publishedAt = "2026-01-01";
    staleResponse.documents[0].observedAt = "2026-01-02";
    const stale = await executeControlledEvidenceCollection(
      staleRequest,
      fictionalApprovedSource,
      new SupervisedManualEvidenceAdapter(staleResponse),
      clock,
    );
    await persistControlledEvidenceCollection(admin, stale);

    const approval = await admin.from("evidence_candidate_reviews").insert({
      candidate_id: IDS.candidates[2],
      reviewer: "stale-reviewer",
      decision: "approved",
      rationale: "This stale fixture must return to research.",
      expected_candidate_version: 1,
    });
    expect(approval.error?.message).toContain("EVIDENCE_CANDIDATE_STALE");
  });

  it("persists a safe failed collection with observed time and variable cost", async () => {
    const failureRequest = { ...fictionalCollectionRequest, runId: IDS.runs[2] };
    const failed = await executeControlledEvidenceCollection(
      failureRequest,
      fictionalApprovedSource,
      {
        collect: async () => {
          throw new EvidenceCollectionAdapterError("FIXTURE_SOURCE_FAILED", {
            sourceRequests: 1,
            researchMinutes: 6,
            variableCostIdr: 75,
          });
        },
      },
      clock,
    );
    await persistControlledEvidenceCollection(admin, failed);

    const run = await admin
      .from("evidence_collection_runs")
      .select("run_status,safe_error_code,research_minutes,variable_cost_idr,document_count,candidate_count")
      .eq("id", IDS.runs[2])
      .single();
    expect(run.data).toEqual({
      run_status: "failed",
      safe_error_code: "FIXTURE_SOURCE_FAILED",
      research_minutes: 6,
      variable_cost_idr: 75,
      document_count: 0,
      candidate_count: 0,
    });
    expect(JSON.stringify(run.data)).not.toContain("credential");
  });

  it("rejects a terminal candidate decision when the RPC is called directly", async () => {
    const boundaryRequest = {
      ...fictionalCollectionRequest,
      runId: IDS.runs[4],
    };
    const boundaryResponse = structuredClone(fictionalCollectionResponse);
    boundaryResponse.documents[0].documentId = IDS.documents[3];
    boundaryResponse.documents[0].candidateId = IDS.candidates[3];
    boundaryResponse.documents[0].canonicalLocator =
      "https://fixture-source.example/allowed/database-boundary";
    boundaryResponse.documents[0].sourceUrl =
      "https://fixture-source.example/allowed/database-boundary";
    boundaryResponse.documents[0].contentHash = "f".repeat(64);
    const result = await executeControlledEvidenceCollection(
      boundaryRequest,
      fictionalApprovedSource,
      new SupervisedManualEvidenceAdapter(boundaryResponse),
      clock,
    );
    result.candidates[0] = {
      ...result.candidates[0],
      status: "approved",
      statusReason: "This direct terminal decision must be rejected.",
      reviewerId: "bypassed-reviewer",
      reviewedAt: "2026-08-27T03:08:00.000Z",
    };

    const response = await admin.rpc("record_evidence_collection_v0", {
      p_collection: result,
      p_payload_hash: fingerprintControlledCollection(result),
    });
    expect(response.error?.message).toContain("EVIDENCE_CANDIDATE_INITIAL_STATE_INVALID");

    const candidates = await admin
      .from("evidence_candidates")
      .select("id")
      .eq("id", IDS.candidates[3]);
    expect(candidates.data).toEqual([]);
  });

  it("denies anonymous reads, writes, and collection RPC execution", async () => {
    const read = await anonymous.from("evidence_candidates").select("id");
    expect(read.error).toBeNull();
    expect(read.data).toEqual([]);

    const write = await anonymous.from("evidence_source_registry").insert({
      id: "89000000-0000-4000-8000-000000000001",
      source_key: "anonymous-must-fail",
      display_name: "Anonymous fixture",
      source_type: "official_company",
      collection_method: "deterministic_fixture",
      freshness_max_age_days: 1,
      rate_limit_policy: { maxRequests: 1, windowSeconds: 60 },
    });
    expect(write.error?.code).toBe("42501");

    const rpc = await anonymous.rpc("record_evidence_collection_v0", {
      p_collection: {},
      p_payload_hash: "a".repeat(64),
    });
    expect(rpc.error).toBeTruthy();
  });
});
