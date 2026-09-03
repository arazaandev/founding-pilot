-- Synthetic Stage 2 persistence fixture for the dedicated non-production project.
-- Every company/domain/identifier is fictional. This file is not a production seed.

begin;

delete from public.opportunity_audit_events
where opportunity_id = '50000000-0000-4000-8000-000000000001';
delete from public.opportunity_reviews
where opportunity_id = '50000000-0000-4000-8000-000000000001';
delete from public.opportunity_signal_evidence
where signal_id = '40000000-0000-4000-8000-000000000001';
delete from public.opportunity_signals
where opportunity_id = '50000000-0000-4000-8000-000000000001';
delete from public.opportunity_evidence_links
where opportunity_id = '50000000-0000-4000-8000-000000000001';
delete from public.opportunities
where id = '50000000-0000-4000-8000-000000000001';
delete from public.opportunity_evidence
where id in (
  '30000000-0000-4000-8000-000000000001',
  '30000000-0000-4000-8000-000000000002',
  '30000000-0000-4000-8000-000000000003'
);
delete from public.opportunity_workflow_runs
where id = '00000000-0000-4000-8000-000000000001';
delete from public.opportunity_accounts
where id = '20000000-0000-4000-8000-000000000001';
delete from public.opportunity_playbook_versions
where id = '60000000-0000-4000-8000-000000000001';
delete from public.opportunity_customers
where id = '10000000-0000-4000-8000-000000000001'
  and customer_key = 'northstar-cloud-stage2-verification'
  and is_fictional = true;

insert into public.opportunity_customers (
  id,
  customer_key,
  display_name,
  is_fictional
) values (
  '10000000-0000-4000-8000-000000000001',
  'northstar-cloud-stage2-verification',
  'Northstar Cloud (fictional)',
  true
);

insert into public.opportunity_playbook_versions (
  id,
  customer_id,
  version_key,
  name,
  workflow_version,
  contract_version
) values (
  '60000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'northstar-cloud/cloud-modernization/v0.1',
  'Cloud modernization playbook',
  'research-v0.1.0',
  '0.1.0'
);

insert into public.opportunity_accounts (
  id,
  source_account_id,
  customer_id,
  canonical_name,
  canonical_domain,
  country_code,
  proposed_category,
  category_verification_status,
  category_verification_rationale
) values (
  '20000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'Harborline Manufacturing',
  'harborline.example',
  'ID',
  'industrial manufacturer',
  'eligible',
  'The fictional official-company record identifies an industrial manufacturer; a contradictory archive observation remains visible for review.'
);

insert into public.opportunity_workflow_runs (
  id,
  customer_id,
  playbook_version_id,
  workflow_version,
  contract_version,
  run_status,
  started_at,
  completed_at,
  duration_ms,
  source_requests,
  retry_count,
  estimated_variable_cost_idr,
  estimated_llm_cost_idr
) values (
  '00000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  '60000000-0000-4000-8000-000000000001',
  'research-v0.1.0',
  '0.1.0',
  'completed',
  '2026-08-18T03:00:00Z',
  '2026-08-18T03:07:00Z',
  420000,
  3,
  0,
  0,
  750
);

insert into public.opportunity_evidence (
  id,
  account_id,
  observed_fact,
  source_url,
  source_type,
  published_at,
  observed_at,
  retrieved_at,
  excerpt,
  extraction_method,
  extraction_version,
  verification_status,
  freshness_status,
  limitations,
  contradictory_evidence_ids,
  content_hash
) values
  (
    '30000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    'The fictional company page describes Harborline as an industrial manufacturer.',
    'https://harborline.example/about',
    'official_company',
    null,
    '2026-08-18',
    '2026-08-18T03:05:00Z',
    'Fictional manufacturer serving regional industrial customers.',
    'ai_assisted',
    'extractor-v0.1',
    'needs_review',
    'unknown',
    '["The fictional page does not establish a live operating company."]'::jsonb,
    '{}'::uuid[],
    repeat('a', 64)
  ),
  (
    '30000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000001',
    'Three fictional cloud-platform vacancies were published during August 2026.',
    'https://jobs.harborline.example/cloud-platform',
    'job_listing',
    '2026-08-11',
    '2026-08-18',
    '2026-08-18T03:06:00Z',
    'Three fictional vacancies across platform engineering and cloud operations.',
    'ai_assisted',
    'extractor-v0.1',
    'needs_review',
    'current',
    '["The listings do not say whether the roles are new or replacements."]'::jsonb,
    array['30000000-0000-4000-8000-000000000003'::uuid],
    repeat('b', 64)
  ),
  (
    '30000000-0000-4000-8000-000000000003',
    '20000000-0000-4000-8000-000000000001',
    'A fictional careers archive shows a similar cloud-operations role closed earlier in 2026.',
    'https://jobs.harborline.example/archive/cloud-operations',
    'job_listing',
    '2026-04-08',
    '2026-08-18',
    '2026-08-18T03:06:30Z',
    'Archived fictional cloud-operations vacancy.',
    'manual',
    'manual-v0.1',
    'needs_review',
    'stale',
    '["The archive does not explain whether the earlier role was filled."]'::jsonb,
    array['30000000-0000-4000-8000-000000000002'::uuid],
    repeat('c', 64)
  );

