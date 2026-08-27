import Link from "next/link";
import { redirect } from "next/navigation";

import { OpportunityWorkspaceNotice } from "@/components/opportunity-workspace-notice";
import { isAdmin } from "@/lib/admin-auth";
import {
  assessmentLevels,
  recommendedActions,
  reviewStatuses,
} from "@/lib/opportunity-review/contracts";
import type { OpportunityFilters } from "@/lib/opportunity-review/contracts";
import { listFictionalOpportunities } from "@/lib/opportunity-review/fixture";
import { formatDate, formatDateTime, humanize } from "@/lib/opportunity-review/presentation";
import { getPersistentOpportunityRepository } from "@/lib/opportunity-review/server";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function allowedValue<T extends readonly string[]>(
  value: string | string[] | undefined,
  allowed: T,
): T[number] | undefined {
  const candidate = Array.isArray(value) ? value[0] : value;
  return candidate && allowed.includes(candidate) ? (candidate as T[number]) : undefined;
}
function selectOptions(values: readonly string[]) {
  return values.map((value) => (
    <option key={value} value={value}>
      {humanize(value)}
    </option>
  ));
}

export default async function OpportunityQueue({ searchParams }: { searchParams: SearchParams }) {
  if (!(await isAdmin())) redirect("/admin/login");

  const query = await searchParams;
  const filters: OpportunityFilters = {
    reviewStatus: allowedValue(query.reviewStatus, reviewStatuses),
    commercialPotential: allowedValue(query.commercialPotential, assessmentLevels),
    evidenceConfidence: allowedValue(query.evidenceConfidence, assessmentLevels),
    recommendedAction: allowedValue(query.recommendedAction, recommendedActions),
    freshness: allowedValue(query.freshness, ["current", "stale", "unknown"] as const),
  };
  const repository = getPersistentOpportunityRepository();
  const fixtureMode = !repository;

  let opportunities;
  try {
    opportunities = repository
      ? await repository.listOpportunities(filters)
      : listFictionalOpportunities(filters);
  } catch {
    return (
      <main>
        <section className="section opportunity-workspace">
          <div className="container">
            <p className="eyebrow">
              <span /> Internal opportunity review
            </p>
            <h1>Opportunity workspace unavailable</h1>
            <p className="lead">
              Supabase is configured, but the opportunity records could not be read. The workspace
              did not substitute fictional data for the failed persistent source.
            </p>
            <div className="actions">
              <Link className="button secondary" href="/admin">
                Return to admin
              </Link>
            </div>
          </div>
        </section>
      </main>
    );
  }
  const includesFictionalRecords =
    fixtureMode || opportunities.some((opportunity) => opportunity.fictional);

  return (
    <main>
      <section className="section opportunity-workspace">
        <div className="container">
          <div className="workspace-heading">
            <div>
              <p className="eyebrow">
                <span /> Internal opportunity review
              </p>
              <h1>Opportunity queue</h1>
              <p className="lead">
                Inspect the evidence-to-decision record. Public signals support a hypothesis; they
                do not prove buying intent.
              </p>
            </div>
            <Link className="button secondary" href="/admin">
              Admin overview
            </Link>
          </div>

          <OpportunityWorkspaceNotice
            fictional={includesFictionalRecords}
            persistenceEnabled={Boolean(repository)}
          />

          <form className="opportunity-filters" method="get" aria-label="Opportunity filters">
            <div className="field">
              <label htmlFor="reviewStatus">Review status</label>
              <select id="reviewStatus" name="reviewStatus" defaultValue={filters.reviewStatus ?? ""}>
                <option value="">All</option>
                {selectOptions(reviewStatuses)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="commercialPotential">Commercial potential</label>
              <select
                id="commercialPotential"
                name="commercialPotential"
                defaultValue={filters.commercialPotential ?? ""}
              >
                <option value="">All</option>
                {selectOptions(assessmentLevels)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="evidenceConfidence">Evidence confidence</label>
              <select
                id="evidenceConfidence"
                name="evidenceConfidence"
                defaultValue={filters.evidenceConfidence ?? ""}
              >
                <option value="">All</option>
                {selectOptions(assessmentLevels)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="recommendedAction">Recommended action</label>
              <select
                id="recommendedAction"
                name="recommendedAction"
                defaultValue={filters.recommendedAction ?? ""}
              >
                <option value="">All</option>
                {selectOptions(recommendedActions)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="freshness">Evidence freshness</label>
              <select id="freshness" name="freshness" defaultValue={filters.freshness ?? ""}>
                <option value="">All</option>
                {selectOptions(["current", "stale", "unknown"])}
              </select>
            </div>
            <div className="opportunity-filter-actions">
              <button className="button" type="submit">
                Apply filters
              </button>
              <Link className="text-link" href="/admin/opportunities">
                Clear
              </Link>
            </div>
          </form>

          {opportunities.length ? (
            <div className="table-scroll opportunity-table-wrap">
              <table className="opportunity-table">
                <caption className="sr-only">Opportunity review queue</caption>
                <thead>
                  <tr>
                    <th>Account and hypothesis</th>
                    <th>Status</th>
                    <th>Commercial potential</th>
                    <th>Evidence confidence</th>
                    <th>Recommended action</th>
                    <th>Evidence freshness</th>
                    <th>Last review</th>
                    <th>Human review</th>
                  </tr>
                </thead>
                <tbody>
                  {opportunities.map((opportunity) => (
                    <tr key={opportunity.id}>
                      <td className="opportunity-account-cell">
                        <Link className="inline-link" href={`/admin/opportunities/${opportunity.id}`}>
                          {opportunity.accountName}
                        </Link>
                        <span>{opportunity.accountDomain}</span>
                        <p>{opportunity.hypothesis}</p>
                      </td>
                      <td>
                        <span className={`status-pill ${opportunity.reviewStatus}`}>
                          {humanize(opportunity.reviewStatus)}
                        </span>
                        <small>{humanize(opportunity.lifecycleStatus)}</small>
                      </td>
                      <td>{humanize(opportunity.commercialPotential)}</td>
                      <td>{humanize(opportunity.evidenceConfidence)}</td>
                      <td>{humanize(opportunity.recommendedAction)}</td>
                      <td>
                        {humanize(opportunity.evidenceFreshness)}
                        <small>{formatDate(opportunity.latestObservationAt)}</small>
                      </td>
                      <td>{formatDateTime(opportunity.lastReviewedAt)}</td>
                      <td>
                        <strong>{opportunity.humanReviewRequired ? "Required" : "Completed"}</strong>
                        <small>Record v{opportunity.recordVersion}</small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="opportunity-empty-state">
              <h2>No opportunities match this view</h2>
              <p>
                {fixtureMode
                  ? "Clear the filters to restore the read-only fictional fixture."
                  : "No Stage 1 opportunity output has been imported for these filters."}
              </p>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
