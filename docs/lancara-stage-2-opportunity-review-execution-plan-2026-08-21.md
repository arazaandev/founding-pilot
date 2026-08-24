# Lancara Stage 2 Opportunity Review Workspace V0

Status: Complete — dedicated non-production persistence verified
Owner: Lancara founder
Created: 21 August 2026
Last updated: 24 August 2026

## 1. Objective

Build the smallest persistent internal workspace that lets the founder inspect supervised Stage 1 output, complete human qualification, preserve the distinction between commercial potential and evidence confidence, and retain a review and audit history.

The centre of gravity is one evidence-backed opportunity record. The workspace is not a contact database, campaign manager, CRM, automated qualification engine, or customer-facing product.

## 2. Why now

Stage 0 defines the manual account, evidence, hypothesis, qualification, action, feedback, time, and cost chain. Stage 1 now produces structured development-only output that stops at a mandatory human-review checkpoint, but that output is process-local and has no persistent review surface.

The founder explicitly authorized Stage 2 on 21 August 2026. That authorization creates a direct operational reason to build an internal review tool despite Lancara remaining before Gate A. It does not provide evidence that customers value the briefs, use them, or will pay.

## 3. Current state

- Phase: Phase 1.5 — Founder Operating System.
- Gate status: before Gate A; Gate B has not been reached.
- Stage 0: vertical-neutral playbook, account-universe, evidence, and opportunity ledgers plus a fictional walkthrough.
- Stage 1: runnable development-only TypeScript pipeline with supervised manual input, approved source-type checks, supplied-locator deduplication, safe retries and failures, estimated successful-response costs, process-local sequential idempotency, audit events, mandatory human review, and activation disabled.
- Existing persistence: Supabase stores public calibration applications only.
- Existing access: an HTTP-only shared-password admin cookie protects admin pages and mutations.
- Existing public routes remain acquisition, positioning, fictional sample, application, and calibration explanation.
- No live source adapter, recurring monitoring, customer workspace, contact store, CRM integration, Instantly integration, automated qualification, activation, or outreach exists.

The Stage 2 workspace will remain development-only until real customers review real briefs at Gate B. Building the workspace does not advance the validation gate.

## 4. Scope

### Included

- Authenticated `/admin/opportunities` queue.
- Authenticated `/admin/opportunities/[id]` detail and human-review form.
- Server-side review mutation route with UUID and payload validation.
- Version-controlled review rules for approve, edit, reject, and postpone decisions.
- Separate categorical commercial-potential and evidence-confidence assessments.
- Recommended actions limited to `contact_now`, `verify_first`, `monitor`, `postpone`, and `do_not_pursue`.
- Database migration for the minimum Stage 0/1 opportunity, evidence, signal, workflow-cost, review, and audit records.
- Server-only repository interface and Supabase implementation.
- Test-only in-memory repository.
- Read-only Harborline fixture mode when Supabase is absent, with persistence actions disabled.
- Loading, empty, unavailable, error, validation, desktop, and mobile states.
- Automated domain, repository, route-handler/authentication, and browser tests.

### Excluded

- Live evidence collection, scraping, source-provider selection, or domain allowlisting.
- Automated source verification, category qualification, commercial assessment, stakeholder priority, contact-now recommendation, or customer-facing approval.
- Contacts, personal emails, candidate data, campaigns, mailboxes, sending, enrolment, activation, CRM identifiers, or Instantly identifiers.
- n8n workflow exports or production workflows.
- Persistent or concurrent Stage 1 execution idempotency.
- Continuous or recurring monitoring.
- Customer accounts, customer-facing access, public navigation, or a large dashboard.
- Production data, deployment, migration execution against production, push, or pull request creation.
- Changes to public commercial labels.

## 5. Assumptions and open questions

- Assumption: the existing shared-password admin session is sufficient for this development-only, single-operator workspace.
  - Evidence: all current admin pages and mutations use the same pattern.
  - How it will be tested: unauthenticated page access must redirect and unauthenticated API access must return 401.
- Assumption: low, medium, and high categorical assessments provide enough precision for V0.
  - Evidence: Stage 0 explicitly rejects unvalidated numerical precision.
  - How it will be tested: the form and persistence contracts will preserve the two values separately and customer feedback will determine whether the taxonomy changes.
- Assumption: a reviewer label is the minimum necessary actor identity until role-based accounts exist.
  - Evidence: the current workspace has one shared administrator session and Stage 0 requires a reviewer.
  - How it will be tested: every mutation requires a non-empty reviewer and the audit event preserves it.
