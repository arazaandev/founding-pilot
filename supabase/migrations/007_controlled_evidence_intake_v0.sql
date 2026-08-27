-- Controlled Evidence Intake V0.
-- This migration creates only supervised-manual and deterministic-fixture
-- boundaries. It activates no live source and stores no raw page body.

create table if not exists public.evidence_source_registry (
  id uuid primary key,
  source_key text not null,
  display_name text not null,
  source_type text not null,
  domain text,
  collection_method text not null,
  terms_access_status text not null default 'pending_review',
  terms_reviewed_by text,
  terms_reviewed_at timestamptz,
  permitted_paths jsonb not null default '[]'::jsonb,
  freshness_max_age_days integer not null,
  rate_limit_policy jsonb not null,
  retention_policy text not null default 'metadata_only',
  retention_days integer,
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint evidence_source_registry_key_unique unique (source_key),
  constraint evidence_source_registry_type_check check (source_type in (
    'official_company',
    'official_registry',
    'public_tender',
    'credible_news',
    'job_listing',
    'customer_provided',
    'approved_provider'
  )),
  constraint evidence_source_registry_method_check
    check (collection_method in ('supervised_manual', 'deterministic_fixture')),
  constraint evidence_source_registry_terms_check
    check (terms_access_status in ('pending_review', 'approved', 'rejected')),
  constraint evidence_source_registry_enable_check check (
    not enabled or (
      terms_access_status = 'approved' and
      terms_reviewed_by is not null and
      terms_reviewed_at is not null
    )
  ),
  constraint evidence_source_registry_paths_array
    check (jsonb_typeof(permitted_paths) = 'array'),
  constraint evidence_source_registry_freshness_check
    check (freshness_max_age_days > 0 and freshness_max_age_days <= 3650),
  constraint evidence_source_registry_rate_limit_object
    check (jsonb_typeof(rate_limit_policy) = 'object'),
  constraint evidence_source_registry_retention_check check (
    retention_policy in ('metadata_only', 'short_excerpt', 'storage_reference_allowed') and
    (retention_days is null or (retention_days > 0 and retention_days <= 3650)) and
    (retention_policy <> 'storage_reference_allowed' or retention_days is not null)
  )
);

create table if not exists public.evidence_collection_runs (
  id uuid primary key,
  source_id uuid not null,
  source_key text not null,
  collection_method text not null,
  adapter_key text not null,
  adapter_version text not null,
  requested_at timestamptz not null,
  collected_by text not null,
  run_status text not null default 'processing',
  started_at timestamptz not null,
  completed_at timestamptz,
  safe_error_code text,
  source_requests integer not null default 0,
  research_minutes integer not null default 0,
  variable_cost_idr numeric(14, 2) not null default 0,
  document_count integer not null default 0,
  candidate_count integer not null default 0,
  duplicate_count integer not null default 0,
  payload_hash text not null,
  completion_payload jsonb,
  created_at timestamptz not null default now(),
  constraint evidence_collection_runs_source_fk
    foreign key (source_id) references public.evidence_source_registry(id) on delete restrict,
  constraint evidence_collection_runs_status_check
    check (run_status in ('processing', 'completed', 'failed')),
  constraint evidence_collection_runs_method_check
    check (collection_method in ('supervised_manual', 'deterministic_fixture')),
  constraint evidence_collection_runs_metrics_check check (
    source_requests >= 0 and research_minutes >= 0 and variable_cost_idr >= 0 and
    document_count >= 0 and candidate_count >= 0 and duplicate_count >= 0
  ),
  constraint evidence_collection_runs_hash_check
    check (payload_hash ~ '^[a-f0-9]{64}$'),
  constraint evidence_collection_runs_completion_check check (
    (run_status = 'processing' and completed_at is null and completion_payload is null) or
    (run_status = 'completed' and completed_at is not null and safe_error_code is null and completion_payload is not null) or
    (run_status = 'failed' and completed_at is not null and safe_error_code is not null and completion_payload is not null)
  )
);

