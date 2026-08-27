# Lancara controlled validation-slice runbook

Status: Prepared; not executed
Owner: Lancara founder
Created: 27 August 2026
Current gate: Before Gate A; Gate B not reached

## Purpose

Run one narrow, measurable opportunity-research slice without presenting technical readiness as customer validation.

```text
One qualified customer
→ one narrow playbook
→ 10–15 researched accounts
→ three founder-reviewed opportunity briefs
→ customer decisions and actual actions
→ research, review, and variable-cost measurements
```

This runbook prepares Gate B evidence. It does not claim that a customer, account batch, brief review, action, or outcome already exists.

## 1. Entry conditions

Do not begin until all of the following are true:

- The customer passed category qualification and has a founder, director, or commercial leader participating.
- The customer described a repeated client-acquisition problem using observed behaviour, not hypothetical interest.
- One decision-maker agrees to review three briefs and explain approval, edit, rejection, or postponement.
- One customer action owner agrees to report whether approved accounts were actually approached.
- One narrow service motion and one target-account category are selected.
- Existing customers, active prospects, conflicts, exclusions, locations, deal requirements, capacity, and relevant proof are supplied.
- The founder is the named evidence-verification and final Lancara review owner.
- The delivery and review dates are agreed.

If Gate A has not been completed in the selected vertical, record that fact and treat the slice as founder-authorized learning, not as completion of the Gate A sequence.

## 2. Required customer inputs

- Customer display name and internal customer key
- Services and strongest capabilities
- Narrow playbook name and version
- Target industries, company types, locations, size, and commercial boundaries
- Existing customers, active prospects, named exclusions, and conflict rules
- Relevant case studies or delivery proof that may be referenced
- Minimum evidence required before the customer considers an account actionable
- Situations that should result in research, monitoring, postponement, or exclusion
- Relevant stakeholder roles; no contact harvesting is required
- Final customer reviewer and action owner
- Expected response time for brief decisions and outcome reporting

Do not put credentials, personal-email data, candidate information, or unnecessary contact information in the onboarding packet.

## 3. Approved source families

The founder must create or confirm a registry record before collection. For this slice, use only source families whose terms, access method, domain, paths, freshness, rate limit, and retention have been reviewed.

Potential source families, subject to separate approval:

- Official company pages and announcements
- Official registries
- Public tenders and procurement notices
- Credible news publications
- Public job listings where permitted
- Customer-provided evidence
- An explicitly reviewed structured provider

`robots.txt` alone is not permission. Do not use LinkedIn scraping, logged-in/session scraping, CAPTCHA bypass, personal-email enrichment, contact harvesting, or a live source adapter that has not received a separate source decision.

Default retention is metadata only. Store a canonical locator, title, published/observed/fetched dates, content hash, extraction version, minimal factual extraction, and an optional short necessary excerpt when allowed. Do not copy a full page by default.

## 4. Account-selection rules

1. Start with 10–15 customer-relevant account candidates.
2. Normalize canonical company name and domain.
3. Check existing-customer, active-prospect, duplicate, exclusion, geography, category, and commercial-boundary rules.
4. Record category as `eligible`, `excluded`, or `unresolved` before detailed research.
5. Do not score or qualify an excluded or unresolved category.
6. Prefer a balanced slice that can test the playbook, not the largest possible list.
7. Keep one account as one retry, cost, evidence, and review unit even when collection runs contain several records.

## 5. Evidence collection and verification

For each collected item, the founder checks:

- The source exists in the approved registry and is enabled.
- Source type, domain, access method, and permitted path match the registry.
- The canonical locator or source identifier is exact.
- Publication, observation, and fetch dates are valid and in order.
- The content hash and extraction version are present.
- The factual claim does not contain a commercial inference.
- The excerpt is short, necessary, and permitted.
- Source limitations and contradictions are recorded.
- Freshness is current under the source policy; stale items return to research.
- Duplicate locator/hash candidates point to one canonical candidate.
- No credential, personal-email, candidate, or unnecessary personal data was captured.

The founder then records `approved`, `rejected`, or `needs_research`, with a reason and review time. Pending, rejected, stale, or duplicate candidates cannot enter the supervised Stage 1 packet.

## 6. Stage 1 validation and Stage 2 import

1. Transform only approved candidates into the supervised Stage 1 packet.
2. Add category evidence, draft signals, opportunity hypothesis, relevant service, unknowns, potential disqualifiers, alternative explanations, and verify-next steps.
3. Run the Stage 1 runtime contract and supervised adapter.
4. Confirm the result remains review-required with automated activation disabled.
5. Import the validated result through the single Stage 2 transaction RPC.
6. Confirm the response is `imported` or a durable human-resolution `conflict`.
7. Confirm the queue record is unassessed, unreviewed, and human-review-required.
8. Resolve identity/version conflicts manually; never replace an existing human review.

