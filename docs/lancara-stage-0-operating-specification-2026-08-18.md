# Lancara Stage 0 operating specification

Status: Prepared for use; not yet validated with a calibration customer
Owner: Lancara founder
Created: 18 August 2026
Current gate: Before Gate A

## 1. Purpose

Stage 0 is the manual founder operating system used to learn what customers need before Lancara encodes research and qualification logic in software.

Its required outcome is one reviewable chain:

```text
Customer strategy
→ Account universe
→ Category verification
→ Source-backed evidence
→ Draft signals
→ Opportunity hypothesis
→ Human qualification
→ Customer-reviewed brief
→ Observed action and outcome
→ Time and cost record
```

Stage 0 is prepared when the operating artifacts are ready. It is validated only after a qualified customer reviews real briefs and the team records decisions, actions, time, and cost.

## 2. Scope and boundaries

### Included

- Discovery and calibration onboarding
- One narrow customer-specific playbook
- Customer-provided or manually sourced account candidates
- Company identity normalization and duplicate checks
- Category verification before detailed research
- Manual evidence collection from approved sources
- Fact-versus-inference separation
- Draft signal and opportunity-pattern nomination
- Human qualification and brief approval
- Customer feedback, action, outcome, time, and cost capture

### Excluded

- Automated outreach or opportunity approval
- A global contact database or contact-data waterfall
- LinkedIn scraping
- Candidate or unnecessary personal data
- Live recurring monitoring
- Production n8n workflows
- CRM or Instantly synchronization
- Opaque or autonomous scoring

## 3. Roles and authority

| Role | Responsibility | Authority |
|---|---|---|
| Founder/operator | Runs discovery, research, source verification, qualification, delivery, and measurement | Final Lancara approval for customer-facing work |
| Customer reviewer | Supplies playbook inputs and reviews briefs | Approve, edit, reject, or postpone an opportunity |
| Customer action owner | Decides whether and how to contact an approved account | Owns outbound execution and outcome reporting |
| AI assistance | May extract, summarize, nominate, and draft | No verification, qualification, stakeholder-priority, contact-now, or activation authority |

## 4. Preconditions

Do not begin a calibration research batch until:

- A qualified customer and final reviewer are identified.
- One narrow service motion or recruitment playbook is selected.
- Target-market, exclusion, existing-customer, active-prospect, proof, capacity, and evidence-preference inputs are complete.
- The customer confirms which claims may be referenced.
- A person is assigned to act on approved opportunities.
- The delivery date and review window are agreed.

Use `docs/calibration-onboarding-template.md` for recruitment calibration. For a software or IT-services calibration, configure the vertical-neutral `docs/templates/stage-0-playbook-template.md` directly until a separate IT-services operating pack is merged into the branch used for delivery.

## 5. Manual state model

| State | Entry requirement | Exit condition | Owner |
|---|---|---|---|
| `candidate` | Account supplied or manually sourced | Identity normalized | Founder |
| `category_review` | Canonical company and domain identified | `eligible`, `excluded`, or `unresolved` decision recorded | Founder |
| `research_queued` | Category eligible and no exclusion applies | Research begins | Founder |
| `evidence_collected` | Source-backed observations recorded | Required sources checked and contradictions noted | Founder |
| `hypothesis_drafted` | Evidence supports at least one relevant pattern | Unknowns, alternatives, and verify-next step recorded | Founder with AI assistance allowed |
| `human_review` | Draft brief and source list complete | Final decision recorded | Founder |
| `customer_review` | Human-approved brief delivered | Customer decision and reason recorded | Customer reviewer |
| `action_pending` | Customer approves or edits the opportunity | Contacted, not contacted, or postponed recorded | Customer action owner |
| `outcome_observed` | Actual action occurred | Reply, meeting, pipeline, or other observed outcome recorded | Founder/customer |
| `closed` | Outcome and economics are complete or follow-up is no longer appropriate | Record retained for synthesis | Founder |

An excluded or unresolved account must not proceed to detailed opportunity qualification. An unresolved account can return to `category_review` when new evidence appears.

## 6. Stage 0 operating procedure

### Step 1 — Configure one playbook

Record the customer’s service, account universe, exclusions, relevant proof, trusted sources, evidence requirements, stakeholder roles, capacity constraints, and contact conditions. Give the playbook a version such as `customer-key/service-motion/v0.1`.

### Step 2 — Build the candidate account set

Start with 10–15 accounts for the first calibration slice. For each account, record its canonical name, domain, source, location, proposed category, and possible duplicate or exclusion.

### Step 3 — Verify category

Record `eligible`, `excluded`, or `unresolved`, the supporting source, the reasoning, the reviewer, and the review date. Category fit is not evidence of buying intent.

### Step 4 — Collect evidence