- Assumption: source references, concise excerpts, limitations, and contradictions are sufficient; raw snapshots are unnecessary.
  - Evidence: Stage 0 requires provenance while storage rights and retention for snapshots remain unresolved.
  - How it will be tested: the fictional record must render the complete evidence and uncertainty chain without a raw snapshot.
- Open question: which assessment labels and review reasons customers find useful after Gate B.
- Open question: the production retention period for customer evidence, reviews, and audit events.
- Open question: whether the existing shared-password session should be replaced by per-user authentication before any customer or production use.
- Open question: how Stage 1 results will be imported after real manual calibration revises the provisional contracts.

## 6. Proposed design

### Workflow

```text
Authenticated internal operator
→ opportunity queue
→ structured account, evidence, signal, hypothesis, uncertainty, and cost record
→ human review form
→ domain validation
→ server-only repository
→ atomic review + opportunity version + audit event
→ refreshed review history
```

When Supabase is not configured:

```text
Authenticated internal operator
→ prominently labelled Harborline fictional fixture
→ read-only queue and detail
→ disabled review controls
→ explicit configuration guidance
```

### Data model

All primary keys are UUIDs. Every mutable primary record has created and updated timestamps where appropriate. All opportunity tables enable row-level security and define no public policies. Browser code never receives the service-role credential.

| Table | Purpose | Key fields and constraints |
|---|---|---|
| `opportunity_customers` | Customer boundary without customer contact data | unique `customer_key`, display name, fictional flag |
| `opportunity_playbook_versions` | Immutable customer-specific research rules referenced by an opportunity | customer foreign key, version key, workflow and contract versions, unique customer/version |
| `opportunity_accounts` | Canonical account and category-verification record | customer foreign key, canonical name/domain, country, proposed category, category status/rationale, unique customer/domain |
| `opportunity_workflow_runs` | Stage 1 execution identity, status, audit summary, and estimated cost | customer and playbook foreign keys, workflow/contract versions, duration, requests, retries, variable and LLM cost |
| `opportunity_evidence` | Observed facts, provenance, dates, verification, freshness, limitations, and contradiction references | account foreign key, URL or identifier requirement, source type, content hash, reviewer metadata rule |
| `opportunities` | Opportunity pattern and current human qualification | account, playbook, and workflow-run foreign keys; hypothesis, relevant service, uncertainty arrays, stakeholder-role JSON, lifecycle/review status, separate assessments, recommended action, mandatory-review flag, record version |
| `opportunity_evidence_links` | Exact supporting, conflicting, and category-evidence relationships | opportunity and evidence foreign keys, relationship type, unique link |
| `opportunity_signals` | Draft playbook-linked signal nominations | opportunity and playbook foreign keys, definition key, label, rationale, draft-only status |
| `opportunity_signal_evidence` | Evidence supporting each draft signal | signal and evidence foreign keys, unique link |
| `opportunity_reviews` | Immutable human qualification and decision history | opportunity foreign key, reviewer, server timestamp, decision, rationale, separate assessments, recommended action, verify-next, conditional rejection/postponement reason, before/after values and versions |
| `opportunity_audit_events` | Append-only mutation audit | opportunity and optional review foreign keys, actor, timestamp, record/version, before/after values, rationale |

The rendered opportunity brief is assembled from these records. No independent brief body is stored.

### Migration order and compatibility

1. Create the Stage 2 tables and constraints in dependency order.
2. Create lookup and uniqueness indexes.
3. Enable RLS on every new table without public policies.
4. Add a database trigger that validates and applies review inserts atomically: lock the opportunity, confirm the expected version, apply the review, increment the record version, and write the audit event.
5. Add table and column comments for development-only boundaries and sensitive fields.

The migration is additive. It does not alter the existing public application tables or require a backfill.

Rollback, if the migration has not received real data, drops the trigger/function and new tables in reverse dependency order. If any non-fixture review data exists, export and reconcile it before rollback. No destructive rollback will be run as part of this implementation.

### Authentication and access boundaries

- Every Stage 2 page calls the existing `isAdmin()` check and redirects unauthenticated users to `/admin/login`.
- Every review route independently calls `isAdmin()` and returns 401 on failure.
- The repository module is marked server-only and is the only opportunity module allowed to obtain the Supabase service-role client.
- Database access uses explicit field selection where practical and server-rendered DTOs.
- RLS is enabled with no public read or write policies. Service-role access occurs only from authenticated server code.
- The route performs schema validation before repository access.

