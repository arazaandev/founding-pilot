# Lancara Stage 1 development execution

Status: Complete
Owner: Lancara founder
Created: 18 August 2026
Last updated: 19 August 2026

## 1. Objective

Implement and execute a development-only Internal Workflow V0 that can accept supervised research records, enforce Lancara’s evidence and playbook boundaries, produce audit and cost information, and stop before every customer-facing commercial decision.

## 2. Why now

The founder explicitly requested execution of Stage 0 and Stage 1 after the preparation package was completed. The current validation gate does not support live collection, customer-facing automation, or production persistence, so the smallest safe implementation is a runnable pipeline engine with a supervised manual adapter and fictional execution.

## 3. Current state

Before this implementation, the repository contained strict provisional contracts, fictional fixtures, and a Workflow V0 runbook but no executable orchestration. Stage 0 had a specification but lacked vertical-neutral operating ledgers and a complete fictional walkthrough.

## 4. Scope

### Included

- Stage 0 playbook, account-universe, evidence, and opportunity-ledger templates
- Fictional Stage 0 walkthrough
- Development-only TypeScript pipeline engine
- Supervised manual packet adapter
- Account, playbook, and approved source-type boundary enforcement
- Evidence deduplication with reference preservation
- In-memory idempotency and conflict detection
- Retry handling and safe failed-account results
- Execution metrics and audit events
- CLI runner and automated tests

### Excluded

- Real customers, interviews, brief reviews, or validation claims
- Live web, provider, CRM, or Instantly adapters
- n8n workflow export or activation
- Supabase opportunity migrations or persistent idempotency
- Customer workspace
- Automated qualification, stakeholder priority, recommended action, activation, or outreach

## 5. Assumptions and open questions

- Assumption: A supervised packet is a useful bridge between manual Stage 0 work and later adapters.
  - Evidence: It exercises the contracts and control points without choosing unvalidated sources.
  - Test: Use it for the first manual calibration batch and record friction.
- Assumption: One account remains the correct retry and cost unit.
  - Evidence: The executed engine isolates account failures within a batch.
  - Test: Compare with the first 10–15-account manual batch.
- Open question: Which approved sources and provider contracts should the first live adapter support?
- Open question: Which store should provide persistent idempotency and audit history?
- Open question: Whether n8n adds sufficient value over direct server orchestration for V0.

The current engine does not enforce exclusion keys, normalize source locators, provide concurrent idempotency protection, or capture the cost of failed adapter attempts. Those behaviours remain provisional until manual calibration shows what is required.

## 6. Proposed design

```text
Stage 0 ledgers or supervised packet
→ strict work-item validation
→ idempotency check
→ per-account adapter execution
→ account, playbook, and approved source-type enforcement
→ evidence deduplication
→ safe retry or explicit failure
→ validated research result
→ metrics and audit events
→ mandatory human review
```

The pipeline accepts an adapter interface. Only `ManualPacketResearchAdapter` is currently available. All returned conclusions remain drafts and every successful run sets `automatedActivationAllowed` to false.

## 7. Implementation milestones

### Milestone 1 — Stage 0 operations

- Added a vertical-neutral playbook template and three linked ledgers.
- Added a fictional walkthrough using the same records as Workflow V0.
- Validation: artifact inspection and successful fictional pipeline execution.

### Milestone 2 — Pipeline engine

- Added strict adapter response validation, account and playbook boundary enforcement, approved source-type enforcement, evidence deduplication, retries, safe failures, estimated metrics, audit events, and process-local idempotency.
- Corrected the contract so complete failure can be represented without fabricated category evidence.
- Validation: unit tests and TypeScript checking.

### Milestone 3 — Supervised execution

- Added the manual packet adapter and CLI runner.
- Ran one fictional account through the pipeline.
- Observed two evidence items, one draft signal, one opportunity hypothesis, two source requests, estimated LLM cost, four audit events, and a mandatory human-review checkpoint.
- Validation: process exited successfully with activation disabled.

## 8. Data and privacy considerations

- All executable fixtures use fictional `.example` domains and synthetic identifiers.
- The pipeline collects no contacts, credentials, candidate data, customer secrets, or personal email addresses.
- Adapter errors expose only safe codes.
- No output is persisted or transmitted externally.
- Real source content, snapshots, retention, and customer separation require separate approval.

## 9. Failure handling and rollback

