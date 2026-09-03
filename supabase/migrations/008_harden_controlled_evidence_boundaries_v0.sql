-- Focused security correction for Controlled Evidence Intake and Import V0.
--
-- The original RPCs were reachable only by service_role, but they trusted the
-- TypeScript validators for terminal candidate state and import-readiness
-- policy. This migration keeps their transactional implementations intact,
-- removes direct execution, and exposes validated wrappers under the original
-- RPC names. It also gives every SECURITY DEFINER function an empty search path.

alter function public.import_research_work_result_v0(jsonb, text)
  rename to import_research_work_result_v0_unchecked;
alter function public.import_research_work_result_v0_unchecked(jsonb, text)
  set search_path = '';
revoke all on function public.import_research_work_result_v0_unchecked(jsonb, text)
  from public, anon, authenticated, service_role;

alter function public.record_evidence_collection_v0(jsonb, text)
  rename to record_evidence_collection_v0_unchecked;
alter function public.record_evidence_collection_v0_unchecked(jsonb, text)
  set search_path = '';
revoke all on function public.record_evidence_collection_v0_unchecked(jsonb, text)
  from public, anon, authenticated, service_role;

alter function public.apply_opportunity_review_v0() set search_path = '';
alter function public.apply_evidence_candidate_review_v0() set search_path = '';

