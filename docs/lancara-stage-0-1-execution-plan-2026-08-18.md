# Lancara Stage 0 and Stage 1 preparation plan

Status: Complete
Owner: Lancara founder
Created: 18 August 2026
Last updated: 18 August 2026

## 1. Objective

Prepare a repeatable manual opportunity-research operating system and a safe, versioned implementation package for Internal Workflow V0. The preparation must reduce later implementation ambiguity without automating unvalidated qualification or authorizing outreach.

## 2. Why now

Lancara has discovery and calibration artifacts, but it does not yet have one vertical-neutral Stage 0 operating specification or machine-checked Stage 1 workflow contracts. A prepared package makes supervised development reviewable without authorizing live sources or production operation.

No customer has yet validated the opportunity output, paid for continued delivery, or demonstrated repeatability. This plan prepares Stage 1 boundaries but does not authorize a live external workflow.

## 3. Current state

- Current phase: Phase 1.5 — Founder Operating System.
- Current gate: Before Gate A.
- Comparable discovery, customer calibration, and real brief review have not started.
- Supabase currently stores public calibration applications, not opportunity intelligence records.
- No real evidence ingestion, recurring monitoring, enrichment, n8n research workflow, Instantly integration, or automated sending exists.

## 4. Scope

### Included

- A vertical-neutral Stage 0 operating specification
- Manual states, responsibilities, evidence requirements, review checklist, and economics measures
- Provisional Stage 1 TypeScript/Zod input and output contracts
- Fictional happy-path, conflicting-evidence, and duplicate-account fixtures
- Contract tests
- Workflow V0 purpose, trigger, schemas, idempotency, retries, errors, logging, cost tracking, approval point, versioning, export, and rollback rules
- Gate-based Stage 1 milestones

### Excluded

- Supabase opportunity tables or migrations
- Live n8n workflow creation or activation
- Provider credentials or external API calls
- Recurring collection or monitoring
- Customer-facing review workspace
- Contact-data enrichment
- CRM or Instantly integration
- Autonomous scoring, qualification, stakeholder prioritization, or outreach

## 5. Assumptions and open questions

- Assumption: The ten-record architecture is directionally correct.
  - Evidence: `context/decisions.md`, `context/offer.md`, and the Stage 0 operating specification.
  - Test: Walk three real briefs through the provisional contracts and record missing or unused fields.
- Assumption: A single-account work item is the safest V0 processing unit.
  - Evidence: It simplifies retries, deduplication, human review, and cost attribution.
  - Test: Compare operational overhead against the first manual 10–15-account batch.
- Assumption: Supabase and n8n remain suitable after discovery.
  - Evidence: They match the current technical direction but have not been tested against a real delivery workflow.
  - Test: Review required sources, run duration, data volume, retry needs, and review latency after Gate A.
- Open question: Which source types and freshness rules do customers trust?
- Open question: Which brief fields cause actual action rather than positive feedback?
- Open question: What provider terms permit storage of excerpts or snapshots?
- Open question: What level of account and stakeholder data is necessary for the paid workflow?

## 6. Proposed design

### Stage 0

```text
Customer inputs
→ one narrow playbook
→ 10–15 account candidates
→ category verification
→ manual evidence collection
→ draft signal and hypothesis
→ human qualification
→ three customer-reviewed briefs
→ action, outcome, time, and cost capture
```

CSV and structured documents remain the operational system until real use supports structured opportunity storage.

### Stage 1 — Internal Workflow V0

```text
Manual development trigger
→ validate work item
→ validate canonical account identifiers supplied by the supervised packet
→ reject duplicate account keys
→ preserve exclusion keys for founder or adapter review
→ validate evidence from approved source types
→ nominate draft signals
→ draft opportunity pattern
→ stop at human-review queue
```

The workflow output cannot contain a final evidence-confidence assignment, commercial qualification, contact-now decision, stakeholder priority, or activation instruction. Those remain human decisions in V0.

### Prepared records