### Human-review points

Every opportunity begins with `human_review_required = true`. A human must supply:

- reviewer label;
- decision (`approve`, `edit`, `reject`, or `postpone`);
- decision rationale;
- commercial-potential assessment;
- evidence-confidence assessment;
- recommended action;
- at least one verify-next item;
- rejection reason when rejected;
- postponement reason or next-review date when postponed.

The domain and database both reject `contact_now` when evidence confidence is low. The workspace exposes no Send, Enrol, Activate, or Contact control.

### API design

`PATCH /api/admin/opportunities/[id]/reviews`

- 401: unauthenticated.
- 400: invalid UUID, malformed JSON, or invalid review rule.
- 404: opportunity absent.
- 409: stale record version.
- 503: Supabase persistence unavailable.
- 500: sanitized persistence failure.
- 200: immutable review DTO, new record version, and audit event have been persisted atomically.

The request includes the expected opportunity record version to prevent silent overwrites. The server supplies the authoritative review timestamp.

### UI routes and states

- `/admin/opportunities`: queue with account, hypothesis, review/lifecycle status, commercial potential, evidence confidence, recommended action, latest observation, last review, and human-review state. URL query parameters provide keyboard-operable filters.
- `/admin/opportunities/[id]`: structured record sections for account/category, evidence/provenance/dates, draft signals, hypothesis/service/evidence links, uncertainty and alternatives, assessments/action, stakeholder roles, workflow/playbook/cost, review form, review history, and audit history.
- `loading.tsx` files provide loading states.
- Empty persistent state explains that no Stage 1 output has been imported.
- Missing configuration shows the read-only Harborline fixture and a prominent fictional-data notice.
- Repository failure shows a calm, actionable unavailable state without substituting fixture data for configured persistence.
- Invalid or missing UUID renders not found without database access.

### Failure handling

- Authentication fails closed before data access.
- Invalid route IDs and payloads fail before repository calls.
- Configured Supabase read failures are surfaced as unavailable; they do not silently switch to fixture mode.
- Review writes use optimistic record versions. Conflicts ask the reviewer to refresh and reconsider the current record.
- The database trigger keeps opportunity, review, and audit writes in one transaction.
- Error responses contain safe messages and no credentials, SQL details, or evidence bodies.
- Client review state remains editable after validation or transport failure.

### Audit and cost records

- Stage 1 workflow version, contract version, duration, source request count, retry count, and estimated variable/LLM costs remain visible as execution metadata, not as proof of production economics.
- Each review stores the complete previous and new qualification values and previous/resulting record versions.
- Each review creates one append-only audit event with actor, timestamp, entity, version, rationale, and before/after values.
- Logs may record safe operation and error codes but must not include the service role or unnecessary source excerpts.

## 7. Implementation milestones

### Milestone 1 — Domain and plan

- Create this execution plan.
- Define version-controlled Zod/TypeScript DTOs and review rules.
- Expected output: one inspectable contract for UI, repository, API, and migration behaviour.
- Validation: rule-focused unit tests.

### Milestone 2 — Persistence boundary

- Add migration `004` after inspecting existing sequence `001`–`003`.
- Add server-only repository interface and Supabase implementation.
- Add test-only in-memory repository.
- Add Harborline read-only fixture mapper.
- Expected output: a complete opportunity can be listed, fetched, reviewed, and audited without coupling UI code to Supabase.
- Validation: repository contract tests, migration review, TypeScript, and secret-boundary scan.

### Milestone 3 — Authenticated workspace

- Add queue, detail, loading, unavailable, empty, and fixture states.
- Add the review form and mutation route.
- Add Stage 2 entry to the existing internal admin page only.
- Expected output: an administrator can inspect the full evidence-to-decision record and persist an authorized review when configured.
- Validation: route-handler/authentication tests and browser acceptance.

### Milestone 4 — Verification and documentation

- Run the full configured unit suite, targeted lint, TypeScript, production build, browser acceptance, Git checks, secret scan, and prohibited-capability scan.
- Review migration syntax and constraints; run against a test database only if one is configured.
- Update living documents with only observed implementation and test results.
- Create one focused local commit without pushing.
- Expected output: a reviewable Stage 2 local commit and an accurate handoff.
- Validation: final diff and test evidence.

## 8. Data and privacy considerations

