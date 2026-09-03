# Lancara Controlled Evidence Intake and Import V0

Status: Complete; focused security hardening prepared locally and not applied
Owner: Lancara founder
Created: 27 August 2026
Last updated: 28 August 2026

## 1. Objective

Create a controlled, auditable boundary that moves founder-verified research into the development-only Stage 2 opportunity review queue without weakening human qualification or activating a live source.

```text
Approved source or supervised research
→ evidence candidate
→ founder verification
→ Stage 1 validation
→ transactional Stage 2 import
→ opportunity review queue
→ human qualification
→ customer brief
→ observed feedback
```

Technical completion prepares the first validation slice. It does not satisfy Gate A or Gate B.

## 2. Why now

Stage 1 can validate supervised research packets and Stage 2 can persist and review a complete opportunity, but no durable bridge connects them. The existing Stage 2 seed is SQL fixture data, and Stage 1 idempotency is process-local. A narrow import transaction and a supervised evidence-candidate boundary remove that operational gap while keeping live collection and autonomous decisions deferred.

## 3. Current state

Verified starting state on 27 August 2026:

- Branch `codex/lancara-controlled-evidence-import-v0` was created in a clean worktree from exact commit `90056e0ae9da825fea9810dd7d74699f3fb894cb`.
- That commit is the verified Stage 2 persistence checkpoint and has parent `1e96181b7ff51689b69e7a2fbcd3e0076d10be08`.
- Migrations `001`–`005` were previously verified only on dedicated non-production project `lancara-stage2-development` (`icchhxbuxuqzyxuwexyu`).
- Stage 1 accepts supervised input, produces `ResearchWorkResult`, and stops at human review, but its result does not yet carry a complete import identity and its idempotency is in-memory only.
- Stage 2 has server-only persistence, immutable human reviews, atomic review/audit writes, categorical assessments, and anonymous RLS denial.
- The project remains in Phase 1.5, before Gate A. Gate B has not been reached.
- The dirty `main` worktree contains user-owned artifacts that are outside this worktree and outside this plan.

## 4. Scope

### Included

- A versioned Stage 1 result identity sufficient to bind customer, playbook, workflow run, account, and source-record version.
- Runtime validation of every import request and embedded `ResearchWorkResult`.
- One server-only PostgreSQL RPC for the complete logical Stage 2 import.
- Durable import identity, packet hash, completion audit, conflict queue, and deterministic replay.
- Canonical customer, playbook, account, workflow-run, evidence, signal, opportunity, cost, link, and import-audit writes.
- Protection for immutable human reviews and reviewed opportunities.
- An approved-source registry and supervised/deterministic adapter boundary with no live provider.
- Collection-run, raw-document-metadata, evidence-candidate, duplicate, error, cost, human-review, and audit records.
- A server-only collection persistence RPC and an atomic candidate-review boundary.
- A transformation from human-approved candidates to a valid supervised Stage 1 packet.
- Fictional `.example` fixtures, database verification, security checks, and a one-customer validation runbook.

### Excluded

- Firecrawl, LinkedIn, Google, news-provider, enrichment, login/session, or other live-source connectors.
- Recurring or continuous monitoring.
- Raw full-page storage by default.
- Contact harvesting, personal-email enrichment, candidate data, CRM/Instantly activation, message sending, or automated outreach.
- Autonomous evidence approval, opportunity approval, evidence-confidence assignment, commercial qualification, stakeholder priority, or `contact_now` recommendation.
- Customer-facing access, production deployment, production migration, or production data.

## 5. Assumptions and open questions

- Assumption: an importable Stage 1 result must carry explicit customer, playbook, approved-source, and source-record identity.
  - Evidence: the Stage 2 schema is customer-scoped, while the Stage 1 `ResearchWorkResult` at the checkpoint omitted customer identity.
  - Test: bump the provisional contract and reject identity or version mismatches before the RPC.
- Assumption: a changed import for an account/playbook that already has an opportunity is ambiguous and should be queued, not merged.
  - Evidence: silently replacing evidence beneath an existing human review could invalidate the review.
  - Test: preserve the opportunity and every review byte-for-byte while recording a pending import conflict.
- Assumption: new imported opportunities should remain `unassessed`, `unreviewed`, and human-review-required.
  - Evidence: final confidence, commercial interpretation, and action remain human decisions.
  - Test: the RPC exposes no assessment or approval input and database constraints reject low-confidence `contact_now`.
