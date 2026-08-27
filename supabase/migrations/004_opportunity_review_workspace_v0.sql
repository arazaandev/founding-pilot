-- Stage 2 Opportunity Review Workspace V0.
-- Additive, development-only schema. It stores no contacts, campaigns, messages,
-- CRM identifiers, raw source snapshots, or production seed data.
--
-- Rollback before material data exists:
-- 1. drop trigger opportunity_reviews_apply_v0 on public.opportunity_reviews;
-- 2. drop function public.apply_opportunity_review_v0();
-- 3. drop the tables below in reverse dependency order.

create table if not exists public.opportunity_customers (
  id uuid primary key default gen_random_uuid(),
  customer_key text not null,
  display_name text not null,
  is_fictional boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint opportunity_customers_key_nonempty check (length(trim(customer_key)) > 0),
  constraint opportunity_customers_name_nonempty check (length(trim(display_name)) > 0),
  constraint opportunity_customers_key_unique unique (customer_key)
);

create table if not exists public.opportunity_playbook_versions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null,
  version_key text not null,
  name text not null,
  workflow_version text not null,
  contract_version text not null,
  created_at timestamptz not null default now(),
  constraint opportunity_playbooks_customer_fk
    foreign key (customer_id) references public.opportunity_customers(id) on delete restrict,
  constraint opportunity_playbooks_version_nonempty check (length(trim(version_key)) > 0),
  constraint opportunity_playbooks_customer_version_unique unique (customer_id, version_key)
);

create table if not exists public.opportunity_accounts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null,
  canonical_name text not null,
  canonical_domain text not null,
  country_code text not null,
  proposed_category text not null,
  category_verification_status text not null,
  category_verification_rationale text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint opportunity_accounts_customer_fk
    foreign key (customer_id) references public.opportunity_customers(id) on delete restrict,
  constraint opportunity_accounts_country_code_check
    check (country_code ~ '^[A-Z]{2}$'),
  constraint opportunity_accounts_category_status_check
    check (category_verification_status in ('eligible', 'excluded', 'unresolved')),
  constraint opportunity_accounts_category_rationale_nonempty
    check (length(trim(category_verification_rationale)) > 0),
  constraint opportunity_accounts_customer_domain_unique unique (customer_id, canonical_domain)
);

create table if not exists public.opportunity_workflow_runs (
  id uuid primary key,
  customer_id uuid not null,
  playbook_version_id uuid not null,
  workflow_version text not null,
  contract_version text not null,
  run_status text not null,
  started_at timestamptz not null,
  completed_at timestamptz not null,
  duration_ms integer not null default 0,
  source_requests integer not null default 0,
  retry_count integer not null default 0,
  estimated_variable_cost_idr numeric(14, 2) not null default 0,
  estimated_llm_cost_idr numeric(14, 2) not null default 0,
  created_at timestamptz not null default now(),
  constraint opportunity_workflow_runs_customer_fk
    foreign key (customer_id) references public.opportunity_customers(id) on delete restrict,
  constraint opportunity_workflow_runs_playbook_fk
    foreign key (playbook_version_id) references public.opportunity_playbook_versions(id) on delete restrict,
  constraint opportunity_workflow_runs_status_check
    check (run_status in ('completed', 'partial', 'failed')),
  constraint opportunity_workflow_runs_time_check check (completed_at >= started_at),
  constraint opportunity_workflow_runs_metrics_check check (
    duration_ms >= 0 and
    source_requests >= 0 and
    retry_count >= 0 and
    estimated_variable_cost_idr >= 0 and
    estimated_llm_cost_idr >= 0
  )
);

create table if not exists public.opportunity_evidence (
  id uuid primary key,
  account_id uuid not null,
  observed_fact text not null,
  source_url text,
  source_identifier text,
  source_type text not null,
  published_at date,
  observed_at date not null,
  retrieved_at timestamptz not null,
  excerpt text,
  extraction_method text not null,
  extraction_version text not null,
  verification_status text not null,
  freshness_status text not null,
  limitations jsonb not null default '[]'::jsonb,
  contradictory_evidence_ids uuid[] not null default '{}'::uuid[],
  content_hash text not null,
  reviewer_id text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint opportunity_evidence_account_fk
    foreign key (account_id) references public.opportunity_accounts(id) on delete cascade,
  constraint opportunity_evidence_source_required
    check (source_url is not null or source_identifier is not null),
  constraint opportunity_evidence_source_type_check check (source_type in (
    'official_company',
    'official_registry',
    'public_tender',
    'credible_news',
    'job_listing',
    'customer_provided',
    'approved_provider'
  )),
  constraint opportunity_evidence_extraction_method_check
    check (extraction_method in ('manual', 'ai_assisted', 'structured_provider')),
  constraint opportunity_evidence_verification_status_check
    check (verification_status in ('unverified', 'verified', 'rejected', 'needs_review')),
  constraint opportunity_evidence_freshness_status_check
    check (freshness_status in ('current', 'stale', 'unknown')),
  constraint opportunity_evidence_limitations_array
    check (jsonb_typeof(limitations) = 'array'),
  constraint opportunity_evidence_content_hash_check
    check (content_hash ~ '^[a-f0-9]{64}$'),
  constraint opportunity_evidence_verified_reviewer_check check (
    verification_status <> 'verified' or
    (reviewer_id is not null and reviewed_at is not null)
  )
);