- Repository fixtures contain only fictional companies, `.example` domains, synthetic UUIDs, stakeholder roles, and synthetic reviewer labels.
- No contact table, contact names, personal emails, candidate data, message content, credentials, raw source snapshots, or production customer records are introduced.
- Evidence stores concise observed facts, optional excerpts, source references, dates, limitations, and verification metadata. Storage of source snapshots remains prohibited.
- Access is internal and server-side. RLS has no public policies.
- The V0 retention recommendation is to retain review and audit history for the life of the development experiment, then reassess before production. No automatic deletion is added because the final retention period and legal basis are unresolved.
- A future production plan must define per-customer access, user identities, retention/deletion procedures, source licensing, backup, and data-subject handling.

## 9. Failure handling and rollback

- UI and API failures are explicit and do not imply persistence.
- Fixture mode is selected only when configuration is absent, never when a configured database errors.
- The review form is disabled in fixture mode.
- Atomic review writes and optimistic version checks prevent partial or silent overwrites.
- The additive application code can be rolled back independently because existing public tables and routes are unchanged.
- Database rollback order: drop review trigger, drop trigger function, then drop audit, review, signal-evidence, signal, evidence-link, opportunity, evidence, workflow-run, account, playbook, and customer tables.
- Do not run rollback after material data exists without an export and explicit founder approval.

## 10. Testing and validation

### Unit and domain

- Low evidence confidence plus `contact_now` is rejected.
- Rejection requires a reason.
- Postponement requires a reason or next-review date.
- Commercial potential and evidence confidence remain separate through review writes.
- Audit records contain previous and new values plus versions.
- Missing and contradictory evidence remain visible in the complete DTO.
- Invalid UUIDs and malformed payloads are rejected.
- Fixture mode identifies itself as non-persistent and cannot save.

### Repository and integration

- List, fetch, save review, review history, and audit history follow one repository contract.
- Test-only in-memory review writes apply optimistic versions and preserve history.
- Supabase field mapping is exercised with a fake client where practical.
- Migration receives a manual syntax and constraint review.
- A real Supabase migration and persisted write are run only if a dedicated test database is configured.

### Authentication and API

- Unauthenticated review requests return 401 without repository access.
- Invalid IDs and payloads return 400.
- Missing Supabase configuration returns 503.
- Stale versions return 409.
- A valid authorized request persists through the injected test repository.

### Browser

- Unauthenticated opportunity routes redirect to admin login.
- Authenticated queue and detail render.
- Every fictional screen displays the exact fictional development-data notice.
- Fixture-mode review controls are disabled and explain why.
- Form validation is exercised in a persistence-capable browser test only when a test database is configured.
- Successful persisted review is exercised only when a test database is configured.
- Queue and detail have no horizontal overflow at desktop and mobile viewports.

### Repository-wide checks

- Configure Vitest to exclude unrelated generated `.pnpm-store` and `.site-build` trees.
- Run the complete Vitest suite.
- Run targeted ESLint for every changed TypeScript/TSX file.
- Run `tsc --noEmit`.
- Run the Next.js production build.
- Run `git diff --check`.
- Scan tracked and changed files for secrets.
- Scan for prohibited outreach, activation, contact-database, CRM, Instantly, scraping, and live-monitoring implementation.

Customer or operational acceptance still requires real brief review at Gate B; technical tests cannot satisfy it.

## 11. Observability

- Database audit events record actor, event time, opportunity, review, record version, rationale, and before/after values.
- Workflow-run records retain version, duration, request, retry, and estimated cost fields.
- API failures map to safe status codes and messages.
- Client mutation status is announced with an accessible live region.
- No monitoring or alerting service is introduced in this development slice.
- Production logs, alerts, backup verification, and service-level expectations remain deferred.

## 12. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Internal workspace is mistaken for validated customer product | Medium | High | Development-only labels, exact fictional notice, disabled fixture writes, and living-document gate statement |
| Shared-password access is insufficient for production | High | High | Keep Stage 2 internal; require per-user authorization plan before customer or production use |
| Fixture mode is mistaken for persistence | Medium | High | Prominent read-only state on queue, detail, and review form; no mutable fixture repository in application code |
| Review and audit diverge | Low | High | Apply opportunity update and audit event from an atomic database trigger and mirror it in repository tests |
| Unvalidated schema hardens provisional Stage 1 assumptions | Medium | High | Store only required Stage 0/1 fields, version records, and revisit after real briefs |
| Non-production verification is mistaken for production readiness | Medium | High | Record the dedicated project identity and test evidence; keep production migration, deployment, and customer access separately prohibited |
| Service-role credential reaches client code | Low | High | Mark data layer server-only and scan client output/source references |
| A contact or activation feature enters through UI wording | Low | High | Scope scan and no Send, Enrol, Activate, or Contact control |