- Assumption: metadata, a content hash, a minimal factual extraction, and an optional short excerpt are enough for V0.
  - Evidence: full-page retention rights are unresolved and Stage 2 already avoids raw snapshots.
  - Test: deterministic fixtures complete the evidence chain without a raw body.
- Open question: which live source families, domains, paths, and contractual terms will be approved after Gate A.
- Open question: what production retention, deletion, backup, and data-subject procedures will be required.
- Open question: whether shared-password administration is adequate beyond the single-founder development workspace.
- Open question: which provisional fields change after three real briefs are reviewed.

## 6. Proposed design

### Import bridge

The TypeScript boundary parses an import envelope whose `result` must pass the versioned `researchWorkResultSchema`. It verifies customer/playbook bindings, complete provenance, approved source types, valid date ordering, verified evidence, review-ready account results, and mandatory no-activation state. It canonicalizes the parsed value, computes a SHA-256 packet hash, converts it to the RPC payload, and makes exactly one database call.

The PostgreSQL function holds transaction-scoped advisory locks for workflow-run and customer identity. It performs identity and reviewed-opportunity preflight checks before changing Stage 2 entities. A successful call writes the complete graph and audit records in one transaction. Any raised structural error rolls everything back.

### Idempotency

- Workflow run ID is the primary delivery identity.
- The packet hash includes customer, playbook, schema/workflow versions, account identity, source record version, evidence, signals, hypothesis, and metrics.
- Exact replay returns the stored completion payload and creates no duplicate entity, cost, conflict, or completion-audit record.
- Reuse of a workflow run ID with a different packet hash creates a durable pending conflict rather than overwriting the original import.
- Canonical account identity uses customer plus source account ID and canonical domain.
- Evidence identity uses account plus canonical source locator, observation date, and content hash; a new incoming evidence UUID may resolve to the existing canonical evidence row.
- Database uniqueness and advisory locks provide concurrent protection; no process-local memory is used.

### Human-review protection

- Import has no fields for a final review decision or automatic approval.
- New opportunities start unassessed, unreviewed, and human-review-required.
- Any existing opportunity for the same customer/account/playbook is treated as an ambiguous version boundary and routed to `opportunity_import_conflicts`.
- Existing opportunity and review rows are never updated or deleted by the importer.
- Conflict records retain only safe identity/version/hash details and start in `pending` for human resolution.

### Controlled intake

```text
approved source registry
→ supervised manual or deterministic fixture adapter
→ collection run
→ raw-document metadata
→ extracted evidence candidate
→ pending verification
→ approved | rejected | needs research
→ supervised Stage 1 packet
```

Source records define the operational controls required before collection: source type, domain, non-live collection method, access/terms review, permitted paths, freshness age, rate-limit policy, retention policy, and enabled state. The V0 adapter supports only supervised manual input and deterministic fixtures.

Collection persistence stores canonical locators, titles, timestamps, content hashes, extraction versions, minimal facts, optional short excerpts, optional explicitly allowed storage references, safe errors, time, and variable cost. It does not define a raw page-body column.

Candidate reviews are immutable history. A trigger locks the candidate, checks the expected version, prevents re-review of a terminal decision, prevents stale-candidate approval, updates current candidate state, and appends an intake audit event atomically.

### Proposed database changes and migration order

1. `006_controlled_stage1_import_v0.sql`
   - Add source-account and source-record identity to existing Stage 2 records.
   - Add import-run, import-conflict, and import-audit tables.
   - Add import uniqueness/indexes and RLS with no public policies.
   - Add `import_research_work_result_v0(jsonb,text)` with service-role-only execution.
2. `007_controlled_evidence_intake_v0.sql`
   - Add source registry, collection runs, raw-document metadata, candidates, candidate reviews, and intake audit tables.
   - Add deterministic duplicate indexes and RLS with no public policies.
   - Add service-role-only collection persistence RPC and atomic candidate-review trigger/function.

Both migrations are additive. Existing application tables and immutable human-review rows are not rewritten. Existing Stage 2 account IDs are backfilled as source account IDs, and existing opportunity source-record versions default to `1`.

### Compatibility and rollback

Historical Stage 2 rows using contract/workflow `0.1.0` remain readable. New imports use the versioned Stage 1 contract introduced in this work. Application review reads do not depend on the new import tables.

Before material non-fixture data exists, rollback drops the new intake trigger/functions and tables, then the import function/tables/indexes and added identity columns in reverse dependency order. No rollback command will be executed. If any non-fixture import, conflict, candidate review, or audit exists, export and reconcile it before an explicitly approved rollback.

### Data access and RLS