- `ResearchWorkItem`: customer, playbook version, account, permitted source types, request metadata
- `EvidenceItem`: factual observation, provenance, dates, extraction and verification state
- `SignalNomination`: evidence-linked draft classification
- `OpportunityPatternDraft`: hypothesis, supporting and conflicting evidence, unknowns, alternatives, disqualifiers, verify-next step
- `ResearchWorkResult`: workflow status, draft records, execution metrics, and mandatory review checkpoint

The prepared contracts are not a database schema. Persistence design follows observed Stage 0 use and requires a separate database execution plan.

## 7. Implementation milestones

### Milestone 1 — Stage 0 readiness package

- Create the vertical-neutral operating specification.
- Link existing vertical-specific discovery and onboarding assets.
- Define states, evidence standard, human-review checklist, and readiness criteria.
- Expected output: a founder can run one calibration slice without inventing process steps.
- Validation: manual document review and fictional walkthrough.

### Milestone 2 — Stage 1 contract package

- Add strict Zod contracts outside the application routes.
- Add fictional fixtures containing no real customer, candidate, or contact data.
- Reject duplicate domains, invalid provenance, and verified evidence without reviewer metadata.
- Require a human-review checkpoint in every successful result.
- Expected output: Cursor or another developer can implement adapters against stable provisional boundaries.
- Validation: unit tests, TypeScript compilation, lint, and production build.

### Milestone 3 — Gate A contract review

- Conduct at least three qualified conversations in one vertical.
- Finalize the evidence standard, review checklist, brief structure, source rules, and playbook taxonomy.
- Compare the findings with the provisional contracts.
- Expected output: an approved Workflow V0 implementation scope or a documented decision to revise/defer it.
- Validation: Gate A synthesis with field-by-field contract changes recorded.

### Milestone 4 — Supervised Workflow V0 implementation after explicit approval

- Create a separate focused implementation change.
- Build only the approved manual-trigger development workflow with a supervised packet adapter.
- Keep live source adapters, persistent storage, and n8n orchestration deferred.
- Keep customer delivery and final decisions manual.
- Expected output: a development-only assistant for repeated research steps.
- Validation: fictional fixtures, one supervised internal run, error-path tests, and a mandatory human-review stop. Operational cost comparison still requires the manual calibration baseline.

## 8. Data and privacy considerations

- Fixtures use fictional companies, `.example` domains, synthetic identifiers, and no contact details.
- V0 must not collect candidate data, personal email addresses, credentials, or unnecessary personal information.
- Store the minimum company and stakeholder-role information required by the validated workflow.
- Evidence storage must respect source terms, copyright, retention, and customer confidentiality.
- Raw snapshots are not authorized until storage rights and retention rules are defined.
- Customer data separation and access policies are required before multi-customer persistence.

## 9. Failure handling and rollback

- Schema validation failures stop before external calls.
- Duplicate account identifiers stop at the contract boundary. Exclusion keys remain founder- or adapter-supervised until real calibration work defines the required engine behaviour.
- Authentication and permission failures are not retried automatically.
- Rate-limit and transient provider failures may retry up to three times with backoff in the development default.
- A supervised adapter may represent partial source failure as `needs_research`; it must not silently produce a confident hypothesis.
- Failed work produces an explicit failed account result and a returned audit event with run, step, account, attempt, timestamp, and safe error-code metadata. No persistent error queue or provider-level telemetry exists.
- Any future exported workflow version must be immutable after use. Its rollback procedure must reactivate a previous compatible export and contract version.
- No production state is affected by the preparation package.

## 10. Testing and validation

- Parse all prepared fixtures with their intended Zod contract.
- Reject duplicate canonical domains in a work item.
- Reject verified evidence without reviewer and review time.
- Reject signal nominations without supporting evidence.
- Verify all results require human review.
- Run `pnpm test`.
- Run `pnpm lint`.
- Run `pnpm build`.
- Before any live source adapter or n8n implementation, add provider-specific authentication, rate-limit, partial-failure, persistence, and orchestration tests.
- Operational acceptance requires the Stage 0 one-customer slice, not only technical tests.

## 11. Observability

