# Lancara Experiments

Last updated: 27 August 2026

This document records tests, assumptions, evidence, outcomes, and next decisions.

## Experiment 1 — Original recruitment ICP sourcing

**Status:** Completed, inconclusive

**Assumption:** Indonesia contains enough technology-focused recruitment agencies that match Lancara’s original ICP.

**Method:** Five companies were researched and scored: HuntHire, Sunrecruit, EKRUT, Glints, and Talent Hunts.

**Outcome:**

- Several companies were not true specialist boutique agencies.
- Some category and specialization claims were overstated.
- Only Talent Hunts was reasonably close to the intended profile.
- Talent Hunts had an unresolved score discrepancy: the recorded dimensions summed to 73 while the asserted total was 81.

**Learning:** The sample-selection process was unreliable. The test does not support a full industry pivot.

**Next action:** Add category verification before scoring and test a broader specialist-agency ICP.

---

## Experiment 2 — Recruitment positioning and public offer

**Status:** Public implementation complete; commercial result pending

**Assumption:** Recruitment agencies will understand and value evidence-backed hiring-demand opportunity briefs.

**Implementation:**

- Lancara for Recruitment positioning
- Hiring Demand Playbook
- Free Opportunity Calibration
- Four-Week Founding Pilot
- Fictional sample opportunity
- Public application workflow

**Technical result:** Application storage, thank-you redirect, and notification emails were tested successfully.

**Commercial result:** Not yet known.

**Success evidence still required:**

- Agencies apply or accept direct invitations
- Agencies review real briefs
- Approved accounts are contacted
- Customers pay for continued delivery

---

## Experiment 3 — Free Opportunity Calibration

**Status:** Planned

**Assumption:** Three customer-specific opportunity briefs are sufficient to demonstrate relevance and justify a paid pilot discussion.

**Current design:**

- One 30-minute configuration session
- Three researched opportunity briefs
- One 20-minute review session
- Delivery within five business days after complete onboarding
- No payment

**Primary metrics:**

- Brief approval rate
- Would-contact rate
- Actual-contact rate
- Research time saved
- Customer objections
- Production time and cost

**Decision rule:** Proceed to a paid-pilot offer only when the customer confirms that the briefs are relevant enough to use.

---

## Experiment 4 — Rp4 million paid pilot

**Status:** Planned

**Assumption:** A customer that values the free calibration will pay Rp4 million for four weeks of recurring delivery.

**Current design:**

- One customer-specific playbook
- 10–15 accounts researched weekly
- 5–8 full briefs weekly
- Weekly calibration
- Activity and relevance reporting
- Full payment requested upfront

**Demand success condition:** At least one customer pays.

**Delivery success condition:** Founder time and variable costs indicate that delivery can become economically sustainable.

---

## Experiment 5 — Revised specialist recruitment ICP

**Status:** Planned

**Assumption:** The viable recruitment market is broader than pure technology recruitment and includes specialist agencies serving engineering, manufacturing, finance, healthcare, and executive search.

**Proposed sample:** Technology and digital; engineering and manufacturing; financial services; healthcare and life sciences.

**Category gate:** A company must be employer-facing, commercially active, specialized enough for signal interpretation, reachable by founder or business-development leadership, and open to proactive client acquisition.

**Next action:** Research ten valid specialist agencies before detailed scoring.

---

## Experiment 6 — Software and IT services comparison

**Status:** Planned

**Assumption:** Software and IT service firms may show stronger client-acquisition pain, larger market depth, and better opportunity economics than recruitment agencies.

**Target company profile:**

- B2B service revenue
- Approximately 10–100 employees
- Clear specialization
- Founder or business-development leader reachable
- Mid-market or enterprise client potential
- Regular need for new customer accounts

**Potential service categories:** Custom software, data and AI, cloud, cybersecurity, systems integration, and managed IT services.

**Next action:** Research ten qualified firms and conduct comparable interviews.

---

## Experiment 7 — Parallel vertical discovery

**Status:** Planned

**Assumption:** Behavioural comparison across two verticals will produce a better market decision than additional recruitment-only desk research.

**Target:**

- Four specialist recruitment conversations
- Four software or IT service conversations

**Comparison dimensions:**

- Pain severity
- Pain frequency
- Current workaround
- Observable signals
- Account actionability
- Deal economics
- Decision-maker access
- Delivery feasibility
- Market depth
- Willingness to invest time or money

**Decision:** Select the primary vertical only after comparable discovery and output tests.

---

## Experiment 8 — n8n-assisted research workflow

**Status:** Development-only supervised engine implemented; live evidence and customer tests not started

**Assumption:** Repetitive evidence collection and brief preparation can be accelerated without removing human qualification.

**Timing:**

- Use the supervised development runner only for fictional or founder-verified inputs before Gate A
- Review provisional contracts after Gate A discovery and the first real calibration briefs
- Approve any live source adapter or n8n orchestration separately
- Productionize recurring operation only after payment and a production-readiness review

**Intended future V0 scope:** Account intake, company normalization, approved-source collection, evidence extraction, deduplication, draft signal classification, research queue creation, brief drafting, and a human-review checkpoint.