- All new tables enable RLS and define no public policies.
- RPC execution is revoked from `public`, `anon`, and `authenticated`, and granted only to `service_role`.
- TypeScript Supabase modules import `server-only`.
- Browser components do not import the modules or service-role environment name.
- Anonymous reads return no rows and anonymous writes/RPC calls fail.

### Conflict handling

Structural validation, identity corruption, unsupported sources, bad dates, or database constraint failures raise stable safe codes and leave no partial graph. Business/version ambiguity creates a durable pending conflict and import audit event while preserving the existing opportunity and reviews.

### Cost tracking and observability

- Imports retain workflow duration, source requests, retries, variable cost, and LLM cost once per workflow run.
- Collection runs retain research minutes, source requests, variable cost, counts, status, and safe error code.
- Import and intake audit events retain actor, time, safe event type, version/hash identity, and minimal structured details.
- Errors and audit payloads exclude credentials and raw documents.

## 7. Implementation milestones

### Milestone 1 — Stage 1 to Stage 2 import bridge

- Version the Stage 1 result identity.
- Add migration `006`, the single-call server import client, fictional fixtures, and focused tests.
- Verify successful import, rollback, replay, changed packet, concurrent duplicate, canonical evidence handling, reviewed conflict, preserved reviews, unassessed state, RLS, and safe errors.
- Expected output: founder-verified Stage 1 results can enter the development Stage 2 queue transactionally.

### Milestone 2 — Controlled evidence-ingestion foundation

- Add migration `007`, provider-neutral contracts, supervised adapter, collection pipeline, persistence client, approval-to-Stage-1 transformation, and fictional fixtures.
- Verify source/domain/path controls, stale policy, duplicate relationships, failed collection costs, candidate state restrictions, human approval, RLS, and no raw-body/contact fields.
- Expected output: controlled manual evidence can be staged and approved without a live source.

### Milestone 3 — Validation slice and documentation

- Add the one-customer runbook and update living documents.
- Record exact technical verification without changing gate claims.
- Expected output: a founder can run the next Gate B preparation slice without presenting it as completed.

## 8. Data and privacy considerations

- Automated fixtures use fictional companies, UUIDs, reviewer labels, and `.example` domains only.
- No customer, candidate, contact, personal-email, credential, or message data is added.
- Full copied web pages are not stored by default and have no schema column.
- Short excerpts must be necessary, proportionate, and allowed by the source policy.
- `robots.txt` is not treated as permission; terms/access review is separately required.
- Storage references are allowed only when the registry explicitly permits retained content and a deletion date is recorded.
- Copyright, privacy, source terms, deletion rights, and retention must be reviewed again before any live adapter.

## 9. Failure handling and rollback

- TypeScript rejects malformed input before database access.
- The import and collection writers each make one RPC call.
- PostgreSQL exceptions roll back the entire call.
- Stable domain conflicts return safe codes; unexpected database messages are replaced with generic safe errors.
- Collection adapter failures retain only a safe error code and reported time/cost.
- Exact replays are read-only responses from durable completion state.
- No destructive rollback is part of this execution.

## 10. Testing and validation

- Stage 1 contract and pipeline tests for valid/invalid identity, versions, source types, provenance, dates, and mandatory review.
- Import unit tests for parsing, mapping, fingerprinting, one-call RPC use, safe errors, and server-only boundary.
- SQL verification for complete import, injected rollback, cost/audit persistence, replay, changed packet, concurrent/unique behaviour, reviewed conflicts, byte-for-byte review preservation, and unassessed imports.
- Intake unit tests for approved source/domain/path, duplicate locator/hash, stale policy, safe collection failure/cost, candidate-state restrictions, and approved-candidate transformation.
- SQL verification for source controls, collection persistence, candidate review, duplicate relationship, failed collection cost, RLS, and anonymous denial.
- Full Vitest, targeted ESLint, TypeScript, existing and new migration verification, relevant integration tests, existing browser regression tests, production build, `git diff --check`, credential scan, prohibited-capability scan, and client-bundle service-role scan.
- Database execution is allowed only after re-verifying project `icchhxbuxuqzyxuwexyu`, fixture mode state, migration history/dry run, and absence of any target reference to `hgxgulanaexektbhwpnn`.

Observed completion evidence on 27 August 2026:

