# Tracker instructions

Open the CSV files in Excel or Google Sheets. Keep one row per agency in the outreach tracker and one row per opportunity review in the feedback record. Use ISO dates (`YYYY-MM-DD`) and Indonesian rupiah without currency symbols.

## Agency outreach tracker

Use these current-status values: `identified`, `contacted`, `replied`, `call_scheduled`, `discovery_complete`, `calibration_selected`, `nurture`, or `rejected`. A status describes what has happened; `next_action` and `next_action_date` describe what should happen next.

Do not add contacts without a specific reason the agency fits. Do not store unnecessary personal information.

## Opportunity feedback record

- `decision`: `approve`, `edit`, `reject`, or `postpone`.
- `rejection_reason`: `wrong_market`, `wrong_roles`, `insufficient_urgency`, `weak_evidence`, `existing_relationship`, `commercially_unattractive`, `agency_lacks_relevant_capability`, or `other`. Complete it for rejections; explain `other` in `additional_comment`.
- `recommendation`: `contact_now`, `verify_first`, `monitor`, or `do_not_pursue`.
- `evidence_confidence`: `high`, `medium`, or `low`. This is separate from commercial scoring. Low-confidence opportunities cannot be marked `contact_now` without further verification.
- Boolean outcome fields use `yes`, `no`, or remain blank when not yet known.
- `accounts_screened` is the number considered to produce this brief. Record it once for the relevant production batch rather than repeating the same batch total on every row.
- `total_production_minutes` includes research, human review, and revision time. Record variable data and tool costs even when they are zero.

Do not infer a reply or meeting from an approved brief. Update those fields only after observed activity.

## Stage 0 operating ledgers

Use these vertical-neutral artifacts for one calibration batch:

- `stage-0-playbook-template.md` configures one narrow, versioned customer playbook.
- `stage-0-account-universe.csv` records canonical accounts, category verification, exclusions, and lifecycle state.
- `stage-0-evidence-ledger.csv` records source-backed facts, provenance, verification, freshness, contradictions, time, and variable cost.
- `stage-0-opportunity-ledger.csv` records signal and hypothesis links, uncertainty, separate human assessments, stakeholders, recommended action, and customer decision.

Use stable account and evidence identifiers across the files. Separate multiple values inside one CSV cell with ` | ` and quote cells containing commas. Do not add personal contact data. The fictional walkthrough under `workflows/research-v0/examples/` shows how the records connect.

`opportunity-feedback-record.csv` still contains recruitment-era field names and rejection reasons. For a non-recruitment calibration, adapt a customer-specific working copy manually and retain the original template until real use establishes a durable vertical-neutral replacement.
