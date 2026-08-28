-- Read-only catalog verification for Controlled Evidence Intake and Import V0.

do $$
declare
  expected_tables constant text[] := array[
    'opportunity_import_runs',
    'opportunity_import_conflicts',
    'opportunity_import_audit_events',
    'evidence_source_registry',
    'evidence_collection_runs',
    'evidence_raw_document_metadata',
    'evidence_candidates',
    'evidence_candidate_reviews',
    'evidence_intake_audit_events'
  ];
  expected_indexes constant text[] := array[
    'opportunity_accounts_customer_source_id_unique',
    'opportunity_import_runs_customer_time_idx',
    'opportunity_import_conflicts_queue_idx',
    'opportunity_import_audit_history_idx',
    'evidence_raw_documents_canonical_unique',
    'evidence_candidates_canonical_unique',
    'evidence_candidates_verification_queue_idx',
    'evidence_candidates_duplicate_idx',
    'evidence_collection_runs_source_time_idx',
    'evidence_intake_audit_history_idx',
    'evidence_candidate_reviews_history_idx'
  ];
  missing_names text[];
begin
  select array_agg(expected_name order by expected_name)
  into missing_names
  from unnest(expected_tables) expected_name
  where to_regclass('public.' || expected_name) is null;

  if missing_names is not null then
    raise exception 'Missing controlled evidence tables: %', missing_names;
  end if;

  if exists (
    select 1
    from pg_class relation
    join pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relname = any(expected_tables)
      and not relation.relrowsecurity
  ) then
    raise exception 'One or more controlled evidence tables do not have RLS enabled';
  end if;

  if exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = any(expected_tables)
  ) then
    raise exception 'Controlled evidence tables must not define public RLS policies';
  end if;

  select array_agg(expected_name order by expected_name)
  into missing_names
  from unnest(expected_indexes) expected_name
  where not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = expected_name
  );

  if missing_names is not null then
    raise exception 'Missing controlled evidence indexes: %', missing_names;
  end if;

  if not exists (
    select 1
    from pg_trigger trigger_record
    join pg_class relation on relation.oid = trigger_record.tgrelid
    join pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relname = 'evidence_candidate_reviews'
      and trigger_record.tgname = 'evidence_candidate_reviews_apply_v0'
      and trigger_record.tgenabled = 'O'
      and not trigger_record.tgisinternal
  ) then
    raise exception 'Evidence candidate review trigger is missing or disabled';
  end if;

  if not exists (
    select 1
    from pg_proc function_record
    join pg_namespace namespace on namespace.oid = function_record.pronamespace
    where namespace.nspname = 'public'
      and function_record.proname = 'import_research_work_result_v0'
      and function_record.prosecdef
      and exists (
        select 1 from unnest(function_record.proconfig) as config(value)
        where value like 'search_path=%' and value not like '%public%'
      )
  ) or not exists (
    select 1
    from pg_proc function_record
    join pg_namespace namespace on namespace.oid = function_record.pronamespace
    where namespace.nspname = 'public'
      and function_record.proname = 'record_evidence_collection_v0'
      and function_record.prosecdef
      and exists (
        select 1 from unnest(function_record.proconfig) as config(value)
        where value like 'search_path=%' and value not like '%public%'
      )
  ) or not exists (
    select 1
    from pg_proc function_record
    join pg_namespace namespace on namespace.oid = function_record.pronamespace
    where namespace.nspname = 'public'
      and function_record.proname = 'apply_evidence_candidate_review_v0'
      and function_record.prosecdef
      and exists (
        select 1 from unnest(function_record.proconfig) as config(value)
        where value like 'search_path=%' and value not like '%public%'
      )
  ) then
    raise exception 'Controlled evidence function security boundary is incomplete';
  end if;

  if has_function_privilege(
    'anon', 'public.import_research_work_result_v0(jsonb,text)', 'execute'
  ) or has_function_privilege(
    'authenticated', 'public.import_research_work_result_v0(jsonb,text)', 'execute'
  ) or has_function_privilege(
    'anon', 'public.record_evidence_collection_v0(jsonb,text)', 'execute'
  ) or has_function_privilege(
    'authenticated', 'public.record_evidence_collection_v0(jsonb,text)', 'execute'
  ) then
    raise exception 'Browser roles can execute a controlled evidence RPC';
  end if;

  if not has_function_privilege(
    'service_role', 'public.import_research_work_result_v0(jsonb,text)', 'execute'
  ) or not has_function_privilege(
    'service_role', 'public.record_evidence_collection_v0(jsonb,text)', 'execute'
  ) then
    raise exception 'Service role is missing a controlled evidence RPC grant';
  end if;

  if has_function_privilege(
    'service_role', 'public.import_research_work_result_v0_unchecked(jsonb,text)', 'execute'
  ) or has_function_privilege(
    'service_role', 'public.record_evidence_collection_v0_unchecked(jsonb,text)', 'execute'
  ) then
    raise exception 'Service role can bypass a controlled evidence validator';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'evidence_raw_document_metadata'
      and column_name in ('raw_body', 'raw_content', 'raw_html', 'page_body', 'page_content', 'page_html')
  ) then
    raise exception 'Raw document body storage is present unexpectedly';
  end if;
end;
$$;

select jsonb_build_object(
  'controlledEvidenceTables', (
    select count(*)
    from pg_class relation
    join pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relname = any(array[
        'opportunity_import_runs', 'opportunity_import_conflicts',
        'opportunity_import_audit_events', 'evidence_source_registry',
        'evidence_collection_runs', 'evidence_raw_document_metadata',
        'evidence_candidates', 'evidence_candidate_reviews',
        'evidence_intake_audit_events'
      ])
  ),
  'publicPolicyCount', (
    select count(*) from pg_policies
    where schemaname = 'public'
      and tablename = any(array[
        'opportunity_import_runs', 'opportunity_import_conflicts',
        'opportunity_import_audit_events', 'evidence_source_registry',
        'evidence_collection_runs', 'evidence_raw_document_metadata',
        'evidence_candidates', 'evidence_candidate_reviews',
        'evidence_intake_audit_events'
      ])
  ),
  'rawBodyColumnCount', (
    select count(*) from information_schema.columns
    where table_schema = 'public'
      and table_name = 'evidence_raw_document_metadata'
      and column_name in ('raw_body', 'raw_content', 'raw_html', 'page_body', 'page_content', 'page_html')
  )
) as controlled_evidence_catalog;