create table if not exists public.opportunities (
  id uuid primary key,
  account_id uuid not null,
  playbook_version_id uuid not null,
  workflow_run_id uuid not null,
  relevant_service text not null,
  hypothesis text not null,
  unknowns jsonb not null default '[]'::jsonb,
  potential_disqualifiers jsonb not null default '[]'::jsonb,
  alternative_explanations jsonb not null default '[]'::jsonb,
  verify_next jsonb not null default '[]'::jsonb,
  stakeholder_roles jsonb not null default '[]'::jsonb,
  lifecycle_status text not null default 'human_review',
  review_status text not null default 'unreviewed',
  commercial_potential text not null default 'unassessed',
  evidence_confidence text not null default 'unassessed',
  recommended_action text not null default 'unassessed',
  evidence_freshness_status text not null default 'unknown',
  latest_observation_at date,
  last_reviewed_at timestamptz,
  human_review_required boolean not null default true,
  record_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint opportunities_account_fk
    foreign key (account_id) references public.opportunity_accounts(id) on delete cascade,
  constraint opportunities_playbook_fk
    foreign key (playbook_version_id) references public.opportunity_playbook_versions(id) on delete restrict,
  constraint opportunities_workflow_run_fk
    foreign key (workflow_run_id) references public.opportunity_workflow_runs(id) on delete restrict,
  constraint opportunities_account_playbook_run_unique
    unique (account_id, playbook_version_id, workflow_run_id),
  constraint opportunities_json_arrays_check check (
    jsonb_typeof(unknowns) = 'array' and
    jsonb_typeof(potential_disqualifiers) = 'array' and
    jsonb_typeof(alternative_explanations) = 'array' and
    jsonb_typeof(verify_next) = 'array' and
    jsonb_typeof(stakeholder_roles) = 'array'
  ),
  constraint opportunities_uncertainty_required check (
    jsonb_array_length(unknowns) > 0 and
    jsonb_array_length(alternative_explanations) > 0 and
    jsonb_array_length(verify_next) > 0
  ),
  constraint opportunities_lifecycle_status_check check (
    lifecycle_status in ('human_review', 'reviewed', 'needs_research', 'rejected', 'postponed')
  ),
  constraint opportunities_review_status_check check (
    review_status in ('unreviewed', 'approved', 'edited', 'rejected', 'postponed')
  ),
  constraint opportunities_commercial_potential_check
    check (commercial_potential in ('unassessed', 'low', 'medium', 'high')),
  constraint opportunities_evidence_confidence_check
    check (evidence_confidence in ('unassessed', 'low', 'medium', 'high')),
  constraint opportunities_recommended_action_check check (recommended_action in (
    'unassessed', 'contact_now', 'verify_first', 'monitor', 'postpone', 'do_not_pursue'
  )),
  constraint opportunities_low_confidence_contact_check
    check (not (evidence_confidence = 'low' and recommended_action = 'contact_now')),
  constraint opportunities_freshness_check
    check (evidence_freshness_status in ('current', 'stale', 'unknown')),
  constraint opportunities_record_version_check check (record_version > 0)
);

create table if not exists public.opportunity_evidence_links (
  opportunity_id uuid not null,
  evidence_id uuid not null,
  relationship_type text not null,
  created_at timestamptz not null default now(),
  primary key (opportunity_id, evidence_id, relationship_type),
  constraint opportunity_evidence_links_opportunity_fk
    foreign key (opportunity_id) references public.opportunities(id) on delete cascade,
  constraint opportunity_evidence_links_evidence_fk
    foreign key (evidence_id) references public.opportunity_evidence(id) on delete cascade,
  constraint opportunity_evidence_links_type_check
    check (relationship_type in ('category', 'supporting', 'conflicting'))
);

create table if not exists public.opportunity_signals (
  id uuid primary key,
  opportunity_id uuid not null,
  playbook_version_id uuid not null,
  definition_key text not null,
  label text not null,
  rationale text not null,
  nomination_status text not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint opportunity_signals_opportunity_fk
    foreign key (opportunity_id) references public.opportunities(id) on delete cascade,
  constraint opportunity_signals_playbook_fk
    foreign key (playbook_version_id) references public.opportunity_playbook_versions(id) on delete restrict,
  constraint opportunity_signals_status_check check (nomination_status = 'draft'),
  constraint opportunity_signals_definition_unique unique (opportunity_id, definition_key)
);