insert into public.opportunities (
  id,
  account_id,
  playbook_version_id,
  workflow_run_id,
  relevant_service,
  hypothesis,
  unknowns,
  potential_disqualifiers,
  alternative_explanations,
  verify_next,
  stakeholder_roles,
  evidence_freshness_status,
  latest_observation_at
) values (
  '50000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001',
  '60000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000001',
  'Cloud modernization consulting',
  'The hiring activity may indicate a cloud-capability change that could be relevant to the customer''s modernization service.',
  '["Whether an approved modernization project exists"]'::jsonb,
  '["The company may intend to deliver all work internally"]'::jsonb,
  '["The vacancies may be routine replacement hiring"]'::jsonb,
  '["Confirm whether the roles are new headcount and which initiative they support"]'::jsonb,
  '[{"priority":1,"role":"Technology leader","reason":"Likely to understand the cloud roadmap and delivery constraints.","objective":"Verify whether a modernization initiative exists and how it will be delivered."},{"priority":2,"role":"Platform engineering leader","reason":"Likely to understand the vacancies and current internal capacity.","objective":"Distinguish new capability building from routine replacement hiring."}]'::jsonb,
  'current',
  '2026-08-18'
);

insert into public.opportunity_evidence_links (
  opportunity_id,
  evidence_id,
  relationship_type
) values
  ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'category'),
  ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', 'supporting'),
  ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003', 'conflicting');

insert into public.opportunity_signals (
  id,
  opportunity_id,
  playbook_version_id,
  definition_key,
  label,
  rationale
) values (
  '40000000-0000-4000-8000-000000000001',
  '50000000-0000-4000-8000-000000000001',
  '60000000-0000-4000-8000-000000000001',
  'cloud-team-hiring',
  'Increased cloud-team hiring activity',
  'Several related vacancies may indicate a change in internal cloud capability needs.'
);

insert into public.opportunity_signal_evidence (
  signal_id,
  evidence_id
) values (
  '40000000-0000-4000-8000-000000000001',
  '30000000-0000-4000-8000-000000000002'
);

insert into public.opportunity_audit_events (
  id,
  opportunity_id,
  review_id,
  event_type,
  actor,
  occurred_at,
  record_version,
  previous_value,
  new_value,
  decision_rationale
) values (
  '70000000-0000-4000-8000-000000000001',
  '50000000-0000-4000-8000-000000000001',
  null,
  'opportunity_imported',
  'fictional-stage-2-seed',
  '2026-08-18T03:07:00Z',
  1,
  null,
  '{"lifecycleStatus":"human_review","reviewStatus":"unreviewed","humanReviewRequired":true}'::jsonb,
  null
);

commit;

select jsonb_build_object(
  'customerKey', 'northstar-cloud-stage2-verification',
  'opportunityId', '50000000-0000-4000-8000-000000000001',
  'accountDomain', 'harborline.example',
  'recordVersion', record_version,
  'reviewCount', (
    select count(*) from public.opportunity_reviews
    where opportunity_id = '50000000-0000-4000-8000-000000000001'
  ),
  'auditCount', (
    select count(*) from public.opportunity_audit_events
    where opportunity_id = '50000000-0000-4000-8000-000000000001'
  )
) as seeded_fixture
from public.opportunities
where id = '50000000-0000-4000-8000-000000000001';
