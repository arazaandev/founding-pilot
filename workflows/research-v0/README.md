# Lancara Internal Research Workflow V0

Status: Development-only runnable; supervised manual packet only
Workflow version: `research-v0.2.0`
Contract version: `0.2.0`
Current gate: Before Gate A

## Purpose

Workflow V0 assists with repeated account-research preparation while stopping before commercial qualification or activation. The current implementation validates a supervised manual research packet, enforces account, playbook, and approved source-type boundaries, deduplicates evidence, retries safe transient failures, records execution metrics and audit events, and stops at human review. It does not allowlist specific providers, domains, or URLs and does not contain or authorize a live n8n workflow or external source adapter.

## Trigger

The current trigger is the local development command `pnpm workflow:v0`. It runs the fictional packet by default and accepts an optional JSON packet path. Scheduled, webhook, n8n, and production triggers are deferred.

## Input and output

- Input: `lib/research-workflow-v0/contracts.ts#researchWorkItemSchema`
- Output: `lib/research-workflow-v0/contracts.ts#researchWorkResultSchema`
- Fictional fixtures: `lib/research-workflow-v0/fixtures.ts`
- Machine-readable status: `workflows/research-v0/manifest.json`
- Pipeline engine: `lib/research-workflow-v0/pipeline.ts`
- Supervised adapter: `lib/research-workflow-v0/manual-adapter.ts`
- CLI runner: `scripts/run-research-workflow-v0.ts`

The primary work unit is one account. The contract permits up to 25 accounts for fixture and supervised batch testing, but an implementation should process each account through an independent idempotent execution boundary.

## Implemented development workflow

```text
Manual packet trigger
→ Validate work-item and supervised response contracts
→ Reject duplicate accounts and conflicting idempotency keys
→ Process each account through the adapter boundary
→ Enforce account, playbook, and approved source-type constraints
→ Deduplicate observations by source locator as supplied, date, and content hash
→ Preserve category, evidence, draft signal, hypothesis, and uncertainty links
→ Convert safe failures into explicit failed account results
→ Write execution metrics and audit events
→ Human-review checkpoint
```

Company normalization, exclusion decisions, live collection, evidence extraction, and playbook-driven nomination remain founder- or adapter-supervised responsibilities. The only available adapter accepts founder-supervised input. Real adapters require Gate A review and separate tests.

## Running the fictional execution

```powershell
pnpm workflow:v0
```

The local Codex runtime can run the installed binary directly when its pnpm wrapper cannot refresh offline:

```powershell
.\node_modules\.bin\tsx.cmd scripts\run-research-workflow-v0.ts
```

The output includes the validated result, execution metrics, audit events, replay status, and mandatory human-review checkpoint. It does not write to Supabase or send data externally.

## Human-approval point

Every successful output must set:

```json
{
  "status": "required",
  "automatedActivationAllowed": false
}
```

Humans retain authority for source verification, final category decision, evidence confidence, commercial qualification, stakeholder priority, recommended action, customer-facing approval, and activation.

## Credentials and environment separation

No credentials belong in this directory, fixtures, workflow exports, execution logs, or prompts.

Before any live adapter or orchestration implementation, document environment-specific references for:

- Development Supabase project
- Development n8n instance
- Each approved research provider
- LLM provider
- Notification destination, if one is later approved

Development and production credentials must be separate. Production credentials, triggers, and datasets are not authorized before Gate C and a production-readiness review.

## Idempotency and duplicate handling

- `runId` identifies the request; repeated delivery of the same completed request must not create a second result.
- The result repeats the explicit customer, playbook, approved-source, and per-account source-record identity needed by the Stage 2 import boundary.
- `accountId` and normalized `canonicalDomain` identify the account within a customer universe.
- Evidence deduplication uses the customer and account execution boundary, the source URL or identifier as supplied, the observed or published date, and `contentHash`.
- A future source-refresh implementation should create a new evidence version only when the content hash or relevant structured value changes.
- Duplicate account identifiers and canonical domains stop at the contract boundary. `exclusionKeys` are preserved for founder or adapter review; the engine does not automatically enforce them before Gate A.

The development engine records evidence deduplication in its returned audit events. The current idempotency store supports sequential replay within one process and resets between CLI runs. It does not provide persistent storage or protection against concurrent executions using the same run ID. Those behaviours require an approved storage and locking plan.

## Retry and error behaviour

- Schema, permission, unsupported source-type, and policy failures do not retry automatically.
- Implemented default development behaviour for retryable adapter errors is up to three attempts with increasing backoff.
- Provider-specific retry limits must be revised against its official contract before use.
- A supervised adapter may represent partial collection as `needs_research` with a safe error code; it must not upgrade partial evidence to a confident pattern.
- Exhausted failures produce an explicit failed account result and returned audit event with run, account, step, attempt, timestamp, and sanitized error code. No persistent error queue exists.
- Error records must not include credentials or unnecessary source content.

## Execution logging and cost tracking

The engine currently returns workflow and contract version, run, account, step, timestamps, duration, attempt count, deduplication decisions, estimated provider cost, estimated LLM cost, and final status. Cost and source-request metrics are added only for successful adapter responses; failed attempts do not provide complete cost accounting. Provider identifiers, token usage, and persistent audit storage await real adapter and storage decisions.

Customer-facing qualification decisions require a separate human audit record in a later approved persistence design.

## Versioning, export, and rollback

- Business rules, prompts, schemas, and fixtures are version-controlled in the repository.
- If n8n orchestration is later approved, important qualification logic must not live only inside visual nodes.
- The first future export path is `workflows/research-v0/exports/research-workflow-v0.1.0.json`.
- Never overwrite a used workflow export. Create a new version and update the manifest.
- A future rollback procedure must reactivate the last known workflow export together with its compatible contract, prompt, rule, and fixture versions.
- Database changes, if justified, require a separate execution and migration plan.

## Test fixtures and acceptance

The prepared fixtures cover:

- A fictional eligible account with source-backed observations and a draft hypothesis
- Conflicting category evidence that stops for human research
- Duplicate canonical domains rejected at the contract boundary

The automated suite covers contract validation, cross-account references, mandatory human review, sequential in-memory replay and conflict, transient retry, safe permanent failure, approved source-type enforcement, evidence deduplication, metrics, and malformed adapter output. Authentication, provider-specific rate limits, partial live-source success, persistent or concurrent idempotency, n8n execution, and workflow rollback remain deferred until those components exist.

## Gate A live-adapter checklist

Do not add a live source adapter or activate n8n until:

- At least three qualified discovery conversations are synthesized in one vertical.
- Trusted evidence and freshness requirements are documented.
- The human-review checklist and brief structure are revised from observed needs.
- The first playbook taxonomy is narrow and versioned.
- Contract changes are reviewed against the Stage 0 manual records.
- The founder approves a focused source-adapter or n8n implementation PR.

## Explicitly prohibited in V0

- Automated opportunity approval
- Automated evidence-confidence assignment
- Automated `contact_now` decisions
- Automated stakeholder priority
- Contact-data waterfalls
- LinkedIn scraping
- CRM or Instantly activation
- Message sending
- Customer-facing claims of continuous monitoring