An exact replay must not create a second opportunity, workflow cost, completion audit, or conflict.

## 7. Founder human review

The founder is responsible for:

- Source verification
- Final category decision
- Evidence-confidence assignment
- Commercial-potential assessment
- Stakeholder-role priority
- Recommended action
- `contact_now` approval, if justified
- Final outreach angle and customer-facing brief approval

Before approval, confirm:

- Facts and interpretation remain separate.
- Every important factual claim has provenance and dates.
- Supporting and conflicting evidence are visible.
- A public signal is not described as buying intent.
- Unknowns, alternative explanations, and potential disqualifiers are visible.
- Commercial potential and evidence confidence are separate.
- Low evidence confidence does not produce `contact_now`.
- The brief says what to verify next and why the interpretation may be wrong.

## 8. Brief production

Select three reviewed opportunities. Render each brief from the structured record rather than creating a disconnected narrative source of truth.

Each brief must include:

- Account and category fit
- Dated, sourced factual evidence
- Draft signal combination
- Customer-specific opportunity hypothesis
- Relevant customer service
- Timing interpretation
- Commercial potential
- Evidence confidence
- Unknowns, contradictions, alternative explanations, and disqualifiers
- Relevant stakeholder roles, without contact harvesting
- Recommended action and verify-next steps
- Clear signals-not-proof disclosure

## 9. Customer feedback and actual action

For each brief, record:

- Customer decision: approve, edit, reject, or postpone
- Decision reason in the customer's words
- Missing or distrusted evidence
- Changed interpretation or exclusion
- Would-contact: yes, no, or conditional
- Actual-contact status: not contacted, contacted, or postponed
- Contact date and channel only after observed action
- Response: no response, response received, or unknown
- Meeting created: yes, no, or unknown
- Pipeline, proposal, win, or loss only after it is observed
- Next follow-up date or closure reason

Do not infer action from approval and do not invent feedback or outcomes.

## 10. Time and cost measurements

Record for each account and batch:

- Accounts screened
- Source requests
- Collection/research minutes
- Evidence-verification minutes
- Stage 1 preparation minutes
- Founder-review minutes
- Revision minutes
- Brief-production minutes
- Customer-review minutes
- Variable provider cost
- LLM/tool cost
- Total founder minutes
- Accounts screened per accepted opportunity
- Effective delivery cost per reviewed brief

Record failed-source time and variable cost as well as successful runs.

## 11. Stop conditions

Stop the slice and investigate when:

- The customer inputs or exclusions are incomplete.
- Category fit cannot be resolved.
- A required source is unapproved or its terms/access status is unclear.
- Source evidence cannot be verified or is materially stale.
- Duplicate or account identity is ambiguous.
- The import reports a pending conflict.
- Evidence is too weak to support the proposed action.
- The customer reviewer or action owner becomes unavailable.
- Personal data, credentials, source-access, copyright, or retention risk appears.
- Three defensible briefs cannot be produced within the agreed time/cost boundary.
- The customer declines to make explicit decisions or report actual action.

Do not compensate for a stop condition with automated qualification, a new live connector, or fabricated certainty.

## 12. Gate B evidence required

Gate B requires observed review of real, customer-specific opportunity briefs. Before claiming Gate B, retain:

- One qualified customer and complete playbook inputs
- The 10–15 account selection record
- Approved source registry decisions
- Founder evidence approvals and human opportunity reviews
- Three delivered briefs
- Customer decision and reason for all three
- Would-contact decision for all three
- Actual-contact status where the customer acted
- Research, review, revision, and variable-cost measurements
- Missing evidence and requested changes
- A synthesis of which briefs the customer considered relevant enough to use

Technical import success, fictional fixtures, an internal demo, or positive comments without real brief decisions do not reach Gate B.

## 13. Closeout

After the review session:

1. Reconcile all customer decisions and observed actions.
2. Calculate delivery time and variable cost.
3. Record field, source, and workflow changes requested by evidence.
4. Update `context/experiments.md` and `context/research-findings.md` only with observed results.
5. Decide whether to revise, repeat, stop, or offer the paid pilot.
6. Request payment only after the customer confirms that continued delivery is worth testing.

The next gated action after this prepared runbook is use with one qualified customer—not live-source activation or Stage 3.
