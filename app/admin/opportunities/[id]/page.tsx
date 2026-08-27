import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { OpportunityReviewForm } from "@/components/opportunity-review-form";
import { OpportunityWorkspaceNotice } from "@/components/opportunity-workspace-notice";
import { isAdmin } from "@/lib/admin-auth";
import { opportunityIdSchema } from "@/lib/opportunity-review/contracts";
import type {
  OpportunityAuditEvent,
  OpportunityDetail,
  OpportunityReview,
} from "@/lib/opportunity-review/contracts";
import {
  getFictionalAuditHistory,
  getFictionalOpportunityDetail,
  HARBORLINE_OPPORTUNITY_ID,
} from "@/lib/opportunity-review/fixture";
import {
  formatDate,
  formatDateTime,
  formatIdr,
  humanize,
} from "@/lib/opportunity-review/presentation";
import { getPersistentOpportunityRepository } from "@/lib/opportunity-review/server";

function RecordList({ items }: { items: string[] }) {
  return items.length ? (
    <ul className="record-list">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  ) : (
    <p className="muted">None recorded.</p>
  );
}
function HistoryValues({ value }: { value: Record<string, unknown> | null }) {
  if (!value) return <span className="muted">No previous value</span>;
  return (
    <dl className="history-values">
      {Object.entries(value).map(([key, item]) => (
        <div key={key}>
          <dt>{humanize(key)}</dt>
          <dd>{Array.isArray(item) ? item.join("; ") : String(item)}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function OpportunityRecord({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!(await isAdmin())) redirect("/admin/login");
  const { id: rawId } = await params;
  const parsedId = opportunityIdSchema.safeParse(rawId);
  if (!parsedId.success) notFound();
  const id = parsedId.data;

  const repository = getPersistentOpportunityRepository();
  const fixtureMode = !repository;
  let detail: OpportunityDetail | null = null;
  let reviews: OpportunityReview[] = [];
  let auditEvents: OpportunityAuditEvent[] = [];

  if (!repository) {
    if (id !== HARBORLINE_OPPORTUNITY_ID) notFound();
    detail = getFictionalOpportunityDetail();
    auditEvents = getFictionalAuditHistory();
  } else {
    try {
      detail = await repository.getOpportunity(id);
      if (detail) {
        [reviews, auditEvents] = await Promise.all([
          repository.readReviewHistory(id),
          repository.readAuditEvents(id),
        ]);
      }
    } catch {
      return (
        <main>
          <section className="section opportunity-workspace">
            <div className="container">
              <p className="eyebrow">
                <span /> Internal opportunity review
              </p>
              <h1>Opportunity record unavailable</h1>
              <p className="lead">
                Supabase is configured, but the complete structured record could not be read. No
                fictional record was substituted.
              </p>
              <div className="actions">
                <Link className="button secondary" href="/admin/opportunities">
                  Return to queue
                </Link>
              </div>
            </div>
          </section>
        </main>
      );
    }
  }

  if (!detail) notFound();
  const { summary, account, customer, playbook, workflowRun, pattern } = detail;
  const fictional = fixtureMode || summary.fictional || customer.fictional;

  return (
    <main>
      <article className="section opportunity-workspace opportunity-record">
        <div className="container">
          <Link className="record-back-link" href="/admin/opportunities">
            ← Opportunity queue
          </Link>
          <div className="record-hero">
            <div>
              <p className="eyebrow">
                <span /> Human review required
              </p>
              <h1>{account.canonicalName}</h1>
              <p className="lead">{pattern.hypothesis}</p>
            </div>
            <dl className="record-hero-meta">
              <div>
                <dt>Review status</dt>
                <dd>{humanize(summary.reviewStatus)}</dd>
              </div>
              <div>
                <dt>Lifecycle</dt>
                <dd>{humanize(summary.lifecycleStatus)}</dd>
              </div>
              <div>
                <dt>Record</dt>
                <dd>Version {summary.recordVersion}</dd>
              </div>
            </dl>
          </div>

          <OpportunityWorkspaceNotice
            fictional={fictional}
            persistenceEnabled={Boolean(repository)}
          />

          <nav className="record-jump-nav" aria-label="Opportunity record sections">
            <a href="#account">Account</a>
            <a href="#evidence">Evidence</a>
            <a href="#interpretation">Interpretation</a>
            <a href="#qualification">Qualification</a>
            <a href="#review">Review</a>
            <a href="#history">History</a>
          </nav>

          <section className="opportunity-record-section" id="account" aria-labelledby="account-title">
            <div className="record-section-heading">
              <p className="record-kicker">01 · Canonical record</p>
              <h2 id="account-title">Account and category verification</h2>
            </div>
            <div className="record-grid two">
              <div className="record-card">
                <h3>Canonical account</h3>
                <dl className="record-definition-list">
                  <div>
                    <dt>Company</dt>
                    <dd>{account.canonicalName}</dd>
                  </div>
                  <div>
                    <dt>Domain</dt>
                    <dd>{account.canonicalDomain}</dd>
                  </div>
                  <div>
                    <dt>Country</dt>
                    <dd>{account.countryCode}</dd>
                  </div>
                  <div>
                    <dt>Customer boundary</dt>
                    <dd>
                      {customer.displayName} · {customer.key}
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="record-card category-card">
                <div className="record-card-topline">
                  <h3>Category verification</h3>
                  <span className={`status-pill ${account.categoryVerificationStatus}`}>
                    {humanize(account.categoryVerificationStatus)}
                  </span>
                </div>
                <p>
                  <strong>{account.proposedCategory}</strong>
                </p>
                <p>{account.categoryVerificationRationale}</p>
                <small>Category fit is not evidence of buying intent.</small>
              </div>
            </div>
          </section>

          <section className="opportunity-record-section" id="evidence" aria-labelledby="evidence-title">
            <div className="record-section-heading">
              <p className="record-kicker">02 · Observed facts</p>
              <h2 id="evidence-title">Evidence and provenance</h2>
              <p>
                Evidence remains separate from interpretation. Verification status, limitations,
                freshness, and contradictions are retained for human judgment.
              </p>
            </div>
            <div className="evidence-records">
              {detail.evidence.map((evidence, index) => (
                <article className="evidence-record" key={evidence.id}>
                  <div className="evidence-record-index">E{String(index + 1).padStart(2, "0")}</div>
                  <div className="evidence-record-body">
                    <div className="evidence-record-flags">
                      {evidence.relationships.map((relationship) => (
                        <span key={relationship}>{humanize(relationship)}</span>
                      ))}
                      <span>{humanize(evidence.freshnessStatus)}</span>
                      <span>{humanize(evidence.verificationStatus)}</span>
                    </div>
                    <h3>{evidence.observedFact}</h3>
                    <dl className="evidence-date-grid">
                      <div>
                        <dt>Published</dt>
                        <dd>{formatDate(evidence.publishedAt)}</dd>
                      </div>
                      <div>
                        <dt>Observed</dt>
                        <dd>{formatDate(evidence.observedAt)}</dd>
                      </div>
                      <div>
                        <dt>Retrieved</dt>
                        <dd>{formatDateTime(evidence.retrievedAt)}</dd>
                      </div>
                    </dl>
                    <div className="evidence-source">
                      <strong>Exact source</strong>
                      {evidence.sourceUrl ? (
                        <a className="inline-link" href={evidence.sourceUrl} rel="noreferrer">
                          {evidence.sourceUrl}
                        </a>
                      ) : (
                        <code>{evidence.sourceIdentifier}</code>
                      )}
                      <small>
                        {humanize(evidence.sourceType)} · {humanize(evidence.extractionMethod)} ·{" "}
                        {evidence.extractionVersion}
                      </small>
                    </div>
                    {evidence.excerpt && (
                      <blockquote className="evidence-excerpt">{evidence.excerpt}</blockquote>
                    )}
                    <div className="evidence-limitations">
                      <strong>Limitations</strong>
                      <RecordList items={evidence.limitations} />
                    </div>
                    {evidence.contradictoryEvidenceIds.length > 0 && (
                      <p className="evidence-contradiction">
                        <strong>Contradictory evidence:</strong>{" "}
                        {evidence.contradictoryEvidenceIds.join(", ")}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section
            className="opportunity-record-section"
            id="interpretation"
            aria-labelledby="interpretation-title"
          >
            <div className="record-section-heading">
              <p className="record-kicker">03 · Interpretation</p>
              <h2 id="interpretation-title">Draft signals and opportunity pattern</h2>
            </div>
            <div className="signal-list">
              {detail.signals.map((signal) => (
                <article className="record-card" key={signal.id}>
                  <div className="record-card-topline">
                    <p className="record-kicker">Draft signal · {signal.definitionKey}</p>
                    <span className="status-pill unreviewed">Draft</span>
                  </div>
                  <h3>{signal.label}</h3>
                  <p>{signal.rationale}</p>
                  <small>Evidence: {signal.evidenceIds.join(", ")}</small>
                </article>
              ))}
            </div>
            <div className="pattern-record">
              <p className="record-kicker">Opportunity hypothesis</p>
              <h3>{pattern.hypothesis}</h3>
              <p>
                <strong>Relevant customer service:</strong> {pattern.relevantService}
              </p>
              <div className="pattern-link-grid">
                <div>
                  <span>Supporting evidence</span>
                  <p>{pattern.supportingEvidenceIds.join(", ")}</p>
                </div>
                <div className="conflicting">
                  <span>Conflicting evidence</span>
                  <p>
                    {pattern.conflictingEvidenceIds.length
                      ? pattern.conflictingEvidenceIds.join(", ")
                      : "None linked"}
                  </p>
                </div>
              </div>
            </div>
            <div className="uncertainty-grid">
              <article>
                <p className="record-kicker">Unknowns</p>
                <RecordList items={pattern.unknowns} />
              </article>
              <article>
                <p className="record-kicker">Potential disqualifiers</p>
                <RecordList items={pattern.potentialDisqualifiers} />
              </article>
              <article>
                <p className="record-kicker">Alternative explanations</p>
                <RecordList items={pattern.alternativeExplanations} />
              </article>
              <article>
                <p className="record-kicker">Verify next</p>
                <RecordList items={pattern.verifyNext} />
              </article>
            </div>
          </section>

          <section
            className="opportunity-record-section"
            id="qualification"
            aria-labelledby="qualification-title"
          >
            <div className="record-section-heading">
              <p className="record-kicker">04 · Human-controlled decision</p>
              <h2 id="qualification-title">Qualification and relevant roles</h2>
            </div>
            <div className="qualification-grid">
              <article>
                <span>Commercial potential</span>
                <strong>{humanize(summary.commercialPotential)}</strong>
                <p>Assesses possible customer value. It does not measure evidence reliability.</p>
              </article>
              <article>
                <span>Evidence confidence</span>
                <strong>{humanize(summary.evidenceConfidence)}</strong>
                <p>Assesses how complete and reliable the supporting evidence is.</p>
              </article>
              <article>
                <span>Recommended action</span>
                <strong>{humanize(summary.recommendedAction)}</strong>
                <p>No downstream action is available from this workspace.</p>
              </article>
            </div>
            <h3 className="subsection-title">Stakeholder roles</h3>
            <div className="stakeholder-role-grid">
              {detail.stakeholderRoles.map((stakeholder) => (
                <article key={`${stakeholder.priority}-${stakeholder.role}`}>
                  <span>{String(stakeholder.priority).padStart(2, "0")}</span>
                  <h3>{stakeholder.role}</h3>
                  <p>{stakeholder.reason}</p>
                  <strong>Conversation objective</strong>
                  <p>{stakeholder.objective}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="opportunity-record-section" aria-labelledby="workflow-title">
            <div className="record-section-heading">
              <p className="record-kicker">05 · Version and cost record</p>
              <h2 id="workflow-title">Workflow provenance</h2>
            </div>
            <dl className="workflow-provenance">
              <div>
                <dt>Playbook</dt>
                <dd>{playbook.name}</dd>
                <small>{playbook.versionKey}</small>
              </div>
              <div>
                <dt>Workflow / contract</dt>
                <dd>{playbook.workflowVersion}</dd>
                <small>Contract {playbook.contractVersion}</small>
              </div>
              <div>
                <dt>Run</dt>
                <dd>{humanize(workflowRun.status)}</dd>
                <small>{workflowRun.id}</small>
              </div>
              <div>
                <dt>Duration</dt>
                <dd>{Math.round(workflowRun.durationMs / 1000)} seconds</dd>
                <small>
                  {workflowRun.sourceRequests} source requests · {workflowRun.retryCount} retries
                </small>
              </div>
              <div>
                <dt>Estimated variable cost</dt>
                <dd>{formatIdr(workflowRun.estimatedVariableCostIdr)}</dd>
                <small>Successful adapter responses only</small>
              </div>
              <div>
                <dt>Estimated LLM cost</dt>
                <dd>{formatIdr(workflowRun.estimatedLlmCostIdr)}</dd>
                <small>Development estimate, not validated economics</small>
              </div>
            </dl>
          </section>

          <section className="opportunity-record-section" id="review" aria-labelledby="review-title">
            <h2 className="sr-only" id="review-title">
              Human review form
            </h2>
            <OpportunityReviewForm
              opportunityId={summary.id}
              recordVersion={summary.recordVersion}
              initialVerifyNext={pattern.verifyNext}
              persistenceEnabled={Boolean(repository)}
              fictional={fictional}
            />
          </section>

          <section className="opportunity-record-section" id="history" aria-labelledby="history-title">
            <div className="record-section-heading">
              <p className="record-kicker">06 · Inspectable history</p>
              <h2 id="history-title">Human reviews and audit events</h2>
            </div>
            <div className="history-grid">
              <div>
                <h3>Review history</h3>
                {reviews.length ? (
                  reviews.map((review) => (
                    <details className="history-item" key={review.id}>
                      <summary>
                        {humanize(review.decision)} · {review.reviewer} · v
                        {review.resultingRecordVersion}
                      </summary>
                      <p>{review.decisionRationale}</p>
                      <p className="muted">{formatDateTime(review.reviewedAt)}</p>
                      <HistoryValues value={review.newValue} />
                    </details>
                  ))
                ) : (
                  <p className="muted">No human review has been recorded.</p>
                )}
              </div>
              <div>
                <h3>Audit history</h3>
                {auditEvents.length ? (
                  auditEvents.map((event) => (
                    <details className="history-item" key={event.id}>
                      <summary>
                        {humanize(event.eventType)} · {event.actor} · v{event.recordVersion}
                      </summary>
                      <p className="muted">{formatDateTime(event.occurredAt)}</p>
                      {event.decisionRationale && <p>{event.decisionRationale}</p>}
                      <div className="history-comparison">
                        <div>
                          <strong>Previous value</strong>
                          <HistoryValues value={event.previousValue} />
                        </div>
                        <div>
                          <strong>New value</strong>
                          <HistoryValues value={event.newValue} />
                        </div>
                      </div>
                    </details>
                  ))
                ) : (
                  <p className="muted">No audit events are available.</p>
                )}
              </div>
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}