- Migrations `006` and `007` were dry-run and then applied only to `lancara-stage2-development` (`icchhxbuxuqzyxuwexyu`). A final linked dry run reported the remote database up to date, and linked schema lint reported no errors.
- The database-enabled Vitest run passed all 97 tests across 20 files, including the Stage 2 persistence suite and both new import/intake integration suites.
- Playwright passed 15 fixture-mode tests with the 3 database-only scenarios skipped, then passed 4 persistent-mode tests with the 3 fixture-only scenarios skipped.
- TypeScript, changed-file ESLint, the Stage 1 workflow CLI, JSON parsing, SQL verification, `git diff --check`, credential-pattern scanning, prohibited-capability scanning, fictional-URL scanning, and the client-bundle service-role scan passed.
- `next build --webpack` passed with compilation, type generation, and 13 static/dynamic route outputs. The default Turbopack build could not be used in the isolated worktree because its `node_modules` junction resolves outside the worktree root; this is an environment limitation, not a successful default-build result.
- The persistent browser test changed only the fictional Harborline opportunity, which was reseeded afterward to record version `1`, zero reviews, and one seed audit event.
- No production project, production data, customer data, live source, deployment, outreach, or automated approval was used.

Security review and handoff evidence on 28 August 2026:

- A focused review found a high-integrity database-boundary defect: a direct service-role call to the collection RPC could submit a candidate already marked `approved` or `rejected`, bypassing the immutable candidate-review path. The import RPC also relied on TypeScript, rather than PostgreSQL, for several human-review and review-readiness invariants.
- Migration `008_harden_controlled_evidence_boundaries_v0.sql` was prepared locally. It places validated wrappers under the public RPC names, revokes service-role execution from the renamed unchecked implementations, repeats the material intake/import policies in PostgreSQL, and sets an empty fixed `search_path` on every `SECURITY DEFINER` function introduced by migrations `004`-`007`.
- TypeScript collection persistence now rejects terminal candidate state before making the RPC. Focused unit and database regression cases cover terminal candidate insertion and unverified-evidence import attempts.
- Migration `008` was not applied. A dry run against only `lancara-stage2-development` (`icchhxbuxuqzyxuwexyu`) listed it as the sole pending migration. The currently applied `001`-`007` schema linted with no errors.
- The complete Vitest run passed 84 tests and skipped 20 database-enabled tests across three files. The corrected database regressions and updated catalog SQL were not executed because migration `008` remains unapplied; the available ignored credential file also does not contain the anonymous key required by those suites.
- The relevant fixture opportunity browser suite passed four tests and skipped three persistent-database cases. A broader 18-test fixture run passed 14, skipped three persistent cases, and timed out in one unrelated application-flow scenario. The milestone-specific opportunity suite passed cleanly on rerun.
- Targeted ESLint, TypeScript, the Stage 1 workflow CLI and JSON parse, the Webpack production build, `git diff --check`, credential/prohibited-capability/fictional-URL scans, forbidden-project review, and the client-bundle service-role scan passed.
- PR #10 remains open, draft, cleanly mergeable, and checked successfully by Vercel. Its preview exists behind Vercel deployment protection. Unauthenticated root and admin requests redirect to Vercel SSO, and the review API returned `401`; inspected public HTML exposed neither Harborline fixture content nor service-role markers.
- Preview environment metadata could not be inspected through the available authenticated tooling. Whether Preview receives `ADMIN_PASSWORD` or `SUPABASE_SERVICE_ROLE_KEY`, which Supabase ref it targets, and whether `STAGE2_FORCE_FIXTURE_MODE` is set remain unknown. Persistent Preview access is therefore possible but unverified from the server-mode selection code.
- The implementation branch was not pushed and no stacked pull request was opened. That hold remains until an authorized read-only Vercel metadata inspection proves that Preview cannot expose persistent development or production records.

## 11. Observability

- Import completion and conflicts are queryable by workflow run, packet hash, customer, playbook, status, and time.
- Opportunity import audit remains attached to each created opportunity.
- Candidate and collection audit is queryable by source, run, candidate, event, actor, and time.
- No live alerting or recurring monitor is introduced.

## 12. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Import mutates evidence beneath a human decision | Medium | High | Treat any existing account/playbook opportunity as a pending conflict and never update its review graph |
| Provisional Stage 1 fields harden before customer use | Medium | High | Explicit contract version, source-record version, and Gate B review condition |
| Exact replay creates duplicated costs or audit | Medium | High | Durable run/hash identity, advisory lock, uniqueness, stored completion payload |
| Source approval is mistaken for collection permission | Medium | High | Separate terms/access status, permitted paths, retention, and enabled state |
| Minimal excerpt still exceeds lawful need | Low | High | Optional bounded excerpt, metadata-only default, no raw body |
| Development schema is mistaken for production readiness | Medium | High | Non-production-only documentation, no deployment, unchanged validation gates |
| Service-role secret reaches browser or logs | Low | High | Server-only imports, single RPC, safe errors, source and bundle scans |

