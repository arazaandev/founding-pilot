# Tracker instructions

Open CSV files in Excel or Google Sheets. Use ISO dates (`YYYY-MM-DD`) and Indonesian rupiah without currency symbols. Do not store unnecessary personal data, message bodies, private inbox content, passwords, or scraped contact data.

## Discovery outreach tracker

Use `discovery-outreach-tracker.csv` for prospective Lancara customers. Record the cohort, category evidence, assumed or confirmed pipeline trigger, public professional contact route, caveat, exact outcome, message version, and next action.

Use `trigger_status`: `assumed_public`, `confirmed_in_conversation`, `contradicted`, or `unknown`. A public clue may justify a discovery question; it does not prove that the company has a pipeline problem.

Use these status values: `identified`, `verified`, `contacted`, `replied`, `call_scheduled`, `discovery_complete`, `calibration_selected`, `nurture`, or `rejected`.

`agency-outreach-tracker.csv` is a legacy recruitment-only template retained for historical compatibility.

## Pursuit tracker

Use `pursuit-tracker.csv` for Free Pursuit Calibration and the 30-Day Pursuit Sprint. Keep one row per customer pursuit package.

- `customer` is the company receiving Lancara's work; `opportunity_account` is the company being considered for pursuit.
- `decision`: `approve`, `edit`, `reject`, or `postpone`.
- `recommendation`: `contact_now`, `verify_first`, `monitor`, or `do_not_pursue`.
- `evidence_confidence`: `high`, `medium`, or `low`; keep it separate from commercial potential.
- `access_path_status`: `verified_business_route`, `role_only`, `customer_relationship`, `introduction_possible`, `not_found`, or `restricted`.
- `launch_status`: `not_approved`, `approved_not_launched`, `launched`, `cancelled`, or `unknown`.
- `reply_outcome`: `no_reply`, `relevant_reply`, `not_relevant`, `referral`, `objection`, `unsubscribe_or_stop`, `delivery_failure`, or `unknown`.
- Boolean fields use `yes`, `no`, or remain blank when not yet known.
- Do not count a qualified commercial conversation unless the definition in `context/offer.md` is met.
- Use `batch_id` to link pursuits produced from the same screening batch. Record `accounts_screened` once for that batch instead of repeating the total on every row.
- `total_production_minutes` includes research, human review, message preparation, response support, and revision.

Update outcome fields only after observed customer activity. Do not infer a launch, reply, qualified commercial conversation, or pipeline stage from approval, message opens, or positive feedback.

## Legacy opportunity feedback record

`opportunity-feedback-record.csv` is retained for historical brief-based validation. Use `pursuit-tracker.csv` for all new work under the 9 August 2026 refocused offer.
