# Lancara Current Status

Last updated: 28 August 2026

## Company

Lancara is being developed as an opportunity-intelligence company for B2B service businesses.

Its long-term product is broader than recruitment. Recruitment is the current validation vertical, not the permanent definition of the company.

Core promise:

> Know which companies to approach, why they may need your services, why the timing matters, and what your team should do next.

Tagline:

> Research less. Approach better.

## Current product stage

Lancara is in founder-led customer discovery and manual workflow validation.

The following public-acquisition work is complete:

- Lancara brand and positioning
- Public website
- Free Opportunity Calibration offer
- Paid Founding Pilot packaging
- Multi-step application form
- Supabase application storage
- Applicant and administrator email notifications
- Privacy notice
- Founder identity and trust content
- Fictional sample opportunity brief
- Production deployment at `https://founding-pilot.vercel.app/`

The technical application flow has been tested:

```text
Application submitted
→ Validation passes
→ Submission stored
→ Thank-you page displayed
→ Applicant confirmation sent
→ Administrator notification sent
```

## What is not yet validated

Commercial demand has not been validated.

Lancara still needs evidence that customers:

- Consider the identified opportunities relevant
- Use the briefs in real sales activity
- Provide recurring feedback
- Save meaningful research time
- Pay for continued delivery
- Can be served with sustainable delivery economics

## Current market question

The original recruitment-agency sourcing test was unreliable.

Five companies were researched, but most did not properly match the intended specialist-agency ICP. Only one company was reasonably aligned, and its score still contained an unresolved discrepancy.

This does not prove that recruitment is unsuitable. It proves that the original category selection and sourcing process were weak.

Lancara is therefore comparing two potential initial verticals:

1. Specialist recruitment agencies
2. Software and IT service firms

Recruitment remains under consideration, but it is no longer the automatic default.

## Current operating model

Lancara currently follows these principles:

- Manual delivery before automation
- Human-reviewed qualification
- Evidence separated from interpretation
- Customer-specific playbooks
- Relevance over lead volume
- No automated outreach
- No LinkedIn scraping
- No candidate personal data
- No opaque autonomous scoring
- No premature CRM or dashboard build

## Current technical direction

The core architecture should remain vertical-neutral:

```text
Customer ICP
→ Account universe
→ Evidence
→ Signals
→ Opportunity pattern
→ Qualification
→ Stakeholders
→ Recommended action
→ Feedback
```

Industry-specific rules should live inside configurable playbooks.

n8n and Codex may be connected during the current phase for sandbox development. The first real workflow should be built only after initial customer interviews clarify the research requirements.

Stage 0 now has a vertical-neutral playbook template, account-universe ledger, evidence ledger, opportunity ledger, operating specification, and fictional walkthrough. These artifacts are ready for founder-led use but have not been validated with a customer.

Stage 1 now has a runnable development-only TypeScript pipeline. It accepts a supervised manual research packet, validates account and playbook boundaries, enforces approved source types, deduplicates evidence using the source URL or identifier as supplied, handles safe retries and failures, tracks estimated cost from successful adapter responses, returns audit events, and requires human review. Exclusion keys remain founder- or adapter-supervised rather than engine-enforced. Idempotency is process-local memory, does not provide persistent or concurrent execution protection, and resets between processes. No live source adapter, n8n workflow, Supabase opportunity storage, recurring monitoring, customer workspace, activation integration, or automated decision exists. Gate A discovery and real calibration evidence are still required before approving those components.

Stage 2 now has a development-only internal opportunity review workspace at `/admin/opportunities` and `/admin/opportunities/[id]`. It renders structured account, category, evidence, signal, hypothesis, uncertainty, stakeholder-role, workflow-version, cost, qualification, review, and audit records. Human-review rules are version-controlled, keep commercial potential separate from evidence confidence, and prevent low-confidence `contact_now` decisions. The additive schema, server-only repository, atomic review/audit flow, optimistic conflicts, authentication, anonymous RLS denial, and desktop/mobile browser flow were verified against the dedicated non-production Supabase project `lancara-stage2-development` using only synthetic Harborline data. When persistence is absent or explicitly disabled for testing, the workspace shows an unmistakable read-only Harborline fixture and disables review writes. No production migration, real data, source collection, customer access, contact database, activation, outreach, n8n workflow, CRM integration, recurring monitoring, application deployment, push, or pull request was added.

## Current phase name

**Phase 1.5 — Founder Operating System**

The purpose of this phase is to establish a repeatable manual process for:

- Customer discovery
- Customer qualification
- Playbook onboarding
- Account research
- Evidence verification
- Opportunity-brief production
- Customer feedback
- Delivery-economics tracking

Major customer-facing software development should wait until real briefs have been reviewed and a customer has demonstrated willingness to pay.

## Homepage product-evidence walkthrough — local implementation

Implemented and locally verified on 7 August 2026 on branch `website-vertical-neutral-upgrade`:

- A three-stage homepage walkthrough now shows how dated public evidence becomes interpretation and a human-reviewed next step.
- The walkthrough reuses the fictional NusantaraPay/AwanData sample and keeps commercial potential separate from evidence confidence.
- Fictional-data, current-deliverable, and non-autonomous-dashboard disclosures are visible beside the walkthrough.
- Keyboard-operable stage controls, reduced-motion behavior, focused browser coverage, and responsive layouts at 390px, 768px, and 1440px were verified locally.

This is a visual explanation of the current manual deliverable. It does not add live monitoring, a customer dashboard, automation, deployment, or evidence of customer demand.