create table if not exists public.evidence_raw_document_metadata (
  id uuid primary key,
  collection_run_id uuid not null,
  source_id uuid not null,
  canonical_locator text not null,
  page_title text not null,
  published_at date,
  observed_at date not null,
  fetched_at timestamptz not null,
  content_hash text not null,
  extraction_version text not null,
  short_excerpt text,
  storage_reference text,
  retention_expires_at timestamptz,
  created_at timestamptz not null default now(),
  constraint evidence_raw_documents_run_fk
    foreign key (collection_run_id) references public.evidence_collection_runs(id) on delete restrict,
  constraint evidence_raw_documents_source_fk
    foreign key (source_id) references public.evidence_source_registry(id) on delete restrict,
  constraint evidence_raw_documents_hash_check
    check (content_hash ~ '^[a-f0-9]{64}$'),
  constraint evidence_raw_documents_excerpt_length
    check (short_excerpt is null or length(short_excerpt) <= 1000),
  constraint evidence_raw_documents_time_check
    check (published_at is null or published_at <= observed_at),
  constraint evidence_raw_documents_storage_retention_check
    check (storage_reference is null or retention_expires_at is not null)
);

create unique index if not exists evidence_raw_documents_canonical_unique
  on public.evidence_raw_document_metadata(source_id, canonical_locator, content_hash);

create table if not exists public.evidence_candidates (
  id uuid primary key,
  raw_document_id uuid not null,
  source_id uuid not null,
  source_customer_id uuid not null,
  customer_key text not null,
  source_account_id uuid not null,
  playbook_version_key text not null,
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
  freshness_status text not null,
  limitations jsonb not null default '[]'::jsonb,
  content_hash text not null,
  candidate_status text not null,
  duplicate_of_candidate_id uuid,
  status_reason text,
  reviewer_id text,
  reviewed_at timestamptz,
  candidate_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint evidence_candidates_document_fk
    foreign key (raw_document_id) references public.evidence_raw_document_metadata(id) on delete restrict,
  constraint evidence_candidates_source_fk
    foreign key (source_id) references public.evidence_source_registry(id) on delete restrict,
  constraint evidence_candidates_duplicate_fk
    foreign key (duplicate_of_candidate_id) references public.evidence_candidates(id) on delete restrict,
  constraint evidence_candidates_source_required
    check (source_url is not null or source_identifier is not null),
  constraint evidence_candidates_source_type_check check (source_type in (
    'official_company',
    'official_registry',
    'public_tender',
    'credible_news',
    'job_listing',
    'customer_provided',
    'approved_provider'
  )),
  constraint evidence_candidates_extraction_check
    check (extraction_method in ('manual', 'ai_assisted', 'structured_provider')),
  constraint evidence_candidates_freshness_check
    check (freshness_status in ('current', 'stale', 'unknown')),
  constraint evidence_candidates_limitations_array
    check (jsonb_typeof(limitations) = 'array'),
  constraint evidence_candidates_hash_check
    check (content_hash ~ '^[a-f0-9]{64}$'),
  constraint evidence_candidates_status_check check (candidate_status in (
    'collected', 'extracted', 'pending_verification',
    'approved', 'rejected', 'needs_research'
  )),
  constraint evidence_candidates_review_metadata_check check (
    candidate_status not in ('approved', 'rejected', 'needs_research') or
    (reviewer_id is not null and reviewed_at is not null and status_reason is not null)
  ),
  constraint evidence_candidates_stale_approval_check
    check (not (candidate_status = 'approved' and freshness_status = 'stale')),
  constraint evidence_candidates_duplicate_approval_check
    check (not (candidate_status = 'approved' and duplicate_of_candidate_id is not null)),
  constraint evidence_candidates_version_check check (candidate_version > 0)
);

create unique index if not exists evidence_candidates_canonical_unique
  on public.evidence_candidates(
    source_customer_id,
    source_account_id,
    coalesce(source_url, 'identifier:' || source_identifier),
    content_hash
  ) where duplicate_of_candidate_id is null;

create index if not exists evidence_candidates_verification_queue_idx
  on public.evidence_candidates(candidate_status, created_at asc);
