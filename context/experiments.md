# Lancara Experiments

Last updated: 9 August 2026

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

**Status:** Public implementation remains live; commercial test superseded by Experiment 9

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

**Status:** Superseded before execution by Experiment 9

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

**Historical note:** No customer behaviour was observed under this design. The free-stage concept is retained but the deliverable changes from opportunity briefs to pursuit packages.

---

## Experiment 4 — Rp4 million paid pilot

**Status:** Superseded before execution by Experiment 9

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

**Historical note:** No payment was requested under this design. The Rp4 million upfront test is retained inside the 30-Day Pursuit Sprint.

---

## Experiment 5 — Revised specialist recruitment ICP

**Status:** Deferred while Experiment 9 prioritizes Software and IT Services

**Assumption:** The viable recruitment market is broader than pure technology recruitment and includes specialist agencies serving engineering, manufacturing, finance, healthcare, and executive search.

**Proposed sample:** Technology and digital; engineering and manufacturing; financial services; healthcare and life sciences.

**Category gate:** A company must be employer-facing, commercially active, specialized enough for signal interpretation, reachable by founder or business-development leadership, and open to proactive client acquisition.

**Next action:** Research ten valid specialist agencies before detailed scoring.

---

## Experiment 6 — Software and IT services comparison

**Status:** Incorporated into Experiment 9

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

**Status:** Revised before execution by Experiment 9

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

**Decision:** Software and IT services receive operational priority under Experiment 9. Recruitment remains a separately measured comparison cohort. Do not claim vertical superiority from unequal samples.

---

## Experiment 8 — n8n-assisted research workflow

**Status:** Not started

**Assumption:** Repetitive evidence collection and brief preparation can be accelerated without removing human qualification.

**Timing:**

- Connect n8n MCP to Codex during Phase 1.5
- Build Workflow V0 after discovery calls
- Refine after real brief feedback
- Productionize after payment

**V0 scope:** Account intake, company normalization, approved-source collection, evidence extraction, deduplication, draft signal classification, research queue creation, brief drafting, and a human-review checkpoint.

**Explicit exclusion:** Autonomous opportunity approval.

---

## Experiment 9 - Pipeline pain and pursuit-offer refocus

**Status:** Planned

**Date adopted:** 9 August 2026

**Active gate:** Gate A - Messaging discovery

**Problem assumption:** Specialized B2B service firms experience greater urgency around dependence on referrals and inconsistent qualified commercial conversations than around account-research productivity alone.

**Offer assumption:** A customer-approved pursuit package and weekly outcome loop will create stronger use, payment, and continuation evidence than recurring opportunity briefs alone.

**Primary cohort:** Specialized Software and IT service firms with one narrow service motion, credible proof, available capacity, commercially viable deal economics, and a reachable founder or commercial owner.

**Comparison cohort:** Specialist recruitment firms measured separately. The cohort may identify transferable or vertical-specific differences but cannot establish superiority if the samples are not comparable.

**Free-stage design:**

- One 30-minute configuration session
- One specialized service and one narrow ICP
- Three human-reviewed pursuit packages
- Delivery within five business days after complete inputs
- One 20-minute review session
- Customer approval, edit, rejection, or postponement for each package
- At least one approved pursuit manually launched by the customer within the agreed observation window

**Paid-stage design:**

- Rp4 million paid upfront
- 30-day duration
- 30-50 accounts screened
- 12-20 evidence-backed pursuit packages selected for customer review
- Customer approval before every launch
- Weekly outcome and playbook review
- Customer-shared response classification and meeting preparation
- Delivery-time and variable-cost tracking

**Lancara-controlled commitments:** Evidence-linked research, human review, factual correction, agreed timing after complete inputs, transparent uncertainty, pursuit preparation, and outcome reporting.

**Explicit exclusions:** Lancara-controlled or automated sending, LinkedIn scraping, contact-data waterfalls, inbox access, guaranteed replies, meetings, qualified commercial conversations, pipeline, projects, placements, or revenue.

**Evidence supporting the assumption:**

- Qualified discovery participants reconstruct an active pipeline gap, current workaround, and economic consequence.
- Qualified customers share real ICP, exclusions, proof, capacity, and commercial requirements.
- Customers approve and manually launch prepared pursuits.
- Customers share observed outcomes and use the learning in the next pursuit.
- At least one qualified customer pays Rp4 million upfront after the free calibration.
- Continuation, second payment, renewal, or qualified referral occurs.

**Evidence contradicting the assumption:**

- Customers value research but repeatedly do not launch approved pursuits.
- The dominant bottleneck is offer quality, access, trust, relationship, delivery capacity, or closing rather than pursuit preparation.
- Legitimate stakeholder routes and evidence are too weak for responsible pursuit creation.
- Customers will not share the inputs or outcomes needed for the loop.
- Manual delivery cost makes the Rp4 million test economically implausible.
- Customers require guaranteed outcomes or indiscriminate volume.

**Primary metrics:**

- Qualified discovery conversations completed during Gate A
- Complete-input rate
- Pursuit approval, rejection, and postponement reasons
- Approval-to-launch rate and time
- Reasons approved pursuits are not launched
- Relevant replies and qualified commercial conversations
- Substantive next commercial steps
- Payment and continuation behaviour
- Production time and variable cost per approved and launched pursuit

**Tracker:** `docs/templates/pursuit-tracker.csv`

**Decision boundary:** Do not automate or publish outcome claims from this experiment until observed use, payment, and repeatability support them.
