# Lancara Controlled Evidence Intake V0

Status: Development-only foundation; no live source adapter
Current gate: Before Gate A; Gate B not reached

## Boundary

```text
approved source registry
→ supervised manual or deterministic fixture adapter
→ collection run and raw-document metadata
→ factual evidence candidate
→ pending human verification
→ approved | rejected | needs research
→ supervised Stage 1 packet
→ transactional Stage 2 import
```

Only `supervised_manual` and `deterministic_fixture` collection methods are implemented. No Firecrawl, LinkedIn, Google, news, login/session, recurring-monitoring, enrichment, contact, outreach, CRM, or activation adapter exists.

## Code and schema

- Runtime contracts: `lib/evidence-intake/contracts.ts`
- Provider-neutral adapter and supervised implementation: `lib/evidence-intake/manual-adapter.ts`
- Source, domain, path, freshness, retention, duplicate, failure, time, and cost controls: `lib/evidence-intake/pipeline.ts`
- Server-only collection persistence: `lib/evidence-intake/persistence.ts`
- Approved-candidate Stage 1 transformation: `lib/evidence-intake/candidate-to-stage1.ts`
- Intake schema and transactions: `supabase/migrations/007_controlled_evidence_intake_v0.sql`
- Validation-slice operation: `docs/lancara-validation-slice-runbook-2026-08-27.md`

## Source approval

An enabled source must have an approved terms/access decision, reviewer, review time, source type, domain where applicable, permitted paths, freshness policy, rate-limit policy, and retention policy. `robots.txt` does not substitute for the terms/access decision.

## Raw-content policy

The schema stores a canonical locator, title, timestamps, content hash, extraction version, optional short excerpt, and optional explicitly allowed storage reference with a deletion date. It has no raw page-body field. Metadata-only is the default source policy.

## Human approval

Pending, stale, rejected, or duplicate candidates cannot enter Stage 1. Candidate-review history is immutable; approval locks and versions the candidate and writes an audit event atomically. Final opportunity confidence, commercial potential, stakeholder priority, action, and customer-facing approval remain separate Stage 2 human decisions.

## Live-source activation

A live adapter requires a separate source decision, observed discovery and brief requirements, terms/access approval, provider-specific tests, credentials separated by environment, and explicit founder authorization. This foundation does not authorize or imply live collection or continuous monitoring.