## 13. Progress log

- 21 August 2026 — Confirmed branch `codex/lancara-stage-0-1` at expected commit `510bcc817e8b69198352a1218084e302ae63b0c7` with no tracked changes and only the protected `.pnpm-store/` and `.site-build/` artifacts untracked.
- 21 August 2026 — Created focused branch `codex/lancara-stage-2-review-workspace` from the verified Stage 0/1 commit.
- 21 August 2026 — Read repository context, Stage 0/1 specifications and code, existing auth/Supabase/API/test conventions, and relevant Next.js 16.3.0 route, dynamic segment, server/client, authorization, environment, and redirect guidance.
- 21 August 2026 — Confirmed Stage 2 is explicitly authorized but remains a development-only operational tool before Gate A and Gate B.
- 21 August 2026 — Implemented the version-controlled review contracts, read-only fixture, server-only repository boundary, authenticated queue/detail/API routes, responsive review interface, and additive migration `004`.
- 21 August 2026 — Added domain, repository, route-handler, migration, security-boundary, and browser coverage. The complete Vitest suite passed 45 tests across eight files; targeted ESLint, TypeScript, and the Next.js production build passed; 15 browser tests passed and one database-backed scenario was skipped because no test database was enabled.
- 21 August 2026 — Inspected the authenticated fictional queue and detail at desktop and 390px mobile widths in a real browser. The development-data notice, evidence chain, disabled fixture controls, and responsive layout were visible without horizontal overflow.
- 21 August 2026 — Confirmed the migration and persistent review path remain unexecuted. No customer, production, source-provider, contact, outreach, activation, deployment, push, or pull request work was performed.
- 24 August 2026 — Confirmed branch `codex/lancara-stage-2-review-workspace` at the expected starting commit `1e96181b7ff51689b69e7a2fbcd3e0076d10be08`, preserved the unrelated `.pnpm-store/` and `.site-build/` artifacts, and selected the dedicated non-production Supabase project `lancara-stage2-development` (`icchhxbuxuqzyxuwexyu`). The separate Stage 2 environment contained all three required variables, selected that project, and did not enable fixture mode; values were not printed or committed.
- 24 August 2026 — Applied migrations `001`–`004` to the empty dedicated project. Catalog verification observed 11 Stage 2 tables, 25 indexes, 17 foreign keys, all asserted constraints, the enabled atomic-review trigger, its security-definer function with fixed `public` search path, RLS enabled on every Stage 2 table, and zero policies.
- 24 August 2026 — Seeded only the fixed synthetic Harborline record on `harborline.example`. The seed began at record version 1 with no reviews and one import audit event.
- 24 August 2026 — Observed that SQLSTATE `40001` caused PostgREST to retry a deliberately stale write instead of returning the intended optimistic conflict. Added and applied additive migration `005_opportunity_review_conflict_sqlstate.sql`, changing only that conflict to SQLSTATE `P0001`; the API then returned the expected conflict without retrying.
- 24 August 2026 — Database integration checks passed for queue and detail reads, successful review persistence, atomic review/audit creation, stale-version rejection, invalid decision combinations, rollback when the review or audit write failed, unauthenticated API rejection, and anonymous RLS denial. Transactional SQL checks rolled back their mutations; final browser and repository runs left the synthetic record at version 3 with two reviews and three audit events.
- 24 August 2026 — The complete database-enabled Vitest run passed 52 tests across nine files. The database-backed browser run passed four scenarios with three fixture-only scenarios skipped; the fixture opportunity run passed four with three database-only scenarios skipped; the remaining public and application browser run passed 11. Desktop and 390px persisted layouts had no horizontal overflow, and the persisted synthetic record displayed the exact fictional-data notice.
- 24 August 2026 — Targeted ESLint, TypeScript, the Next.js production build, linked migration history, migration dry run, catalog SQL, transactional database SQL, `git diff --check`, credential scan, prohibited-capability scan, and client-bundle service-role scan passed. No production project or data, deployment, source provider, contact, outreach, activation, push, or pull request was used.

## 14. Decision log

- Decision: retain the existing admin cookie pattern for Stage 2 and enforce it at every page and mutation boundary.
  - Reason: the authorized scope is a single-operator development workspace, not production multi-user access.
  - Alternatives rejected: unauthenticated local route; premature customer identity system.
