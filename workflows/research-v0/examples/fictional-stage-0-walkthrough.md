# Fictional Stage 0 walkthrough

This walkthrough proves that the manual ledgers and Stage 1 contract join into one reviewable chain. It does not represent a customer, real source, buying intent, or validation result.

## Setup

- Fictional customer: Northstar Cloud Advisory
- Playbook: `northstar-cloud/cloud-modernization/v0.1`
- Fictional account: Harborline Manufacturing
- Domain: `harborline.example`
- Target service: cloud modernization consulting

## Account universe record

Harborline enters as `candidate`. The founder verifies the company category from a fictional official-company source and changes it to `eligible`, then `research_queued`. No contact or personal data is collected.

## Evidence records

1. The fictional company page describes Harborline as an industrial manufacturer.
2. Three fictional cloud-platform vacancies were published during August 2026.

Both observations retain source, retrieval date, extraction version, content hash, freshness, and `needs_review` verification status. They are facts, not conclusions about an active purchase.

## Draft signal and opportunity pattern

The playbook nominates `cloud-team-hiring` from the vacancy evidence. The draft hypothesis says the hiring activity may indicate a cloud-capability change relevant to the customer’s service.

The draft also records:

- Unknown: whether an approved modernization project exists
- Disqualifier: the company may intend to deliver everything internally
- Alternative explanation: routine replacement hiring
- Verify next: determine whether the roles are new headcount and which initiative they support

## Human-review stop

Workflow V0 may prepare this draft, but it does not:

- Verify the sources
- Assign final evidence confidence
- Assess commercial potential
- Prioritize a stakeholder
- Select `contact_now`
- Approve customer delivery
- Activate outreach

The founder must make those decisions, then the customer must approve, edit, reject, or postpone the opportunity. Actual contact and outcomes are recorded only after they occur.

## Runnable execution

Run the supervised fictional packet with:

```powershell
pnpm workflow:v0
```

The command prints a validated result, execution metrics, audit events, and a required human-review checkpoint. An optional JSON packet path may be passed as the first argument after the command.