create index if not exists evidence_candidates_duplicate_idx
  on public.evidence_candidates(duplicate_of_candidate_id)
  where duplicate_of_candidate_id is not null;

create table if not exists public.evidence_candidate_reviews (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null,
  reviewer text not null,
  reviewed_at timestamptz not null default now(),
  decision text not null,
  rationale text not null,
  expected_candidate_version integer not null,
  previous_candidate_version integer not null,
  resulting_candidate_version integer not null,
  previous_value jsonb not null,
  new_value jsonb not null,
  created_at timestamptz not null default now(),
  constraint evidence_candidate_reviews_candidate_fk
    foreign key (candidate_id) references public.evidence_candidates(id) on delete restrict,
  constraint evidence_candidate_reviews_reviewer_nonempty
    check (length(trim(reviewer)) > 0),
  constraint evidence_candidate_reviews_rationale_nonempty
    check (length(trim(rationale)) >= 5),
  constraint evidence_candidate_reviews_decision_check
    check (decision in ('approved', 'rejected', 'needs_research')),
  constraint evidence_candidate_reviews_version_check check (
    expected_candidate_version > 0 and
    previous_candidate_version = expected_candidate_version and
    resulting_candidate_version = previous_candidate_version + 1
  ),
  constraint evidence_candidate_reviews_version_unique
    unique (candidate_id, resulting_candidate_version)
);

create table if not exists public.evidence_intake_audit_events (
  id uuid primary key default gen_random_uuid(),
  collection_run_id uuid,
  candidate_id uuid,
  candidate_review_id uuid,
  event_type text not null,
  actor text not null,
  occurred_at timestamptz not null default now(),
  safe_details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint evidence_intake_audit_run_fk
    foreign key (collection_run_id) references public.evidence_collection_runs(id) on delete restrict,
  constraint evidence_intake_audit_candidate_fk
    foreign key (candidate_id) references public.evidence_candidates(id) on delete restrict,
  constraint evidence_intake_audit_review_fk
    foreign key (candidate_review_id) references public.evidence_candidate_reviews(id) on delete restrict
    deferrable initially deferred,
  constraint evidence_intake_audit_event_check check (event_type in (
    'collection_completed', 'collection_failed', 'candidate_created',
    'candidate_duplicate_detected', 'candidate_reviewed'
  )),
  constraint evidence_intake_audit_actor_nonempty check (length(trim(actor)) > 0),
  constraint evidence_intake_audit_details_object
    check (jsonb_typeof(safe_details) = 'object')
);

create index if not exists evidence_collection_runs_source_time_idx
  on public.evidence_collection_runs(source_id, started_at desc);
create index if not exists evidence_intake_audit_history_idx
  on public.evidence_intake_audit_events(collection_run_id, occurred_at asc);
create index if not exists evidence_candidate_reviews_history_idx
  on public.evidence_candidate_reviews(candidate_id, reviewed_at desc);