create or replace function public.validate_research_work_result_import_v0(
  p_import jsonb,
  p_packet_hash text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb := p_import -> 'result';
  v_checkpoint jsonb;
  v_result_item jsonb;
  v_category jsonb;
  v_pattern jsonb;
  v_evidence jsonb;
  v_signal jsonb;
  v_required_decision_count integer;
  v_distinct_decision_count integer;
  v_only_expected_decisions boolean;
begin
  if jsonb_typeof(p_import) is distinct from 'object'
    or jsonb_typeof(v_result) is distinct from 'object'
    or p_packet_hash is null
    or p_packet_hash !~ '^[a-f0-9]{64}$' then
    raise exception using errcode = 'P0001', message = 'IMPORT_DATABASE_POLICY_INVALID';
  end if;

  if coalesce(length(trim(p_import ->> 'importedBy')), 0) < 2
    or p_import -> 'customer' ->> 'id' <> v_result ->> 'customerId'
    or p_import -> 'playbook' ->> 'versionKey' <> v_result ->> 'playbookVersionId'
    or v_result ->> 'contractVersion' <> '0.2.0'
    or v_result ->> 'workflowVersion' <> 'research-v0.2.0'
    or jsonb_typeof(v_result -> 'approvedSourceTypes') is distinct from 'array'
    or jsonb_array_length(v_result -> 'approvedSourceTypes') < 1
    or jsonb_typeof(v_result -> 'results') is distinct from 'array'
    or jsonb_array_length(v_result -> 'results') < 1
    or jsonb_array_length(v_result -> 'results') > 25 then
    raise exception using errcode = 'P0001', message = 'IMPORT_DATABASE_POLICY_INVALID';
  end if;

  v_checkpoint := v_result -> 'humanReviewCheckpoint';
  if jsonb_typeof(v_checkpoint) is distinct from 'object'
    or v_checkpoint ->> 'status' <> 'required'
    or coalesce((v_checkpoint ->> 'automatedActivationAllowed')::boolean, true)
    or jsonb_typeof(v_checkpoint -> 'requiredDecisions') is distinct from 'array' then
    raise exception using errcode = 'P0001', message = 'IMPORT_HUMAN_REVIEW_BOUNDARY_INVALID';
  end if;

  select
    count(*),
    count(distinct decision),
    bool_and(decision = any(array[
      'source_verification',
      'category_verification',
      'evidence_confidence',
      'commercial_qualification',
      'stakeholder_priority',
      'recommended_action',
      'customer_facing_approval'
    ]::text[]))
  into
    v_required_decision_count,
    v_distinct_decision_count,
    v_only_expected_decisions
  from jsonb_array_elements_text(v_checkpoint -> 'requiredDecisions')
    as required_decision(decision);

  if v_required_decision_count <> 7
    or v_distinct_decision_count <> 7
    or not coalesce(v_only_expected_decisions, false) then
    raise exception using errcode = 'P0001', message = 'IMPORT_HUMAN_REVIEW_BOUNDARY_INVALID';
  end if;

  for v_result_item in
    select value from jsonb_array_elements(v_result -> 'results')
  loop
    v_category := v_result_item -> 'categoryVerification';
    v_pattern := v_result_item -> 'opportunityPatternDraft';

    if v_result_item ->> 'resultStatus' <> 'ready_for_review'
      or coalesce((v_result_item ->> 'recordVersion')::integer, 0) < 1
      or jsonb_typeof(v_category) is distinct from 'object'
      or v_category ->> 'status' <> 'eligible'
      or coalesce((v_category ->> 'requiresHumanDecision')::boolean, false) is not true
      or jsonb_typeof(v_pattern) is distinct from 'object'
      or v_pattern ->> 'draftStatus' <> 'requires_human_review'
      or jsonb_typeof(v_result_item -> 'evidence') is distinct from 'array'
      or jsonb_array_length(v_result_item -> 'evidence') < 1
      or jsonb_typeof(v_result_item -> 'signalNominations') is distinct from 'array'
      or jsonb_array_length(v_result_item -> 'signalNominations') < 1 then
      raise exception using errcode = 'P0001', message = 'IMPORT_REVIEW_READY_RESULT_REQUIRED';
    end if;

    for v_evidence in
      select value from jsonb_array_elements(v_result_item -> 'evidence')
    loop
      if v_evidence ->> 'verificationStatus' <> 'verified'
        or coalesce(length(trim(v_evidence ->> 'reviewerId')), 0) < 1
        or v_evidence ->> 'reviewedAt' is null
        or not (
          v_result -> 'approvedSourceTypes' @>
          jsonb_build_array(v_evidence ->> 'sourceType')
        )
        or (v_evidence ->> 'publishedAt')::date > (v_evidence ->> 'observedAt')::date
        or (v_evidence ->> 'observedAt')::date > (v_evidence ->> 'retrievedAt')::timestamptz::date then
        raise exception using errcode = 'P0001', message = 'IMPORT_VERIFIED_EVIDENCE_REQUIRED';
      end if;
    end loop;

    for v_signal in
      select value from jsonb_array_elements(v_result_item -> 'signalNominations')
    loop
      if v_signal ->> 'nominationStatus' <> 'draft'
        or v_signal ->> 'playbookVersionId' <> v_result ->> 'playbookVersionId' then
        raise exception using errcode = 'P0001', message = 'IMPORT_DRAFT_SIGNAL_REQUIRED';
      end if;
    end loop;

    if v_pattern ->> 'playbookVersionId' <> v_result ->> 'playbookVersionId' then
      raise exception using errcode = 'P0001', message = 'IMPORT_PLAYBOOK_BOUNDARY_INVALID';
    end if;
  end loop;
end;
$$;

revoke all on function public.validate_research_work_result_import_v0(jsonb, text)
  from public, anon, authenticated, service_role;

create or replace function public.import_research_work_result_v0(
  p_import jsonb,
  p_packet_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.validate_research_work_result_import_v0(p_import, p_packet_hash);
  return public.import_research_work_result_v0_unchecked(p_import, p_packet_hash);
end;
$$;

revoke all on function public.import_research_work_result_v0(jsonb, text)
  from public, anon, authenticated;
grant execute on function public.import_research_work_result_v0(jsonb, text)
  to service_role;

create or replace function public.validate_evidence_collection_v0(
  p_collection jsonb,
  p_payload_hash text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_run jsonb := p_collection -> 'run';
  v_source_id uuid;
  v_source public.evidence_source_registry%rowtype;
  v_document jsonb;
  v_candidate jsonb;
  v_candidate_document jsonb;
  v_source_url text;
  v_source_host text;
  v_source_path text;
begin
  if jsonb_typeof(p_collection) is distinct from 'object'
    or jsonb_typeof(v_run) is distinct from 'object'
    or p_payload_hash is null
    or p_payload_hash !~ '^[a-f0-9]{64}$' then
    raise exception using errcode = 'P0001', message = 'EVIDENCE_COLLECTION_DATABASE_POLICY_INVALID';
  end if;

  v_source_id := (v_run ->> 'sourceId')::uuid;

  select * into v_source
  from public.evidence_source_registry
  where id = v_source_id
  for share;

  if not found
    or not v_source.enabled
    or v_source.terms_access_status <> 'approved'
    or v_source.source_key <> v_run ->> 'sourceKey'
    or v_source.collection_method <> v_run ->> 'collectionMethod'
    or v_run ->> 'collectionMethod' not in ('supervised_manual', 'deterministic_fixture')
    or coalesce(length(trim(v_run ->> 'collectedBy')), 0) < 1
    or jsonb_typeof(p_collection -> 'documents') is distinct from 'array'
    or jsonb_typeof(p_collection -> 'candidates') is distinct from 'array'
    or (v_run ->> 'completedAt')::timestamptz < (v_run ->> 'startedAt')::timestamptz then
    raise exception using errcode = 'P0001', message = 'EVIDENCE_SOURCE_NOT_APPROVED';
  end if;

  if v_run ->> 'status' = 'failed' then
    if jsonb_array_length(p_collection -> 'documents') <> 0
      or jsonb_array_length(p_collection -> 'candidates') <> 0
      or coalesce(length(trim(v_run ->> 'safeErrorCode')), 0) < 1 then
      raise exception using errcode = 'P0001', message = 'EVIDENCE_COLLECTION_FAILURE_INVALID';
    end if;
    return;
  end if;

  if v_run ->> 'status' <> 'completed'
    or v_run ->> 'safeErrorCode' is not null then
    raise exception using errcode = 'P0001', message = 'EVIDENCE_COLLECTION_STATUS_INVALID';
  end if;

  for v_document in
    select value from jsonb_array_elements(p_collection -> 'documents')
  loop
    if v_document ->> 'sourceType' <> v_source.source_type then
      raise exception using errcode = 'P0001', message = 'EVIDENCE_SOURCE_TYPE_MISMATCH';
    end if;

    v_source_url := v_document ->> 'sourceUrl';
    if v_source_url is not null then
      v_source_host := lower(substring(v_source_url from '^https?://([^/:?#]+)'));
      v_source_path := coalesce(
        nullif(substring(v_source_url from '^https?://[^/?#]+([^?#]*)'), ''),
        '/'
      );

      if v_source.domain is null
        or v_source_host is null
        or (
          v_source_host <> v_source.domain and
          right(v_source_host, length(v_source.domain) + 1) <> '.' || v_source.domain
        ) then
        raise exception using errcode = 'P0001', message = 'EVIDENCE_SOURCE_DOMAIN_NOT_ALLOWED';
      end if;

      if jsonb_array_length(v_source.permitted_paths) > 0
        and not exists (
          select 1
          from jsonb_array_elements_text(v_source.permitted_paths) as permitted(path)
          where left(v_source_path, length(permitted.path)) = permitted.path
        ) then
        raise exception using errcode = 'P0001', message = 'EVIDENCE_SOURCE_PATH_NOT_ALLOWED';
      end if;
    end if;

    if v_document ->> 'storageReference' is not null
      and v_source.retention_policy <> 'storage_reference_allowed' then
      raise exception using errcode = 'P0001', message = 'EVIDENCE_RETENTION_NOT_ALLOWED';
    end if;
    if v_document ->> 'shortExcerpt' is not null
      and v_source.retention_policy = 'metadata_only' then
      raise exception using errcode = 'P0001', message = 'EVIDENCE_EXCERPT_NOT_ALLOWED';
    end if;
  end loop;

  for v_candidate in
    select value from jsonb_array_elements(p_collection -> 'candidates')
  loop
    if v_candidate ->> 'status' not in ('pending_verification', 'needs_research')
      or coalesce((v_candidate ->> 'candidateVersion')::integer, 0) <> 1
      or v_candidate ->> 'sourceType' <> v_source.source_type then
      raise exception using errcode = 'P0001', message = 'EVIDENCE_CANDIDATE_INITIAL_STATE_INVALID';
    end if;

    select value into v_candidate_document
    from jsonb_array_elements(p_collection -> 'documents') as document(value)
    where value ->> 'documentId' = v_candidate ->> 'documentId';

    if not found
      or v_candidate_document ->> 'candidateId' <> v_candidate ->> 'id'
      or v_candidate_document ->> 'sourceCustomerId' <> v_candidate ->> 'sourceCustomerId'
      or v_candidate_document ->> 'customerKey' <> v_candidate ->> 'customerKey'
      or v_candidate_document ->> 'accountId' <> v_candidate ->> 'accountId'
      or v_candidate_document ->> 'playbookVersionId' <> v_candidate ->> 'playbookVersionId'
      or v_candidate_document ->> 'sourceType' <> v_candidate ->> 'sourceType'
      or coalesce(v_candidate_document ->> 'sourceUrl', '') <>
        coalesce(v_candidate ->> 'sourceUrl', '')
      or coalesce(v_candidate_document ->> 'sourceIdentifier', '') <>
        coalesce(v_candidate ->> 'sourceIdentifier', '')
      or v_candidate_document ->> 'contentHash' <> v_candidate ->> 'contentHash'
      or v_candidate_document ->> 'observedFact' <> v_candidate ->> 'observedFact'
      or v_candidate_document ->> 'fetchedAt' <> v_candidate ->> 'retrievedAt' then
      raise exception using errcode = 'P0001', message = 'EVIDENCE_CANDIDATE_DOCUMENT_MISMATCH';
    end if;

    if v_candidate ->> 'status' = 'pending_verification' and (
      v_candidate ->> 'freshnessStatus' <> 'current'
      or v_candidate ->> 'duplicateOfCandidateId' is not null
      or v_candidate ->> 'reviewerId' is not null
      or v_candidate ->> 'reviewedAt' is not null
      or v_candidate ->> 'statusReason' is not null
    ) then
      raise exception using errcode = 'P0001', message = 'EVIDENCE_CANDIDATE_INITIAL_STATE_INVALID';
    end if;

    if v_candidate ->> 'status' = 'needs_research' and (
      coalesce(length(trim(v_candidate ->> 'reviewerId')), 0) < 1
      or v_candidate ->> 'reviewedAt' is null
      or coalesce(length(trim(v_candidate ->> 'statusReason')), 0) < 1
      or (
        v_candidate ->> 'freshnessStatus' <> 'stale'
        and v_candidate ->> 'duplicateOfCandidateId' is null
      )
    ) then
      raise exception using errcode = 'P0001', message = 'EVIDENCE_CANDIDATE_INITIAL_STATE_INVALID';
    end if;
  end loop;
end;
$$;

revoke all on function public.validate_evidence_collection_v0(jsonb, text)
  from public, anon, authenticated, service_role;

create or replace function public.record_evidence_collection_v0(
  p_collection jsonb,
  p_payload_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.validate_evidence_collection_v0(p_collection, p_payload_hash);
  return public.record_evidence_collection_v0_unchecked(p_collection, p_payload_hash);
end;
$$;

revoke all on function public.record_evidence_collection_v0(jsonb, text)
  from public, anon, authenticated;
grant execute on function public.record_evidence_collection_v0(jsonb, text)
  to service_role;

comment on function public.import_research_work_result_v0(jsonb, text) is
  'Validated service-role wrapper for the atomic Stage 1 to Stage 2 import.';
comment on function public.import_research_work_result_v0_unchecked(jsonb, text) is
  'Internal transactional import implementation. Direct execution is revoked.';
comment on function public.record_evidence_collection_v0(jsonb, text) is
  'Validated service-role wrapper for supervised collection persistence.';
comment on function public.record_evidence_collection_v0_unchecked(jsonb, text) is
  'Internal transactional collection implementation. Direct execution is revoked.';