create table if not exists public.opportunity_signal_evidence (
  signal_id uuid not null,
  evidence_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (signal_id, evidence_id),
  constraint opportunity_signal_evidence_signal_fk
    foreign key (signal_id) references public.opportunity_signals(id) on delete cascade,
  constraint opportunity_signal_evidence_evidence_fk
    foreign key (evidence_id) references public.opportunity_evidence(id) on delete cascade
);

create table if not exists public.opportunity_reviews (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null,
  reviewer text not null,
  reviewed_at timestamptz not null default now(),
  decision text not null,
  decision_rationale text not null,
  commercial_potential text not null,
  evidence_confidence text not null,
  recommended_action text not null,
  verify_next jsonb not null,
  resolution_reason text,
  next_review_at date,
  expected_record_version integer not null,
  previous_record_version integer not null,
  resulting_record_version integer not null,
  previous_value jsonb not null,
  new_value jsonb not null,
  created_at timestamptz not null default now(),
  constraint opportunity_reviews_opportunity_fk
    foreign key (opportunity_id) references public.opportunities(id) on delete cascade,
  constraint opportunity_reviews_reviewer_nonempty check (length(trim(reviewer)) > 0),
  constraint opportunity_reviews_rationale_nonempty check (length(trim(decision_rationale)) >= 10),
  constraint opportunity_reviews_decision_check
    check (decision in ('approve', 'edit', 'reject', 'postpone')),
  constraint opportunity_reviews_commercial_potential_check
    check (commercial_potential in ('low', 'medium', 'high')),
  constraint opportunity_reviews_evidence_confidence_check
    check (evidence_confidence in ('low', 'medium', 'high')),
  constraint opportunity_reviews_recommended_action_check check (recommended_action in (
    'contact_now', 'verify_first', 'monitor', 'postpone', 'do_not_pursue'
  )),
  constraint opportunity_reviews_low_confidence_contact_check
    check (not (evidence_confidence = 'low' and recommended_action = 'contact_now')),
  constraint opportunity_reviews_verify_next_array check (
    jsonb_typeof(verify_next) = 'array' and jsonb_array_length(verify_next) > 0
  ),
  constraint opportunity_reviews_rejection_reason_check check (
    decision <> 'reject' or length(trim(coalesce(resolution_reason, ''))) > 0
  ),
  constraint opportunity_reviews_postponement_condition_check check (
    decision <> 'postpone' or
    length(trim(coalesce(resolution_reason, ''))) > 0 or
    next_review_at is not null
  ),
  constraint opportunity_reviews_version_check check (
    expected_record_version > 0 and
    previous_record_version = expected_record_version and
    resulting_record_version = previous_record_version + 1
  ),
  constraint opportunity_reviews_version_unique unique (opportunity_id, resulting_record_version)
);

create table if not exists public.opportunity_audit_events (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null,
  review_id uuid,
  record_type text not null default 'opportunity',
  event_type text not null,
  actor text not null,
  occurred_at timestamptz not null default now(),
  record_version integer not null,
  previous_value jsonb,
  new_value jsonb not null,
  decision_rationale text,
  created_at timestamptz not null default now(),
  constraint opportunity_audit_opportunity_fk
    foreign key (opportunity_id) references public.opportunities(id) on delete cascade,
  constraint opportunity_audit_review_fk
    foreign key (review_id) references public.opportunity_reviews(id) on delete cascade
    deferrable initially deferred,
  constraint opportunity_audit_record_type_check check (record_type = 'opportunity'),
  constraint opportunity_audit_event_type_check
    check (event_type in ('opportunity_imported', 'human_review_saved')),
  constraint opportunity_audit_actor_nonempty check (length(trim(actor)) > 0),
  constraint opportunity_audit_version_check check (record_version > 0)
);

create index if not exists opportunity_accounts_customer_idx
  on public.opportunity_accounts(customer_id);
create index if not exists opportunity_workflow_runs_playbook_idx
  on public.opportunity_workflow_runs(playbook_version_id, started_at desc);
create index if not exists opportunity_evidence_account_observed_idx
  on public.opportunity_evidence(account_id, observed_at desc);
create unique index if not exists opportunity_evidence_dedup_idx
  on public.opportunity_evidence(
    account_id,
    coalesce(source_url, 'identifier:' || source_identifier),
    observed_at,
    content_hash
  );
create index if not exists opportunities_queue_idx
  on public.opportunities(review_status, human_review_required, latest_observation_at desc);
