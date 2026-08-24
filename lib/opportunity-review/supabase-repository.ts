import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  opportunityAuditEventSchema,
  opportunityDetailSchema,
  opportunityReviewInputSchema,
  opportunityReviewSchema,
  opportunitySummarySchema,
  stakeholderRoleSchema,
} from "./contracts";
import type {
  OpportunityAuditEvent,
  OpportunityDetail,
  OpportunityFilters,
  OpportunityReview,
  OpportunityReviewInput,
  OpportunitySummary,
} from "./contracts";
import {
  OpportunityNotFoundError,
  OpportunityPersistenceError,
  OpportunityVersionConflictError,
} from "./repository";
import type { OpportunityRepository, SavedOpportunityReview } from "./repository";

type DatabaseRow = Record<string, unknown>;

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}
function recordValue(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function relatedRow(value: unknown): DatabaseRow {
  if (Array.isArray(value)) return recordValue(value[0]);
  return recordValue(value);
}

function toSummary(row: DatabaseRow, accountInput?: DatabaseRow): OpportunitySummary {
  const account = accountInput ?? relatedRow(row.account);
  const customer = relatedRow(account.customer);
  return opportunitySummarySchema.parse({
    id: row.id,
    accountName: account.canonical_name,
    accountDomain: account.canonical_domain,
    hypothesis: row.hypothesis,
    lifecycleStatus: row.lifecycle_status,
    reviewStatus: row.review_status,
    commercialPotential: row.commercial_potential,
    evidenceConfidence: row.evidence_confidence,
    recommendedAction: row.recommended_action,
    evidenceFreshness: row.evidence_freshness_status,
    latestObservationAt: row.latest_observation_at,
    lastReviewedAt: row.last_reviewed_at,
    humanReviewRequired: row.human_review_required,
    recordVersion: row.record_version,
    fictional: customer.is_fictional === true,
  });
}

function toReview(row: DatabaseRow): OpportunityReview {
  return opportunityReviewSchema.parse({
    id: row.id,
    opportunityId: row.opportunity_id,
    reviewer: row.reviewer,
    reviewedAt: row.reviewed_at,
    decision: row.decision,
    decisionRationale: row.decision_rationale,
    commercialPotential: row.commercial_potential,
    evidenceConfidence: row.evidence_confidence,
    recommendedAction: row.recommended_action,
    verifyNext: stringArray(row.verify_next),
    resolutionReason: row.resolution_reason ?? null,
    nextReviewAt: row.next_review_at ?? null,
    expectedVersion: row.expected_record_version,
    previousRecordVersion: row.previous_record_version,
    resultingRecordVersion: row.resulting_record_version,
    previousValue: recordValue(row.previous_value),
    newValue: recordValue(row.new_value),
  });
}

function toAuditEvent(row: DatabaseRow): OpportunityAuditEvent {
  return opportunityAuditEventSchema.parse({
    id: row.id,
    opportunityId: row.opportunity_id,
    reviewId: row.review_id ?? null,
    eventType: row.event_type,
    actor: row.actor,
    occurredAt: row.occurred_at,
    recordVersion: row.record_version,
    previousValue: row.previous_value ? recordValue(row.previous_value) : null,
    newValue: recordValue(row.new_value),
    decisionRationale: row.decision_rationale ?? null,
  });
}

function assertQuery(error: { code?: string; message?: string } | null, safeCode: string) {
  if (error) throw new OpportunityPersistenceError(safeCode);
}

const summaryFields = `
  id,
  hypothesis,
  lifecycle_status,
  review_status,
  commercial_potential,
  evidence_confidence,
  recommended_action,
  evidence_freshness_status,
  latest_observation_at,
  last_reviewed_at,
  human_review_required,
  record_version,
  account:opportunity_accounts!opportunities_account_fk(
    canonical_name,
    canonical_domain,
    customer:opportunity_customers!opportunity_accounts_customer_fk(is_fictional)
  )
`;

export class SupabaseOpportunityRepository implements OpportunityRepository {
  constructor(private readonly db: SupabaseClient) {}

  async listOpportunities(filters: OpportunityFilters = {}) {
    let query = this.db
      .from("opportunities")
      .select(summaryFields)
      .order("human_review_required", { ascending: false })
      .order("latest_observation_at", { ascending: false, nullsFirst: false });

    if (filters.reviewStatus) query = query.eq("review_status", filters.reviewStatus);
    if (filters.commercialPotential) {
      query = query.eq("commercial_potential", filters.commercialPotential);
    }
    if (filters.evidenceConfidence) {
      query = query.eq("evidence_confidence", filters.evidenceConfidence);
    }
    if (filters.recommendedAction) {
      query = query.eq("recommended_action", filters.recommendedAction);
    }
    if (filters.freshness) {
      query = query.eq("evidence_freshness_status", filters.freshness);
    }

    const { data, error } = await query;
    assertQuery(error, "OPPORTUNITY_LIST_FAILED");
    return (data ?? []).map((row) => toSummary(recordValue(row)));
  }

  async getOpportunity(id: string): Promise<OpportunityDetail | null> {
    const { data: opportunityData, error: opportunityError } = await this.db
      .from("opportunities")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    assertQuery(opportunityError, "OPPORTUNITY_READ_FAILED");
    if (!opportunityData) return null;
    const opportunity = recordValue(opportunityData);

    const [accountResult, playbookResult, workflowResult, linksResult, signalsResult] =
      await Promise.all([
        this.db.from("opportunity_accounts").select("*").eq("id", opportunity.account_id).single(),
        this.db
          .from("opportunity_playbook_versions")
          .select("*")
          .eq("id", opportunity.playbook_version_id)
          .single(),
        this.db
          .from("opportunity_workflow_runs")
          .select("*")
          .eq("id", opportunity.workflow_run_id)
          .single(),
        this.db
          .from("opportunity_evidence_links")
          .select("evidence_id,relationship_type")
          .eq("opportunity_id", id),
        this.db.from("opportunity_signals").select("*").eq("opportunity_id", id),
      ]);

    assertQuery(accountResult.error, "OPPORTUNITY_ACCOUNT_READ_FAILED");
    assertQuery(playbookResult.error, "OPPORTUNITY_PLAYBOOK_READ_FAILED");
    assertQuery(workflowResult.error, "OPPORTUNITY_RUN_READ_FAILED");
    assertQuery(linksResult.error, "OPPORTUNITY_EVIDENCE_LINK_READ_FAILED");
    assertQuery(signalsResult.error, "OPPORTUNITY_SIGNAL_READ_FAILED");

    const account = recordValue(accountResult.data);
    const playbook = recordValue(playbookResult.data);
    const workflow = recordValue(workflowResult.data);
    const links = (linksResult.data ?? []).map(recordValue);
    const signals = (signalsResult.data ?? []).map(recordValue);
    const evidenceIds = [...new Set(links.map((row) => String(row.evidence_id)))];
    const signalIds = signals.map((row) => String(row.id));

    const [customerResult, evidenceResult, signalEvidenceResult] = await Promise.all([
      this.db.from("opportunity_customers").select("*").eq("id", account.customer_id).single(),
      evidenceIds.length
        ? this.db.from("opportunity_evidence").select("*").in("id", evidenceIds)
        : Promise.resolve({ data: [], error: null }),
      signalIds.length
        ? this.db
            .from("opportunity_signal_evidence")
            .select("signal_id,evidence_id")
            .in("signal_id", signalIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    assertQuery(customerResult.error, "OPPORTUNITY_CUSTOMER_READ_FAILED");
    assertQuery(evidenceResult.error, "OPPORTUNITY_EVIDENCE_READ_FAILED");
    assertQuery(signalEvidenceResult.error, "OPPORTUNITY_SIGNAL_LINK_READ_FAILED");
    const customer = recordValue(customerResult.data);
    const evidenceRows = (evidenceResult.data ?? []).map(recordValue);
    const signalEvidenceRows = (signalEvidenceResult.data ?? []).map(recordValue);

    const relationshipByEvidence = new Map<string, string[]>();
    for (const link of links) {
      const evidenceId = String(link.evidence_id);
      const existing = relationshipByEvidence.get(evidenceId) ?? [];
      existing.push(String(link.relationship_type));
      relationshipByEvidence.set(evidenceId, existing);
    }

    const signalEvidenceBySignal = new Map<string, string[]>();
    for (const link of signalEvidenceRows) {
      const signalId = String(link.signal_id);
      const existing = signalEvidenceBySignal.get(signalId) ?? [];
      existing.push(String(link.evidence_id));
      signalEvidenceBySignal.set(signalId, existing);
    }

    return opportunityDetailSchema.parse({
      summary: toSummary(opportunity, { ...account, customer }),
      customer: {
        id: customer.id,
        key: customer.customer_key,
        displayName: customer.display_name,
        fictional: customer.is_fictional,
      },
      account: {
        id: account.id,
        canonicalName: account.canonical_name,
        canonicalDomain: account.canonical_domain,
        countryCode: account.country_code,
        proposedCategory: account.proposed_category,
        categoryVerificationStatus: account.category_verification_status,
        categoryVerificationRationale: account.category_verification_rationale,
      },
      playbook: {
        id: playbook.id,
        versionKey: playbook.version_key,
        name: playbook.name,
        workflowVersion: playbook.workflow_version,
        contractVersion: playbook.contract_version,
      },
      workflowRun: {
        id: workflow.id,
        status: workflow.run_status,
        startedAt: workflow.started_at,
        completedAt: workflow.completed_at,
        durationMs: workflow.duration_ms,
        sourceRequests: workflow.source_requests,
        retryCount: workflow.retry_count,
        estimatedVariableCostIdr: Number(workflow.estimated_variable_cost_idr),
        estimatedLlmCostIdr: Number(workflow.estimated_llm_cost_idr),
      },
      evidence: evidenceRows.map((row) => ({
        id: row.id,
        observedFact: row.observed_fact,
        sourceUrl: row.source_url ?? null,
        sourceIdentifier: row.source_identifier ?? null,
        sourceType: row.source_type,
        publishedAt: row.published_at ?? null,
        observedAt: row.observed_at,
        retrievedAt: row.retrieved_at,
        excerpt: row.excerpt ?? null,
        extractionMethod: row.extraction_method,
        extractionVersion: row.extraction_version,
        verificationStatus: row.verification_status,
        freshnessStatus: row.freshness_status,
        limitations: stringArray(row.limitations),
        contradictoryEvidenceIds: stringArray(row.contradictory_evidence_ids),
        relationships: relationshipByEvidence.get(String(row.id)) ?? [],
      })),
      signals: signals.map((row) => ({
        id: row.id,
        definitionKey: row.definition_key,
        label: row.label,
        rationale: row.rationale,
        evidenceIds: signalEvidenceBySignal.get(String(row.id)) ?? [],
        nominationStatus: row.nomination_status,
      })),
      pattern: {
        relevantService: opportunity.relevant_service,
        hypothesis: opportunity.hypothesis,
        supportingEvidenceIds: links
          .filter((row) => row.relationship_type === "supporting")
          .map((row) => String(row.evidence_id)),
        conflictingEvidenceIds: links
          .filter((row) => row.relationship_type === "conflicting")
          .map((row) => String(row.evidence_id)),
        unknowns: stringArray(opportunity.unknowns),
        potentialDisqualifiers: stringArray(opportunity.potential_disqualifiers),
        alternativeExplanations: stringArray(opportunity.alternative_explanations),
        verifyNext: stringArray(opportunity.verify_next),
      },
      stakeholderRoles: Array.isArray(opportunity.stakeholder_roles)
        ? opportunity.stakeholder_roles.map((role) => stakeholderRoleSchema.parse(role))
        : [],
    });
  }

  async saveReview(
    opportunityId: string,
    rawInput: OpportunityReviewInput,
  ): Promise<SavedOpportunityReview> {
    const input = opportunityReviewInputSchema.parse(rawInput);
    const { data, error } = await this.db
      .from("opportunity_reviews")
      .insert({
        opportunity_id: opportunityId,
        reviewer: input.reviewer,
        decision: input.decision,
        decision_rationale: input.decisionRationale,
        commercial_potential: input.commercialPotential,
        evidence_confidence: input.evidenceConfidence,
        recommended_action: input.recommendedAction,
        verify_next: input.verifyNext,
        resolution_reason: input.resolutionReason,
        next_review_at: input.nextReviewAt,
        expected_record_version: input.expectedVersion,
      })
      .select("*")
      .single();

    if (error?.code === "40001" || error?.message?.includes("OPPORTUNITY_VERSION_CONFLICT")) {
      throw new OpportunityVersionConflictError();
    }
    if (error?.code === "P0002" || error?.message?.includes("OPPORTUNITY_NOT_FOUND")) {
      throw new OpportunityNotFoundError();
    }
    assertQuery(error, "OPPORTUNITY_REVIEW_WRITE_FAILED");
    const review = toReview(recordValue(data));

    const [opportunityResult, auditResult] = await Promise.all([
      this.db
        .from("opportunities")
        .select(summaryFields)
        .eq("id", opportunityId)
        .single(),
      this.db
        .from("opportunity_audit_events")
        .select("*")
        .eq("review_id", review.id)
        .single(),
    ]);
    assertQuery(opportunityResult.error, "OPPORTUNITY_REVIEW_REFRESH_FAILED");
    assertQuery(auditResult.error, "OPPORTUNITY_AUDIT_READ_FAILED");

    return {
      opportunity: toSummary(recordValue(opportunityResult.data)),
      review,
      auditEvent: toAuditEvent(recordValue(auditResult.data)),
    };
  }

  async readReviewHistory(opportunityId: string) {
    const { data, error } = await this.db
      .from("opportunity_reviews")
      .select("*")
      .eq("opportunity_id", opportunityId)
      .order("reviewed_at", { ascending: false });
    assertQuery(error, "OPPORTUNITY_REVIEW_HISTORY_FAILED");
    return (data ?? []).map((row) => toReview(recordValue(row)));
  }

  async readAuditEvents(opportunityId: string) {
    const { data, error } = await this.db
      .from("opportunity_audit_events")
      .select("*")
      .eq("opportunity_id", opportunityId)
      .order("occurred_at", { ascending: false });
    assertQuery(error, "OPPORTUNITY_AUDIT_HISTORY_FAILED");
    return (data ?? []).map((row) => toAuditEvent(recordValue(row)));
  }
}