Every factual observation must include:

- Account identifier
- Observed fact without commercial interpretation
- Source URL or approved connected-source identifier
- Source type
- Publication date when available
- Observation and retrieval dates
- Relevant excerpt or structured value
- Extraction method
- Verification status
- Freshness status
- Contradictions or limitations
- Reviewer and review time when verified

### Step 5 — Nominate signals

A signal must link to evidence and a playbook definition. It describes a potentially relevant condition or change; it must not be labelled as confirmed buying intent.

### Step 6 — Draft the opportunity pattern

Combine signals with customer context. Record:

- Supporting and conflicting evidence
- Applicable playbook version
- Potentially relevant customer service
- Testable hypothesis
- Unknowns and possible disqualifiers
- Alternative explanations
- What should be verified next

### Step 7 — Complete human qualification

The founder separately assesses commercial opportunity potential and evidence confidence. Numerical precision is not required before the model is validated.

Allowed final recommendations are:

- `contact_now`
- `verify_first`
- `monitor`
- `postpone`
- `do_not_pursue`

Low-confidence evidence cannot support `contact_now` without further verification.

### Step 8 — Deliver and review three briefs

The brief is a rendered view of the underlying account, evidence, signal, hypothesis, qualification, stakeholder, and action records. It is not a separate source of truth.

The customer records `approve`, `edit`, `reject`, or `postpone`, with a reason and any changed interpretation.

### Step 9 — Record action, outcome, and economics

Do not infer activity from approval. Record actual contact, reply, meeting, pipeline, proposal, or commercial outcome only after it is observed.

For every production batch, record:

- Accounts screened
- Research minutes
- Human-review minutes
- Revision minutes
- Variable data cost
- LLM or tool cost
- Total production minutes
- Customer decision and actual action

Use a customer-specific working copy of `docs/templates/opportunity-feedback-record.csv` until validated requirements justify a vertical-neutral replacement or structured application storage. The current shared template contains recruitment-era labels; do not present those labels as part of the universal Stage 0 model.

## 7. Human-review checklist

Before customer delivery, the founder confirms:

- The company identity and category are verified.
- Every factual claim has a source and date.
- Facts, interpretations, unknowns, and alternative explanations are visibly separate.
- Every signal links to evidence and a playbook definition.
- Contradictory evidence and source limitations are shown.
- The hypothesis names the relevant customer service without asserting buying intent.
- Commercial potential and evidence confidence are separate.
- Stakeholder priority is justified and contains no unnecessary personal data.
- The recommendation explains why it may be wrong and what to verify next.
- The customer-facing draft and action are approved by a human.

## 8. Readiness and validation criteria

### Stage 0 preparation is ready when

- Existing discovery, qualification, onboarding, synthesis, validation, and feedback artifacts are linked and usable.
- The manual state model and review checklist are agreed.
- One fictional end-to-end fixture can be walked through without missing required information.
- Time and variable-cost fields are available.
- No automated sending or autonomous approval path exists.

### Stage 0 is operationally validated when

- One qualified customer supplies complete inputs.
- One narrow playbook is configured.
- 10–15 category-checked accounts are screened.
- Three human-reviewed briefs are delivered.
- Customer decisions and actual actions are recorded.
- Production time and variable cost are recorded.
- The team can identify which fields and workflow steps Stage 1 must support.

## 9. Existing artifact map

| Need | Current artifact |
|---|---|
| Gate definitions | `docs/validation-gates.md` |
| Comparison design | `docs/validation-plan.md` |
| Recruitment discovery | `docs/discovery-call-guide.md` |
| Recruitment qualification | `docs/agency-qualification-checklist.md` |
| Recruitment onboarding | `docs/calibration-onboarding-template.md` |
| Vertical-neutral playbook | `docs/templates/stage-0-playbook-template.md` |
| Account, evidence, and opportunity ledgers | `docs/templates/stage-0-account-universe.csv`, `docs/templates/stage-0-evidence-ledger.csv`, `docs/templates/stage-0-opportunity-ledger.csv` |
| Recruitment manual workflow | `docs/manual-pilot-workflow.md` |
| Recruitment three-call synthesis | `docs/three-call-synthesis.md` |
| Opportunity feedback and economics | `docs/templates/opportunity-feedback-record.csv` |

## 10. Stage 1 handoff

The supervised development Stage 1 package is under `lib/research-workflow-v0/` and `workflows/research-v0/`. Live source adapters, persistent storage, n8n orchestration, and production activation begin only after Gate A discovery and real calibration work clarify the evidence standard, review checklist, brief structure, exclusion handling, cost requirements, and initial playbook taxonomy.

The prepared package is provisional. Real brief evidence may change its fields before any database migration or n8n workflow is approved.