Every implemented run must eventually record:

- Workflow and contract version
- Run and account identifiers
- Step start, completion, failure, and duration
- Source/provider and attempt count
- Records found, accepted, deduplicated, and rejected
- Token, provider, and variable cost when available
- Human-review status and reviewer edits
- No secrets, raw credentials, or unnecessary personal data

Stage 0 records research, review, revision, and cost measurements through a customer-specific working copy of the existing opportunity feedback CSV. The shared file still contains recruitment-era labels.

## 12. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Provisional contracts harden unvalidated assumptions | Medium | High | Mark contracts pre-Gate-A and revise them against three real briefs |
| Stage 1 preparation distracts from discovery | Medium | High | Limit current work to documentation, contracts, fixtures, and tests |
| Public activity is presented as buying intent | Medium | High | Preserve evidence, hypothesis, uncertainty, and mandatory review boundaries |
| Provider terms do not allow snapshot storage | Medium | Medium | Store references only until rights and retention are reviewed |
| Duplicate accounts waste research cost | High | Medium | Canonical domain validation and idempotent account work units |
| Weak partial evidence produces false confidence | Medium | High | Use `needs_research` and prevent automated final qualification |
| Existing uncommitted work is overwritten | Low | High | Add focused files and make minimal living-document edits |

## 13. Progress log

- 18 August 2026 — Inspected the architecture brief, current status, decisions, experiments, research findings, next actions, manual workflows, templates, existing migrations, and repository conventions.
- 18 August 2026 — Defined the Stage 0 vertical-neutral operating specification.
- 18 August 2026 — Prepared Stage 1 contracts, fictional fixtures, tests, manifest, and workflow runbook.
- 18 August 2026 — Verified 12 unit tests, targeted lint, TypeScript checking, manifest parsing, production build, and Git whitespace checks. The broad `eslint .` scan was stopped because it hung on existing generated directories; the new Stage 1 directory passed targeted lint.
- 18 August 2026 — Updated current status, Experiment 8, and technical next actions. Stage 1 remains inactive before Gate A.
- 18 August 2026 — The founder subsequently approved supervised development execution. Implementation is recorded separately in `docs/lancara-stage-1-development-execution-plan-2026-08-18.md`.

## 14. Decision log

- Decision: Prepare Stage 1 boundaries but do not implement live ingestion before Gate A.
  - Reason: Discovery and output requirements remain unvalidated.
  - Alternatives rejected: building a production pipeline now; doing no technical preparation.
- Decision: Use strict Zod contracts as provisional workflow boundaries rather than creating database tables.
  - Reason: Contracts can be tested and revised without committing to persistence.
  - Alternatives rejected: immediate Supabase migration; documentation-only field lists.
- Decision: Use one account per work item.
  - Reason: It creates clear idempotency, retry, provenance, and cost boundaries.
  - Alternatives rejected: one large batch payload as the primary unit.
- Decision: Keep the Stage 1 output upstream of human qualification and activation.
  - Reason: Human review is a durable product requirement, not only a temporary safety measure.

## 15. Completion criteria

This preparation plan can be marked complete when:

- The Stage 0 specification and Stage 1 workflow runbook exist.
- Contracts and all fictional fixtures pass unit tests.
- Lint, TypeScript/production build, and relevant existing tests pass.
- Living context documents accurately distinguish prepared from operational capabilities.
- No live integration, migration, outreach, or autonomous decision path has been introduced.

Live source adapters, persistent idempotency and audit storage, n8n orchestration, and production activation remain pending until Gate A requirements and real calibration evidence are documented and separately approved.

## 16. Follow-up work

- Conduct discovery conversations and complete Gate A synthesis.
- Run the first manual calibration slice.
- Revise provisional contracts using real briefs and customer decisions.
- Write a database migration plan only if persistent Workflow V0 storage is justified.
- Review the completed supervised development pipeline in `docs/lancara-stage-1-development-execution-plan-2026-08-18.md`.
- Consider customer review storage only after Gate B.
- Consider production monitoring and required activation integrations only after Gate C.