**Prepared foundation, 18 August 2026:** A vertical-neutral Stage 0 operating specification, Stage 0-1 execution plan, strict provisional input/output contracts, fictional happy-path and failure-path fixtures, contract tests, and a Workflow V0 runbook were added to the repository. The package prevents automated activation and reserves final verification, qualification, stakeholder priority, recommended action, and customer-facing approval for humans.

**Development execution, 18 August 2026:** A local TypeScript pipeline, manual packet adapter, process-local in-memory idempotency store, retry and safe-failure handling, evidence deduplication, estimated cost metrics, audit events, and CLI runner were implemented. One fictional account completed successfully and stopped at the required human-review checkpoint. Source enforcement is limited to approved source types; source locators are used as supplied for deduplication; exclusion keys remain supervised; and failed adapter attempts do not provide complete cost accounting. This execution validates the technical boundary only. It provides no evidence about source coverage, research accuracy, customer usefulness, willingness to pay, or production reliability.

**Evidence still required before live adapters or workflow activation:** Complete Gate A discovery in one vertical, run the first manual calibration, revise the evidence and brief requirements from observed customer behaviour, and approve a focused source-adapter or n8n implementation.

**Explicit exclusion:** Autonomous opportunity approval.

---

## Experiment 9 — Internal Opportunity Review Workspace V0

**Status:** Development-only implementation and non-production persistence verification complete; customer validation pending

**Assumption:** A structured internal opportunity record and human-review history can make supervised Stage 1 output easier to inspect without turning Lancara into a contact database, automated qualification engine, or customer dashboard.

**Implementation, 21 August 2026:** Added authenticated opportunity queue and detail routes, version-controlled review rules, a server-only repository, additive Supabase migration, optimistic record versions, atomic review/audit design, workflow-cost display, and a read-only fictional Harborline fallback.

**Technical evidence, 24 August 2026:** Migrations `001`–`005` and a fixed fictional Harborline seed were applied only to dedicated project `lancara-stage2-development`. Catalog, transaction, repository, API, authentication, anonymous RLS, atomicity, rollback, optimistic-conflict, desktop, and 390px browser checks passed. The database-enabled Vitest run passed 52 tests across nine files; database browser mode passed four scenarios, fixture opportunity mode passed four, and the remaining public/application browser run passed 11. Targeted ESLint, TypeScript, the production build, migration checks, and credential/capability scans passed.

**Not tested or validated:** No production migration or deployment was performed; no real Stage 1 output was imported; no customer reviewed a brief; shared-password access was not promoted to a production authorization model; and no demand, usefulness, payment, repeatability, or delivery-economics claim is supported.

**Next decision:** Keep the dedicated project isolated for regression verification, and revise the provisional record fields after real calibration briefs and customer feedback rather than treating technical persistence success as customer validation.

**Explicit exclusions:** Live collection, customer access, contact data, activation, outreach, CRM/Instantly integration, n8n production workflows, and recurring-monitoring claims.

---

## Experiment 10 — Controlled Evidence Intake and Import V0

**Status:** Development-only implementation and non-production persistence verification complete; validation slice not started

**Assumption:** Founder-verified evidence can move through a strict Stage 1 validation and transactional Stage 2 import without creating duplicate records, weakening human review, or requiring a live collection provider.

**Implementation, 27 August 2026:** Versioned the Stage 1 import identity, added one atomic import RPC, durable packet-hash idempotency, canonical account/evidence handling, import completion audit, human-resolution conflicts, approved-source registry, supervised collection and failure/cost records, minimal raw-document metadata, evidence-candidate states, duplicate links, immutable candidate reviews, and an approved-candidate-to-Stage-1 transformation. Only supervised-manual and deterministic-fixture adapters exist.

**Technical evidence:** Migrations `006` and `007` were dry-run and applied only to `lancara-stage2-development`. Six database-backed import scenarios passed, covering complete graph/cost/audit persistence, exact replay, changed packets, byte-for-byte human-review preservation, concurrent duplicate import, late-failure rollback, and anonymous denial. Six database-backed intake scenarios passed, covering supervised collection, replay, cross-run duplicate relationship, atomic approval/history, stale-approval rejection, safe failed-run time/cost, and anonymous denial. Automated fixtures use only `.example` domains and fictional identities.

**What this does not establish:** No customer supplied inputs, no live source was called, no real evidence was collected, no real Stage 1 result was imported, no brief was reviewed by a customer, and no demand, usefulness, action, payment, repeatability, source coverage, or delivery-economics result is supported.

**Next test:** Use `docs/lancara-validation-slice-runbook-2026-08-27.md` with one qualified customer, one narrow playbook, 10–15 accounts, and three real founder-reviewed briefs. Record customer decisions, actual actions, time, and variable cost.

**Gate status:** Before Gate A; Gate B not reached.

**Security review, 28 August 2026:** A direct service-role collection call could create a terminal candidate without the immutable review trigger, and the import RPC did not independently reassert all review-readiness rules. A focused local migration and regression tests now move those checks into validated PostgreSQL wrappers and restrict the unchecked functions. The migration is not applied; corrected database and catalog tests remain pending separate development-database authorization.

**Preview hold:** PR #10's Vercel preview is deployment-protected, and unauthenticated checks exposed no internal record or credential marker. The available tooling could not verify Preview environment variables or its Supabase target. Because persistent access remains possible but unverified, the intake/import branch was not pushed and no stacked draft PR was opened.