- Invalid top-level input stops before adapter execution.
- Invalid or unapproved adapter output becomes an explicit failed account with a safe error code.
- Retryable failures receive up to three attempts by default; permanent failures do not retry.
- Sequential idempotent replay in one process returns the stored in-memory result; changed input with the same run ID is rejected. Concurrent execution protection and persistence are not implemented.
- Evidence duplicates are merged and all internal references are remapped.
- Rollback removes the runner, adapter, and engine while retaining the prepared contracts and Stage 0 manual artifacts. No production data migration exists.

## 10. Testing and validation

- Contract happy path and conflicting-evidence path
- Duplicate accounts and cross-account evidence rejection
- Verified-evidence reviewer requirements
- Failed-account representation without fabricated evidence
- Human-review and no-activation enforcement
- Successful pipeline execution
- Idempotent replay and conflict
- Transient retry and permanent failure
- Approved source-type enforcement
- Evidence deduplication
- Malformed adapter output handling
- Full unit suite, targeted lint, TypeScript, production build, manifest parsing, and CLI execution

## 11. Observability

The execution returns ordered audit events with run ID, account ID, step, status, timestamp, attempt, safe error code, and affected-record count when relevant. Result metrics include duration, source requests, retry count, estimated variable cost, and estimated LLM cost from successful adapter responses. Failed adapter attempts do not currently report complete request or cost metrics. Persistence and provider-level telemetry remain deferred.

## 12. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Development engine is mistaken for live monitoring | Medium | High | Manifest and documentation state manual, local, and development-only |
| Manual packet contains unsupported conclusions | Medium | High | Strict contracts, approved source-type enforcement, and mandatory human review |
| In-memory idempotency is mistaken for durable or concurrent protection | Medium | Medium | Explicitly document process-local, sequential scope |
| Provisional fields harden before customer use | Medium | High | Revise after Gate A and the first three real briefs |
| Retry hides permanent provider problems | Low | Medium | Only explicitly retryable adapter errors retry |

## 13. Progress log

- 18 August 2026 — Founder explicitly requested Stage 0 and Stage 1 execution.
- 18 August 2026 — Added Stage 0 playbook and operating ledgers.
- 18 August 2026 — Implemented the development pipeline, supervised adapter, runner, audit, retry, deduplication, safe failure, and idempotency.
- 18 August 2026 — Executed the fictional Harborline packet successfully with human review required and activation disabled.
- 19 August 2026 — Reconstructed the focused Stage 0/1 scope on `origin/main` commit `6683c26` without the mixed demo, Cursor, IT-services, or architecture changes.
- 19 August 2026 — The default Vitest scan traversed an unrelated untracked `.site-build/peer-summary-blueprint` tree and failed 26 third-party suites. The complete repository suite was rerun with that external tree excluded and passed 26 tests across three files.
- 19 August 2026 — Targeted ESLint, TypeScript, manifest and package parsing, the Next.js production build, the fictional Workflow V0 CLI, tracked diff checking, and targeted new-file whitespace checking passed. The production build generated 12 routes and no `/demo` route.

## 14. Decision log

- Decision: Execute only a supervised development pipeline before Gate A.
  - Reason: It satisfies the founder’s implementation instruction without inventing providers or automating commercial judgment.
  - Alternatives rejected: live scraping; production database; documentation-only preparation.
- Decision: Keep idempotency in memory for this slice.
  - Reason: Persistent storage has not been operationally justified and requires a database plan.
  - Alternatives rejected: premature Supabase opportunity schema; filesystem production state.
- Decision: Represent total failure with no category evidence.
  - Reason: The system must never fabricate evidence to satisfy a schema.
  - Alternatives rejected: fail the entire batch; create placeholder evidence.

## 15. Completion criteria

- Stage 0 operating artifacts exist and link to a fictional walkthrough.
- The development pipeline executes a supervised packet.
- Tests cover safety, retry, idempotency, deduplication, and failure paths.
- The workflow always stops at human review with activation disabled.
- No live integration, production persistence, or outbound action exists.
- Living documentation distinguishes implemented functionality from validation and production readiness.

## 16. Follow-up work

- Conduct Gate A discovery and run the first real manual calibration.
- Revise contracts using actual evidence and brief-review requirements.
- Select and approve the first source adapter.
- Create a database plan if persistent idempotency and audit storage become necessary.
- Decide whether n8n or direct server orchestration should run Workflow V0.
- Defer production monitoring and activation integrations until the relevant validation gates.