## 13. Progress log

- 27 August 2026 — Verified the Stage 2 checkpoint, clean implementation worktree, current context, Stage 0/1 contracts and pipeline, Stage 2 migrations/repository/review transaction/tests, and execution-plan requirements.
- 27 August 2026 — Confirmed the current gate is before Gate A and that technical work must not be presented as Gate B evidence.
- 27 August 2026 — Defined the import, idempotency, conflict, intake, retention, RLS, and rollback design in this combined plan.
- 27 August 2026 — Implemented and committed the versioned Stage 1 result plus transactional Stage 2 import bridge, including durable replay/conflict protection and migration `006`.
- 27 August 2026 — Implemented the provider-neutral controlled-intake boundary, supervised adapter, human candidate review, Stage 1 conversion, migration `007`, and one-customer runbook without activating a live provider.
- 27 August 2026 — Applied both migrations only to the dedicated non-production project and completed unit, integration, SQL, browser, build, lint, type, security, and fixture-data verification.
- 27 August 2026 — Preserved the validation status: Lancara remains before Gate A and Gate B remains unmet. The result is operational preparation, not customer evidence.
- 28 August 2026 — Reviewed PR #10, its Vercel checks, and the unauthenticated preview boundary without authenticating to the application or changing Vercel settings.
- 28 August 2026 — Prepared focused database-boundary hardening and regression coverage after finding that direct service-role RPC calls could bypass TypeScript-only policy checks. Migration `008` remains unapplied pending separate authorization.
- 28 August 2026 — Withheld the branch push and stacked draft PR because Preview environment metadata and its Supabase target could not be verified safely through the available authenticated tooling.

## 14. Decision log

- Decision: version the Stage 1 result contract instead of inferring customer identity from a playbook string.
  - Reason: transactional customer isolation and durable idempotency require explicit identity.
  - Alternatives rejected: parsing customer keys from strings; accepting an unbound result.
- Decision: one PostgreSQL function owns the complete Stage 2 import.
  - Reason: unrelated Supabase calls cannot guarantee atomicity.
  - Alternatives rejected: client-orchestrated upserts; best-effort cleanup.
- Decision: route every existing account/playbook opportunity version to conflict rather than merge.
  - Reason: this is the smallest rule that cannot silently invalidate a human review.
  - Alternatives rejected: incoming-wins merge; last-write-wins; deleting old reviews.
- Decision: new imports carry no final assessment or action.
  - Reason: the review queue exists to make those human decisions.
  - Alternatives rejected: imported `contact_now`; automated opportunity approval.
- Decision: support only supervised manual and deterministic fixture adapters.
  - Reason: live source selection and terms review remain unvalidated and unauthorized.
  - Alternatives rejected: Firecrawl, search-engine, LinkedIn, or news activation.

## 15. Completion criteria

- The import boundary accepts only the current runtime-validated `ResearchWorkResult` and rejects incomplete/unverified packets.
- The complete logical import is one database transaction and passes rollback injection.
- Exact and concurrent replay are deterministic with no duplicate costs, opportunities, audits, or conflicts.
- Changed packets and reviewed-opportunity conflicts are durable and human-resolvable.
- Existing reviews remain byte-for-byte unchanged.
- New opportunities remain unassessed, unreviewed, and human-review-required.
- Controlled source, collection, candidate, review, duplicate, cost, and audit records exist without a live source.
- Only approved candidates can produce a supervised Stage 1 packet.
- RLS, server-only secrets, anonymous denial, tests, build, scans, and documentation are verified and reported accurately.
- Two focused local commits exist, and the new implementation branch is not pushed.
- The focused hardening is committed separately, migration `008` is not applied, and its database-backed regression/catalog checks remain required after an explicitly authorized development-only migration.

## 16. Follow-up work

- Conduct qualified discovery and complete Gate A synthesis.
- Select one qualified customer and one narrow playbook.
- Run the prepared 10–15 account slice and deliver three human-reviewed briefs.
- Record customer decisions and actual actions to test Gate B.
- Revisit fields, freshness, source policies, and retention from observed use.
- Approve a specific live-source decision separately only when the gate and source terms justify it.
- Define per-user authorization, production isolation, backup/recovery, deletion, and operational monitoring before production promotion.
