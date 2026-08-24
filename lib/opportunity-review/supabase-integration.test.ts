import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { HARBORLINE_OPPORTUNITY_ID } from "./fixture";
import { OpportunityVersionConflictError } from "./repository";
import type { SavedOpportunityReview } from "./repository";
import { SupabaseOpportunityRepository } from "./supabase-repository";

const integrationEnabled = process.env.STAGE2_INTEGRATION_TEST === "true";
const integrationDescribe = integrationEnabled ? describe.sequential : describe.skip;

integrationDescribe("Stage 2 Supabase persistence", () => {
  let adminClient: SupabaseClient;
  let anonymousClient: SupabaseClient;
  let repository: SupabaseOpportunityRepository;
  let initialVersion = 0;
  let savedReview: SavedOpportunityReview | undefined;

  beforeAll(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const anonymousKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    expect(url).toBeTruthy();
    expect(serviceRoleKey).toBeTruthy();
    expect(anonymousKey).toBeTruthy();
    expect(new URL(url!).hostname.split(".")[0]).toBe("icchhxbuxuqzyxuwexyu");

    adminClient = createClient(url!, serviceRoleKey!, {
      auth: { persistSession: false },
    });
    anonymousClient = createClient(url!, anonymousKey!, {
      auth: { persistSession: false },
    });
    repository = new SupabaseOpportunityRepository(adminClient);
  });

  it("reads the opportunity queue through the server repository", async () => {
    const opportunities = await repository.listOpportunities({ reviewStatus: "unreviewed" });
    const harborline = opportunities.find((item) => item.id === HARBORLINE_OPPORTUNITY_ID);

    expect(harborline).toMatchObject({
      accountName: "Harborline Manufacturing",
      accountDomain: "harborline.example",
      fictional: true,
      humanReviewRequired: true,
      recordVersion: 1,
    });
    initialVersion = harborline!.recordVersion;
  });

  it("reads the complete opportunity detail and evidence graph", async () => {
    const detail = await repository.getOpportunity(HARBORLINE_OPPORTUNITY_ID);

    expect(detail?.customer).toMatchObject({
      key: "northstar-cloud-stage2-verification",
      fictional: true,
    });
    expect(detail?.account.canonicalDomain).toBe("harborline.example");
    expect(detail?.evidence).toHaveLength(3);
    expect(detail?.signals).toHaveLength(1);
    expect(detail?.pattern.supportingEvidenceIds).toHaveLength(1);
    expect(detail?.pattern.conflictingEvidenceIds).toHaveLength(1);
  });

  it("persists a successful human review with separate assessments", async () => {
    savedReview = await repository.saveReview(HARBORLINE_OPPORTUNITY_ID, {
      reviewer: "vitest-stage2-reviewer",
      decision: "approve",
      decisionRationale:
        "The fictional evidence supports verification of the initiative before an approach.",
      commercialPotential: "high",
      evidenceConfidence: "medium",
      recommendedAction: "verify_first",
      verifyNext: ["Confirm the fictional initiative owner and approved scope"],
      resolutionReason: null,
      nextReviewAt: null,
      expectedVersion: initialVersion,
    });

    expect(savedReview.opportunity).toMatchObject({
      recordVersion: initialVersion + 1,
      commercialPotential: "high",
      evidenceConfidence: "medium",
      reviewStatus: "approved",
      humanReviewRequired: false,
    });
    expect(savedReview.review).toMatchObject({
      previousRecordVersion: initialVersion,
      resultingRecordVersion: initialVersion + 1,
    });
  });

  it("commits matching review and audit records atomically", async () => {
    expect(savedReview).toBeDefined();
    const [reviews, auditEvents] = await Promise.all([
      repository.readReviewHistory(HARBORLINE_OPPORTUNITY_ID),
      repository.readAuditEvents(HARBORLINE_OPPORTUNITY_ID),
    ]);
    const review = reviews.find((item) => item.id === savedReview!.review.id);
    const audit = auditEvents.find((item) => item.reviewId === savedReview!.review.id);

    expect(review).toMatchObject({
      reviewer: "vitest-stage2-reviewer",
      resultingRecordVersion: initialVersion + 1,
    });
    expect(audit).toMatchObject({
      actor: "vitest-stage2-reviewer",
      recordVersion: initialVersion + 1,
    });
    expect(audit?.previousValue).toMatchObject({ reviewStatus: "unreviewed" });
    expect(audit?.newValue).toMatchObject({ reviewStatus: "approved" });
  });

  it(
    "rejects a stale expected version through the real repository",
    async () => {
      await expect(
        repository.saveReview(HARBORLINE_OPPORTUNITY_ID, {
          reviewer: "vitest-stale-reviewer",
          decision: "edit",
          decisionRationale:
            "This fictional review intentionally uses an obsolete record version.",
          commercialPotential: "medium",
          evidenceConfidence: "medium",
          recommendedAction: "monitor",
          verifyNext: ["Refresh the fictional opportunity before reviewing again"],
          resolutionReason: null,
          nextReviewAt: null,
          expectedVersion: initialVersion,
        }),
      ).rejects.toBeInstanceOf(OpportunityVersionConflictError);

      const reviews = await repository.readReviewHistory(HARBORLINE_OPPORTUNITY_ID);
      expect(reviews.some((item) => item.reviewer === "vitest-stale-reviewer")).toBe(false);
    },
    20_000,
  );

  it("denies anonymous Stage 2 reads and writes through RLS", async () => {
    const readResult = await anonymousClient
      .from("opportunities")
      .select("id")
      .eq("id", HARBORLINE_OPPORTUNITY_ID);
    expect(readResult.error).toBeNull();
    expect(readResult.data).toEqual([]);

    const anonymousCustomerId = "10000000-0000-4000-8000-000000000099";
    const writeResult = await anonymousClient.from("opportunity_customers").insert({
      id: anonymousCustomerId,
      customer_key: "anonymous-write-must-fail",
      display_name: "Anonymous Test Company (fictional)",
      is_fictional: true,
    });
    expect(writeResult.error?.code).toBe("42501");

    const serviceCheck = await adminClient
      .from("opportunity_customers")
      .select("id")
      .eq("id", anonymousCustomerId);
    expect(serviceCheck.error).toBeNull();
    expect(serviceCheck.data).toEqual([]);
  });
});