- Decision: use a server-only repository interface with Supabase production implementation, test-only in-memory implementation, and a separate read-only fixture provider.
  - Reason: it prevents UI/database coupling and prevents fictional mode from implying persistence.
  - Alternatives rejected: direct Supabase calls in components; mutable in-memory application fallback.
- Decision: keep assessment levels categorical.
  - Reason: the scoring model has not been validated and numerical precision would be unsupported.
  - Alternatives rejected: numeric score; one combined confidence/priority field.
- Decision: apply review, current opportunity state, and audit mutation atomically in the database.
  - Reason: every review must have a complete before/after audit record.
  - Alternatives rejected: independent client calls; best-effort audit inserts.
- Decision: store stakeholder roles only, not people or contact data.
  - Reason: roles are required by the opportunity brief while contact records are explicitly excluded.
  - Alternatives rejected: contact table; personal-profile enrichment.
- Decision: use migration number `004`.
  - Reason: the existing sequential migrations are `001`, `002`, and `003`.
  - Alternatives rejected: renumbering or modifying historical migrations.
- Decision: add `STAGE2_FORCE_FIXTURE_MODE=true` as an explicit read-only test switch.
  - Reason: browser verification showed that an existing local Supabase configuration can make an otherwise isolated fixture run ambiguous. The switch selects the fictional fixture before creating a persistent repository and never enables writes.
  - Alternatives rejected: deleting or overriding local credentials; silently falling back after a configured database error.
- Decision: use SQLSTATE `P0001` with the stable `OPPORTUNITY_VERSION_CONFLICT` message for optimistic conflicts.
  - Reason: observed PostgREST behaviour retried SQLSTATE `40001`, preventing a prompt and deterministic 409 response for an expected stale human-review submission.
  - Alternatives rejected: retaining the retriable serialization code; removing optimistic conflict detection.

## 15. Completion criteria

- This focused execution plan is complete and accurately reflects implementation and observed verification.
- Authenticated queue and detail routes exist and are absent from public navigation.
- The detail preserves account, category, evidence, provenance, dates, uncertainty, signals, hypothesis, relevant service, assessments, action, stakeholder roles, history, workflow version, and costs.
- Human reviews validate all required inputs and persist atomically when Supabase is configured.
- Commercial potential and evidence confidence remain separate.
- Low evidence confidence cannot be stored with `contact_now`.
- Review and audit history expose before/after values and versions.
- Fixture mode is exact, prominent, read-only, and visibly non-persistent.
- Automated activation and outreach remain impossible.
- Relevant unit, API/authentication, repository, browser, lint, TypeScript, build, Git, secret, and prohibited-capability checks are run and observed.
- Any unexecuted migration or persistence check is reported without claiming success.
- Living context documents record development-only status and unchanged validation gates.
- A focused local commit is created; nothing is pushed, deployed, or opened as a pull request.

## 16. Follow-up work

- Conduct comparable discovery and complete Gate A before treating provisional record fields as stable.
- Deliver and review three real calibration briefs to test Gate B.
- Revisit evidence, qualification, and review fields using observed customer decisions.
- Keep the verified dedicated project isolated from the existing main project; repeat the database suite after any persistence-schema or repository change.
- Define per-user authentication, customer isolation, retention, backup, and recovery before any production or customer access.
- Design a supervised Stage 1-to-Stage 2 import only after real calibration clarifies the contract.
- Consider recurring monitoring, production reliability, and integrations only after the relevant validation and payment gates.
- Document the naming overlap between public offer stages and internal product stages if it causes customer or operator confusion; do not change public labels in this slice.

## 17. Operational handoff

Persistent mode requires `ADMIN_PASSWORD`, `NEXT_PUBLIC_SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` in a process-isolated environment for the intended project, plus migrations `001`–`005`. `STAGE2_FORCE_FIXTURE_MODE=true` deliberately selects the fictional read-only workspace, and the default browser configuration uses that switch unless `STAGE2_E2E_USE_TEST_DB=true` is supplied with `STAGE2_E2E_OPPORTUNITY_ID`.

Migrations `001`–`005`, the minimum Harborline seed, catalog assertions, transactional persistence checks, service-role repository integration, anonymous RLS checks, authenticated API conflict handling, and the database-backed desktop and 390px browser flow were executed against only `lancara-stage2-development` (`icchhxbuxuqzyxuwexyu`). The linked migration dry run was empty after application. The schema remains provisional until Gate B feedback from real opportunity briefs; shared-password authentication, backup/recovery, production promotion, customer isolation, and real Stage 1 imports were not tested. This technical verification does not advance the validation gate.