## Public offer-clarity update — local implementation

Implemented and locally verified on 8 August 2026:

- The homepage now frames Lancara's output as a defensible, human-reviewed account decision: contact, research further, monitor, postpone, or exclude.
- The public brief description now covers ten inspectable elements: account, fit, evidence, interpretation, timing, confidence, uncertainty, stakeholders, action, and preparation.
- The free calibration now distinguishes customer inputs collected after selection, Lancara's delivery, and the decisions the customer can make before any paid commitment.
- The four-week founding pilot retains its existing Rp4 million price, weekly research and brief volumes, feedback cadence, and two-customer capacity limit while stating its repeated-use test and exclusions.
- Current fit, exclusions, staged intake, human review, signals-not-proof language, and site metadata now align with the revised offer.
- The application schema, storage, routes, fictional walkthrough, and commercial terms were not changed.

This update improves the offer hypothesis presented during Gate A. It does not establish demand, recurring usefulness, payment validation, repeatability, savings, buying intent, or guaranteed outcomes. No deployment was performed.

## Stage 2 opportunity review workspace — local implementation

Implemented locally on 21 August and persistence-verified on 24 August 2026 on branch `codex/lancara-stage-2-review-workspace`:

- Authenticated queue and complete opportunity-detail routes use the existing internal admin session.
- A server-only repository boundary supports list, fetch, review write, review history, and audit history operations.
- Migration `004_opportunity_review_workspace_v0.sql` defines the minimum customer, playbook, account, workflow-cost, evidence, signal, opportunity, review, and audit records with UUID keys, foreign keys, indexes, RLS, no public policies, and atomic review/audit versioning. Additive migration `005_opportunity_review_conflict_sqlstate.sql` makes observed stale-version conflicts return deterministically through PostgREST instead of being retried as serialization failures.
- Review rules require a reviewer, rationale, separate assessments, recommended action, verify-next step, conditional rejection/postponement reasons, and optimistic record version.
- Supabase-free fixture mode is explicitly fictional and read-only; it cannot be mistaken for persistence.
- Against the dedicated project, catalog verification observed 11 tables, 25 indexes, 17 foreign keys, asserted constraints and trigger/function properties, RLS on all 11 tables, and zero policies. The complete database-enabled Vitest suite passed 52 tests across nine files. Database browser verification passed four scenarios, fixture opportunity verification passed four, and the remaining public/application browser verification passed 11; mode-inapplicable cases were explicitly skipped. Targeted ESLint, TypeScript, the production build, migration checks, credential/prohibited-capability scans, and desktop/390px responsive checks passed.

Migrations `001`–`005` were applied only to `lancara-stage2-development` (`icchhxbuxuqzyxuwexyu`), and the linked dry run ended up to date. The fixed synthetic `harborline.example` record finished at version 3 with two immutable reviews and three audit events. No production data was used. Technical verification does not reach Gate B; real customers still need to review real opportunity briefs.

## Controlled evidence intake and import V0 — development verification

Implemented and persistence-verified on 27 August 2026 on branch `codex/lancara-controlled-evidence-import-v0`:

- The Stage 1 result contract now carries explicit customer, playbook, approved-source, and source-record identity for import version `0.2.0` / workflow `research-v0.2.0`.
- A server-only PostgreSQL RPC imports the complete validated customer, playbook, account, workflow cost, verified evidence, draft signal, opportunity, link, and audit graph atomically.
- Durable workflow-run and packet-hash identity prevents duplicate opportunities, costs, and completion audit records on exact or concurrent replay.
- Changed packets and existing account/playbook opportunities create a pending conflict instead of overwriting an existing opportunity or human review.
- New imports remain unassessed, unreviewed, human-review-required, and incapable of automatic approval or `contact_now`.
- The controlled intake foundation stores approved-source controls, collection runs, document metadata, evidence candidates, duplicate relationships, safe failures, research time, variable cost, immutable candidate reviews, and audit events.
- Only supervised-manual and deterministic-fixture adapters exist. No live source adapter is connected.
- Migrations `006` and `007` were dry-run and applied only to `lancara-stage2-development` (`icchhxbuxuqzyxuwexyu`). Database-backed import and intake suites each passed six fictional scenarios, including rollback, replay, concurrency, review preservation, source/candidate controls, failure-cost retention, and anonymous denial.

No production project, deployment, customer access, real customer data, live scraping, recurring monitoring, contact data, activation, or outreach system was used. Stage 2 persistence remains development-only. Gate A and Gate B remain unmet; technical completion does not replace qualified discovery or customer review of three real briefs.

Security review on 28 August 2026 found that the original service-role collection RPC trusted TypeScript to prevent terminal candidate insertion, and the import RPC trusted TypeScript for material review-readiness rules. A focused local migration now wraps both transactional functions with PostgreSQL validation, removes service-role execution from the unchecked implementations, and gives every affected `SECURITY DEFINER` function an empty fixed `search_path`. The TypeScript collection contract also rejects `approved` or `rejected` candidates before persistence. This correction has not been applied to any database; a development-only dry run lists migration `008` as pending.

PR #10 remains an open draft with successful Vercel checks and a deployment-protected Preview. Safe unauthenticated checks reached Vercel SSO and returned `401` for the review mutation API without exposing fictional records or credential markers. Preview environment metadata and its Supabase target could not be verified, so persistent Preview access remains possible but unverified. The controlled-intake branch has therefore not been pushed and no stacked pull request has been opened. No production environment, database, or customer data was changed.