create index if not exists opportunities_assessment_idx
  on public.opportunities(commercial_potential, evidence_confidence, recommended_action);
create index if not exists opportunity_reviews_history_idx
  on public.opportunity_reviews(opportunity_id, reviewed_at desc);
create index if not exists opportunity_audit_history_idx
  on public.opportunity_audit_events(opportunity_id, occurred_at desc);

create or replace function public.apply_opportunity_review_v0()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  current_opportunity public.opportunities%rowtype;
  next_lifecycle_status text;
  next_review_status text;
begin
  select *
    into current_opportunity
    from public.opportunities
    where id = new.opportunity_id
    for update;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'OPPORTUNITY_NOT_FOUND';
  end if;

  if current_opportunity.record_version <> new.expected_record_version then
    raise exception using
      errcode = '40001',
      message = 'OPPORTUNITY_VERSION_CONFLICT';
  end if;

  next_lifecycle_status := case new.decision
    when 'approve' then 'reviewed'
    when 'edit' then 'reviewed'
    when 'reject' then 'rejected'
    when 'postpone' then 'postponed'
  end;

  next_review_status := case new.decision
    when 'approve' then 'approved'
    when 'edit' then 'edited'
    when 'reject' then 'rejected'
    when 'postpone' then 'postponed'
  end;

  new.reviewed_at := now();
  new.previous_record_version := current_opportunity.record_version;
  new.resulting_record_version := current_opportunity.record_version + 1;
  new.previous_value := jsonb_build_object(
    'lifecycleStatus', current_opportunity.lifecycle_status,
    'reviewStatus', current_opportunity.review_status,
    'commercialPotential', current_opportunity.commercial_potential,
    'evidenceConfidence', current_opportunity.evidence_confidence,
    'recommendedAction', current_opportunity.recommended_action,
    'humanReviewRequired', current_opportunity.human_review_required,
    'verifyNext', current_opportunity.verify_next
  );
  new.new_value := jsonb_build_object(
    'lifecycleStatus', next_lifecycle_status,
    'reviewStatus', next_review_status,
    'commercialPotential', new.commercial_potential,
    'evidenceConfidence', new.evidence_confidence,
    'recommendedAction', new.recommended_action,
    'humanReviewRequired', false,
    'verifyNext', new.verify_next,
    'resolutionReason', new.resolution_reason,
    'nextReviewAt', new.next_review_at
  );

  update public.opportunities
  set
    lifecycle_status = next_lifecycle_status,
    review_status = next_review_status,
    commercial_potential = new.commercial_potential,
    evidence_confidence = new.evidence_confidence,
    recommended_action = new.recommended_action,
    verify_next = new.verify_next,
    human_review_required = false,
    last_reviewed_at = new.reviewed_at,
    record_version = new.resulting_record_version,
    updated_at = new.reviewed_at
  where id = new.opportunity_id;

  insert into public.opportunity_audit_events (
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
    new.opportunity_id,
    new.id,
    'human_review_saved',
    new.reviewer,
    new.reviewed_at,
    new.resulting_record_version,
    new.previous_value,
    new.new_value,
    new.decision_rationale
  );

  return new;
end;
$$;

revoke all on function public.apply_opportunity_review_v0() from public;

drop trigger if exists opportunity_reviews_apply_v0 on public.opportunity_reviews;
create trigger opportunity_reviews_apply_v0
before insert on public.opportunity_reviews
for each row execute function public.apply_opportunity_review_v0();

alter table public.opportunity_customers enable row level security;
alter table public.opportunity_playbook_versions enable row level security;
alter table public.opportunity_accounts enable row level security;
alter table public.opportunity_workflow_runs enable row level security;
alter table public.opportunity_evidence enable row level security;
alter table public.opportunities enable row level security;
alter table public.opportunity_evidence_links enable row level security;
alter table public.opportunity_signals enable row level security;
alter table public.opportunity_signal_evidence enable row level security;
alter table public.opportunity_reviews enable row level security;
alter table public.opportunity_audit_events enable row level security;

comment on table public.opportunities is
  'Development-only Stage 2 opportunity patterns and current human qualification. No automated activation.';
comment on table public.opportunity_reviews is
  'Immutable human review history. Inserts atomically update the opportunity and append an audit event.';
comment on table public.opportunity_audit_events is
  'Append-only Stage 2 opportunity mutation audit. No public RLS policies are defined.';
comment on column public.opportunity_evidence.source_url is
  'Exact public source locator when available. Raw source snapshots are not stored.';
comment on column public.opportunities.stakeholder_roles is
  'Relevant commercial roles only; this is not a contact or personal-data record.';

-- Intentionally no public RLS policies. All reads and writes use the service role
-- from authenticated server-only application code.
