-- Read-only catalog verification for Stage 2 Opportunity Review Workspace V0.

do $$
declare
  expected_tables constant text[] := array[
    'opportunity_customers',
    'opportunity_playbook_versions',
    'opportunity_accounts',
    'opportunity_workflow_runs',
    'opportunity_evidence',
    'opportunities',
    'opportunity_evidence_links',
    'opportunity_signals',
    'opportunity_signal_evidence',
    'opportunity_reviews',
    'opportunity_audit_events'
  ];
  expected_indexes constant text[] := array[
    'opportunity_accounts_customer_idx',
    'opportunity_workflow_runs_playbook_idx',
    'opportunity_evidence_account_observed_idx',
    'opportunity_evidence_dedup_idx',
    'opportunities_queue_idx',
    'opportunities_assessment_idx',
    'opportunity_reviews_history_idx',
    'opportunity_audit_history_idx'
  ];
  expected_safety_constraints constant text[] := array[
    'opportunities_low_confidence_contact_check',
    'opportunity_reviews_low_confidence_contact_check',
    'opportunity_reviews_rejection_reason_check',
    'opportunity_reviews_postponement_condition_check',
    'opportunity_reviews_version_check',
    'opportunity_reviews_version_unique'
  ];
  missing_names text[];
begin
  select array_agg(expected_name order by expected_name)
  into missing_names
  from unnest(expected_tables) expected_name
  where to_regclass('public.' || expected_name) is null;

  if missing_names is not null then
    raise exception 'Missing Stage 2 tables: %', missing_names;
  end if;

  if exists (
    select 1
    from pg_class relation
    join pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relname = any(expected_tables)
      and not relation.relrowsecurity
  ) then
    raise exception 'One or more Stage 2 tables do not have RLS enabled';
  end if;

  if exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = any(expected_tables)
  ) then
    raise exception 'Stage 2 must not define public RLS policies';
  end if;

  select array_agg(expected_name order by expected_name)
  into missing_names
  from unnest(expected_indexes) expected_name
  where not exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and indexname = expected_name
  );

  if missing_names is not null then
    raise exception 'Missing Stage 2 indexes: %', missing_names;
  end if;

  select array_agg(expected_name order by expected_name)
  into missing_names
  from unnest(expected_safety_constraints) expected_name
  where not exists (
    select 1
    from pg_constraint constraint_record
    join pg_class relation on relation.oid = constraint_record.conrelid
    join pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relname = any(expected_tables)
      and constraint_record.conname = expected_name
  );

  if missing_names is not null then
    raise exception 'Missing Stage 2 safety constraints: %', missing_names;
  end if;

  if not exists (
    select 1
    from pg_trigger trigger_record
    join pg_class relation on relation.oid = trigger_record.tgrelid
    join pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relname = 'opportunity_reviews'
      and trigger_record.tgname = 'opportunity_reviews_apply_v0'
      and not trigger_record.tgisinternal
      and trigger_record.tgenabled = 'O'
  ) then
    raise exception 'Stage 2 review trigger is missing or disabled';
  end if;

  if not exists (
    select 1
    from pg_proc function_record
    join pg_namespace namespace on namespace.oid = function_record.pronamespace
    where namespace.nspname = 'public'
      and function_record.proname = 'apply_opportunity_review_v0'
      and function_record.prosecdef
      and exists (
        select 1 from unnest(function_record.proconfig) as config(value)
        where value like 'search_path=%' and value not like '%public%'
      )
      and pg_get_functiondef(function_record.oid) like '%errcode = ''P0001''%'
  ) then
    raise exception 'Stage 2 review function security boundary is missing';
  end if;

  if (
    select count(*)
    from pg_constraint constraint_record
    join pg_class relation on relation.oid = constraint_record.conrelid
    join pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relname = any(expected_tables)
      and constraint_record.contype = 'f'
  ) < 15 then
    raise exception 'Stage 2 foreign-key set is incomplete';
  end if;
end;
$$;

select jsonb_build_object(
  'tables', (
    select jsonb_agg(
      jsonb_build_object(
        'name', relation.relname,
        'rlsEnabled', relation.relrowsecurity,
        'forceRls', relation.relforcerowsecurity
      ) order by relation.relname
    )
    from pg_class relation
    join pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relname = any(array[
        'opportunity_customers', 'opportunity_playbook_versions',
        'opportunity_accounts', 'opportunity_workflow_runs',
        'opportunity_evidence', 'opportunities',
        'opportunity_evidence_links', 'opportunity_signals',
        'opportunity_signal_evidence', 'opportunity_reviews',
        'opportunity_audit_events'
      ])
  ),
  'indexes', (
    select jsonb_agg(indexname order by indexname)
    from pg_indexes
    where schemaname = 'public'
      and tablename like 'opportunit%'
  ),
  'foreignKeys', (
    select jsonb_agg(
      jsonb_build_object(
        'name', constraint_record.conname,
        'table', relation.relname,
        'definition', pg_get_constraintdef(constraint_record.oid)
      ) order by relation.relname, constraint_record.conname
    )
    from pg_constraint constraint_record
    join pg_class relation on relation.oid = constraint_record.conrelid
    join pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relname like 'opportunit%'
      and constraint_record.contype = 'f'
  ),
  'constraintNames', (
    select jsonb_agg(constraint_record.conname order by constraint_record.conname)
    from pg_constraint constraint_record
    join pg_class relation on relation.oid = constraint_record.conrelid
    join pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relname like 'opportunit%'
  ),
  'triggers', (
    select jsonb_agg(
      jsonb_build_object(
        'name', trigger_record.tgname,
        'enabled', trigger_record.tgenabled,
        'definition', pg_get_triggerdef(trigger_record.oid)
      ) order by trigger_record.tgname
    )
    from pg_trigger trigger_record
    join pg_class relation on relation.oid = trigger_record.tgrelid
    join pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relname = 'opportunity_reviews'
      and not trigger_record.tgisinternal
  ),
  'functions', (
    select jsonb_agg(
      jsonb_build_object(
        'name', function_record.proname,
        'securityDefiner', function_record.prosecdef,
        'configuration', function_record.proconfig,
        'usesNonRetryConflictState',
          pg_get_functiondef(function_record.oid) like '%errcode = ''P0001''%'
      ) order by function_record.proname
    )
    from pg_proc function_record
    join pg_namespace namespace on namespace.oid = function_record.pronamespace
    where namespace.nspname = 'public'
      and function_record.proname = 'apply_opportunity_review_v0'
  ),
  'policyCount', (
    select count(*)
    from pg_policies
    where schemaname = 'public'
      and tablename like 'opportunit%'
  )
) as stage2_catalog;