create or replace function public.record_evidence_collection_v0(
  p_collection jsonb,
  p_payload_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_run jsonb := p_collection -> 'run';
  v_run_id uuid;
  v_source_id uuid;
  v_source public.evidence_source_registry%rowtype;
  v_existing_run public.evidence_collection_runs%rowtype;
  v_document jsonb;
  v_candidate jsonb;
  v_document_id uuid;
  v_candidate_id uuid;
  v_existing_candidate_id uuid;
  v_document_id_map jsonb := '{}'::jsonb;
  v_document_ids jsonb := '[]'::jsonb;
  v_candidate_ids jsonb := '[]'::jsonb;
  v_status text;
  v_safe_error_code text;
  v_duplicate_count integer := 0;
  v_document_count integer := 0;
  v_candidate_count integer := 0;
  v_audit_count integer := 0;
  v_response jsonb;
  v_retention_expires_at timestamptz;
  v_locator text;
begin
  if p_payload_hash is null or p_payload_hash !~ '^[a-f0-9]{64}$' then
    raise exception using errcode = 'P0001', message = 'EVIDENCE_COLLECTION_HASH_INVALID';
  end if;

  begin
    v_run_id := (v_run ->> 'runId')::uuid;
    v_source_id := (v_run ->> 'sourceId')::uuid;
  exception when others then
    raise exception using errcode = 'P0001', message = 'EVIDENCE_COLLECTION_IDENTITY_INVALID';
  end;

  perform pg_advisory_xact_lock(hashtextextended('collection:' || v_run_id::text, 0));

  select * into v_existing_run
  from public.evidence_collection_runs
  where id = v_run_id
  for update;

  if found then
    if v_existing_run.payload_hash <> p_payload_hash then
      raise exception using errcode = 'P0001', message = 'EVIDENCE_COLLECTION_RUN_CONFLICT';
    end if;
    return v_existing_run.completion_payload || jsonb_build_object('replayed', true);
  end if;

  select * into v_source
  from public.evidence_source_registry
  where id = v_source_id
  for share;

  if not found
    or not v_source.enabled
    or v_source.terms_access_status <> 'approved'
    or v_source.source_key <> v_run ->> 'sourceKey'
    or v_source.collection_method <> v_run ->> 'collectionMethod' then
    raise exception using errcode = 'P0001', message = 'EVIDENCE_SOURCE_NOT_APPROVED';
  end if;

  v_status := v_run ->> 'status';
  v_safe_error_code := v_run ->> 'safeErrorCode';

  insert into public.evidence_collection_runs (
    id,
    source_id,
    source_key,
    collection_method,
    adapter_key,
    adapter_version,
    requested_at,
    collected_by,
    run_status,
    started_at,
    safe_error_code,
    source_requests,
    research_minutes,
    variable_cost_idr,
    payload_hash
  ) values (
    v_run_id,
    v_source_id,
    v_run ->> 'sourceKey',
    v_run ->> 'collectionMethod',
    v_run ->> 'adapterKey',
    v_run ->> 'adapterVersion',
    (v_run ->> 'requestedAt')::timestamptz,
    v_run ->> 'collectedBy',
    'processing',
    (v_run ->> 'startedAt')::timestamptz,
    null,
    (v_run -> 'metrics' ->> 'sourceRequests')::integer,
    (v_run -> 'metrics' ->> 'researchMinutes')::integer,
    (v_run -> 'metrics' ->> 'variableCostIdr')::numeric,
    p_payload_hash
  );

  if v_status = 'failed' then
    v_response := jsonb_build_object(
      'collectionRunId', v_run_id,
      'status', 'failed',
      'replayed', false,
      'payloadHash', p_payload_hash,
      'documentIds', '[]'::jsonb,
      'candidateIds', '[]'::jsonb,
      'counts', jsonb_build_object(
        'documents', 0, 'candidates', 0, 'duplicates', 0, 'auditEvents', 1
      )
    );

    update public.evidence_collection_runs
    set
      run_status = 'failed',
      completed_at = (v_run ->> 'completedAt')::timestamptz,
      safe_error_code = v_safe_error_code,
      completion_payload = v_response
    where id = v_run_id;

    insert into public.evidence_intake_audit_events (
      collection_run_id, event_type, actor, occurred_at, safe_details
    ) values (
      v_run_id,
      'collection_failed',
      v_run ->> 'collectedBy',
      (v_run ->> 'completedAt')::timestamptz,
      jsonb_build_object(
        'safeErrorCode', v_safe_error_code,
        'researchMinutes', (v_run -> 'metrics' ->> 'researchMinutes')::integer,
        'variableCostIdr', (v_run -> 'metrics' ->> 'variableCostIdr')::numeric
      )
    );
    return v_response;
  end if;

  for v_document in
    select value from jsonb_array_elements(p_collection -> 'documents')
  loop
    if v_document ->> 'sourceType' <> v_source.source_type then
      raise exception using errcode = 'P0001', message = 'EVIDENCE_SOURCE_TYPE_MISMATCH';
    end if;
    if v_document ? 'storageReference'
      and v_document ->> 'storageReference' is not null
      and v_source.retention_policy <> 'storage_reference_allowed' then
      raise exception using errcode = 'P0001', message = 'EVIDENCE_RETENTION_NOT_ALLOWED';
    end if;
    if v_document ? 'shortExcerpt'
      and v_document ->> 'shortExcerpt' is not null
      and v_source.retention_policy = 'metadata_only' then
      raise exception using errcode = 'P0001', message = 'EVIDENCE_EXCERPT_NOT_ALLOWED';
    end if;

    select id into v_document_id
    from public.evidence_raw_document_metadata
    where source_id = v_source_id
      and canonical_locator = v_document ->> 'canonicalLocator'
      and content_hash = v_document ->> 'contentHash';

    if not found then
      v_document_id := (v_document ->> 'documentId')::uuid;
      v_retention_expires_at := case
        when v_document ->> 'storageReference' is not null
          then (v_document ->> 'fetchedAt')::timestamptz + make_interval(days => v_source.retention_days)
        else null
      end;

      insert into public.evidence_raw_document_metadata (
        id,
        collection_run_id,
        source_id,
        canonical_locator,
        page_title,
        published_at,
        observed_at,
        fetched_at,
        content_hash,
        extraction_version,
        short_excerpt,
        storage_reference,
        retention_expires_at
      ) values (
        v_document_id,
        v_run_id,
        v_source_id,
        v_document ->> 'canonicalLocator',
        v_document ->> 'pageTitle',
        (v_document ->> 'publishedAt')::date,
        (v_document ->> 'observedAt')::date,
        (v_document ->> 'fetchedAt')::timestamptz,
        v_document ->> 'contentHash',
        v_document ->> 'extractionVersion',
        v_document ->> 'shortExcerpt',
        v_document ->> 'storageReference',
        v_retention_expires_at
      );
      v_document_count := v_document_count + 1;
    end if;

    v_document_id_map := v_document_id_map || jsonb_build_object(
      v_document ->> 'documentId', v_document_id::text
    );
    v_document_ids := v_document_ids || jsonb_build_array(v_document_id);
  end loop;

  for v_candidate in
    select value from jsonb_array_elements(p_collection -> 'candidates')
  loop
    v_candidate_id := (v_candidate ->> 'id')::uuid;
    if exists (select 1 from public.evidence_candidates where id = v_candidate_id) then
      raise exception using errcode = 'P0001', message = 'EVIDENCE_CANDIDATE_IDENTITY_CONFLICT';
    end if;

    v_locator := coalesce(
      v_candidate ->> 'sourceUrl',
      'identifier:' || (v_candidate ->> 'sourceIdentifier')
    );
    perform pg_advisory_xact_lock(
      hashtextextended(
        'candidate:' || (v_candidate ->> 'sourceCustomerId') || ':' ||
        (v_candidate ->> 'accountId') || ':' || v_locator || ':' ||
        (v_candidate ->> 'contentHash'),
        0
      )
    );

    select id into v_existing_candidate_id
    from public.evidence_candidates
    where source_customer_id = (v_candidate ->> 'sourceCustomerId')::uuid
      and source_account_id = (v_candidate ->> 'accountId')::uuid
      and coalesce(source_url, 'identifier:' || source_identifier) = v_locator
      and content_hash = v_candidate ->> 'contentHash'
      and duplicate_of_candidate_id is null
    order by created_at asc
    limit 1;

    if found then
      v_duplicate_count := v_duplicate_count + 1;
    else
      v_existing_candidate_id := null;
    end if;

    insert into public.evidence_candidates (
      id,
      raw_document_id,
      source_id,
      source_customer_id,
      customer_key,
      source_account_id,
      playbook_version_key,
      observed_fact,
      source_url,
      source_identifier,
      source_type,
      published_at,
      observed_at,
      retrieved_at,
      excerpt,
      extraction_method,
      extraction_version,
      freshness_status,
      limitations,
      content_hash,
      candidate_status,
      duplicate_of_candidate_id,
      status_reason,
      reviewer_id,
      reviewed_at,
      candidate_version
    ) values (
      v_candidate_id,
      (v_document_id_map ->> (v_candidate ->> 'documentId'))::uuid,
      v_source_id,
      (v_candidate ->> 'sourceCustomerId')::uuid,
      v_candidate ->> 'customerKey',
      (v_candidate ->> 'accountId')::uuid,
      v_candidate ->> 'playbookVersionId',
      v_candidate ->> 'observedFact',
      v_candidate ->> 'sourceUrl',
      v_candidate ->> 'sourceIdentifier',
      v_candidate ->> 'sourceType',
      (v_candidate ->> 'publishedAt')::date,
      (v_candidate ->> 'observedAt')::date,
      (v_candidate ->> 'retrievedAt')::timestamptz,
      v_candidate ->> 'excerpt',
      v_candidate ->> 'extractionMethod',
      v_candidate ->> 'extractionVersion',
      v_candidate ->> 'freshnessStatus',
      coalesce(v_candidate -> 'limitations', '[]'::jsonb),
      v_candidate ->> 'contentHash',
      case when v_existing_candidate_id is null
        then v_candidate ->> 'status'
        else 'needs_research'
      end,
      v_existing_candidate_id,
      case when v_existing_candidate_id is null
        then v_candidate ->> 'statusReason'
        else 'Duplicate locator and content hash require canonical-record review.'
      end,
      case when v_existing_candidate_id is null
        then v_candidate ->> 'reviewerId'
        else 'controlled-intake-deduplication'
      end,
      case when v_existing_candidate_id is null
        then (v_candidate ->> 'reviewedAt')::timestamptz
        else (v_run ->> 'completedAt')::timestamptz
      end,
      (v_candidate ->> 'candidateVersion')::integer
    );
    v_candidate_count := v_candidate_count + 1;
    v_candidate_ids := v_candidate_ids || jsonb_build_array(v_candidate_id);

    insert into public.evidence_intake_audit_events (
      collection_run_id, candidate_id, event_type, actor, occurred_at, safe_details
    ) values (
      v_run_id,
      v_candidate_id,
      case when v_existing_candidate_id is null
        then 'candidate_created'
        else 'candidate_duplicate_detected'
      end,
      v_run ->> 'collectedBy',
      (v_run ->> 'completedAt')::timestamptz,
      jsonb_build_object(
        'candidateStatus', case when v_existing_candidate_id is null
          then v_candidate ->> 'status'
          else 'needs_research'
        end,
        'duplicateOfCandidateId', v_existing_candidate_id
      )
    );
    v_audit_count := v_audit_count + 1;
  end loop;

  v_response := jsonb_build_object(
    'collectionRunId', v_run_id,
    'status', 'completed',
    'replayed', false,
    'payloadHash', p_payload_hash,
    'documentIds', v_document_ids,
    'candidateIds', v_candidate_ids,
    'counts', jsonb_build_object(
      'documents', v_document_count,
      'candidates', v_candidate_count,
      'duplicates', v_duplicate_count,
      'auditEvents', v_audit_count + 1
    )
  );

  update public.evidence_collection_runs
  set
    run_status = 'completed',
    completed_at = (v_run ->> 'completedAt')::timestamptz,
    document_count = v_document_count,
    candidate_count = v_candidate_count,
    duplicate_count = v_duplicate_count,
    completion_payload = v_response
  where id = v_run_id;

  insert into public.evidence_intake_audit_events (
    collection_run_id, event_type, actor, occurred_at, safe_details
  ) values (
    v_run_id,
    'collection_completed',
    v_run ->> 'collectedBy',
    (v_run ->> 'completedAt')::timestamptz,
    jsonb_build_object(
      'documentCount', v_document_count,
      'candidateCount', v_candidate_count,
      'duplicateCount', v_duplicate_count,
      'researchMinutes', (v_run -> 'metrics' ->> 'researchMinutes')::integer,
      'variableCostIdr', (v_run -> 'metrics' ->> 'variableCostIdr')::numeric
    )
  );

  return v_response;
end;
$$;

create or replace function public.apply_evidence_candidate_review_v0()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_candidate public.evidence_candidates%rowtype;
begin
  select * into v_candidate
  from public.evidence_candidates
  where id = new.candidate_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'EVIDENCE_CANDIDATE_NOT_FOUND';
  end if;
  if v_candidate.candidate_status in ('approved', 'rejected') then
    raise exception using errcode = 'P0001', message = 'EVIDENCE_CANDIDATE_REVIEW_IMMUTABLE';
  end if;
  if v_candidate.candidate_version <> new.expected_candidate_version then
    raise exception using errcode = 'P0001', message = 'EVIDENCE_CANDIDATE_VERSION_CONFLICT';
  end if;
  if new.decision = 'approved' and v_candidate.freshness_status = 'stale' then
    raise exception using errcode = 'P0001', message = 'EVIDENCE_CANDIDATE_STALE';
  end if;
  if new.decision = 'approved' and v_candidate.duplicate_of_candidate_id is not null then
    raise exception using errcode = 'P0001', message = 'EVIDENCE_CANDIDATE_DUPLICATE';
  end if;

  new.reviewed_at := now();
  new.previous_candidate_version := v_candidate.candidate_version;
  new.resulting_candidate_version := v_candidate.candidate_version + 1;
  new.previous_value := jsonb_build_object(
    'candidateStatus', v_candidate.candidate_status,
    'statusReason', v_candidate.status_reason,
    'reviewerId', v_candidate.reviewer_id,
    'reviewedAt', v_candidate.reviewed_at,
    'candidateVersion', v_candidate.candidate_version
  );
  new.new_value := jsonb_build_object(
    'candidateStatus', new.decision,
    'statusReason', new.rationale,
    'reviewerId', new.reviewer,
    'reviewedAt', new.reviewed_at,
    'candidateVersion', new.resulting_candidate_version
  );

  update public.evidence_candidates
  set
    candidate_status = new.decision,
    status_reason = new.rationale,
    reviewer_id = new.reviewer,
    reviewed_at = new.reviewed_at,
    candidate_version = new.resulting_candidate_version,
    updated_at = new.reviewed_at
  where id = new.candidate_id;

  insert into public.evidence_intake_audit_events (
    collection_run_id,
    candidate_id,
    candidate_review_id,
    event_type,
    actor,
    occurred_at,
    safe_details
  ) values (
    (select collection_run_id from public.evidence_raw_document_metadata
      where id = v_candidate.raw_document_id),
    new.candidate_id,
    new.id,
    'candidate_reviewed',
    new.reviewer,
    new.reviewed_at,
    jsonb_build_object(
      'decision', new.decision,
      'previousCandidateVersion', new.previous_candidate_version,
      'resultingCandidateVersion', new.resulting_candidate_version
    )
  );

  return new;
end;
$$;

drop trigger if exists evidence_candidate_reviews_apply_v0
  on public.evidence_candidate_reviews;
create trigger evidence_candidate_reviews_apply_v0
before insert on public.evidence_candidate_reviews
for each row execute function public.apply_evidence_candidate_review_v0();

revoke all on function public.record_evidence_collection_v0(jsonb, text) from public;
revoke all on function public.record_evidence_collection_v0(jsonb, text) from anon;
revoke all on function public.record_evidence_collection_v0(jsonb, text) from authenticated;
grant execute on function public.record_evidence_collection_v0(jsonb, text) to service_role;
revoke all on function public.apply_evidence_candidate_review_v0() from public;

alter table public.evidence_source_registry enable row level security;
alter table public.evidence_collection_runs enable row level security;
alter table public.evidence_raw_document_metadata enable row level security;
alter table public.evidence_candidates enable row level security;
alter table public.evidence_candidate_reviews enable row level security;
alter table public.evidence_intake_audit_events enable row level security;

comment on table public.evidence_source_registry is
  'Approved-source controls for supervised/manual V0 collection. No live adapter is activated.';
comment on table public.evidence_raw_document_metadata is
  'Document metadata, hash, minimal excerpt, and optional explicitly allowed storage reference. No raw page body.';
comment on table public.evidence_candidates is
  'Extracted factual claims that require human approval before Stage 1 transformation.';
comment on function public.record_evidence_collection_v0(jsonb, text) is
  'Server-only atomic persistence for supervised collection results and safe failure/cost records.';

-- Intentionally no public RLS policies. Browser roles cannot access intake records.
