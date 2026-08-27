-- Controlled Stage 1 -> Stage 2 import bridge V0.
-- Development-only and additive. The complete logical import runs inside one RPC
-- transaction. It never creates a human review or final assessment.

alter table public.opportunity_accounts
  add column if not exists source_account_id uuid;

update public.opportunity_accounts
set source_account_id = id
where source_account_id is null;

alter table public.opportunity_accounts
  alter column source_account_id set not null;

create unique index if not exists opportunity_accounts_customer_source_id_unique
  on public.opportunity_accounts(customer_id, source_account_id);

alter table public.opportunities
  add column if not exists source_record_version integer not null default 1,
  add column if not exists source_packet_hash text;

alter table public.opportunities
  add constraint opportunities_source_record_version_check
  check (source_record_version > 0) not valid;

alter table public.opportunities
  validate constraint opportunities_source_record_version_check;

alter table public.opportunities
  add constraint opportunities_source_packet_hash_check
  check (source_packet_hash is null or source_packet_hash ~ '^[a-f0-9]{64}$') not valid;

alter table public.opportunities
  validate constraint opportunities_source_packet_hash_check;

create table if not exists public.opportunity_import_runs (
  id uuid primary key default gen_random_uuid(),
  source_run_id uuid not null,
  source_customer_id uuid not null,
  customer_id uuid,
  customer_key text not null,
  playbook_version_key text not null,
  workflow_version text not null,
  contract_version text not null,
  packet_hash text not null,
  import_status text not null default 'processing',
  imported_by text not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  completion_payload jsonb,
  constraint opportunity_import_runs_customer_fk
    foreign key (customer_id) references public.opportunity_customers(id) on delete restrict,
  constraint opportunity_import_runs_source_run_unique unique (source_run_id),
  constraint opportunity_import_runs_packet_hash_check
    check (packet_hash ~ '^[a-f0-9]{64}$'),
  constraint opportunity_import_runs_status_check
    check (import_status in ('processing', 'imported', 'conflict')),
  constraint opportunity_import_runs_actor_nonempty
    check (length(trim(imported_by)) > 0),
  constraint opportunity_import_runs_completion_check check (
    (import_status = 'processing' and completed_at is null and completion_payload is null) or
    (import_status in ('imported', 'conflict') and completed_at is not null and completion_payload is not null)
  )
);

create table if not exists public.opportunity_import_conflicts (
  id uuid primary key default gen_random_uuid(),
  import_run_id uuid not null,
  opportunity_id uuid,
  conflict_key text not null,
  conflict_type text not null,
  incoming_packet_hash text not null,
  conflict_details jsonb not null default '{}'::jsonb,
  resolution_status text not null default 'pending',
  resolved_by text,
  resolved_at timestamptz,
  resolution_notes text,
  created_at timestamptz not null default now(),
  constraint opportunity_import_conflicts_run_fk
    foreign key (import_run_id) references public.opportunity_import_runs(id) on delete cascade,
  constraint opportunity_import_conflicts_opportunity_fk
    foreign key (opportunity_id) references public.opportunities(id) on delete restrict,
  constraint opportunity_import_conflicts_key_unique unique (conflict_key),
  constraint opportunity_import_conflicts_packet_hash_check
    check (incoming_packet_hash ~ '^[a-f0-9]{64}$'),
  constraint opportunity_import_conflicts_type_check check (conflict_type in (
    'workflow_run_payload_changed',
    'customer_identity_mismatch',
    'playbook_identity_mismatch',
    'account_identity_mismatch',
    'existing_opportunity_requires_resolution',
    'record_identity_mismatch'
  )),
  constraint opportunity_import_conflicts_resolution_check check (
    resolution_status in ('pending', 'resolved_keep_existing', 'resolved_retry_new_run', 'dismissed')
  ),
  constraint opportunity_import_conflicts_resolution_metadata_check check (
    (resolution_status = 'pending' and resolved_by is null and resolved_at is null) or
    (resolution_status <> 'pending' and resolved_by is not null and resolved_at is not null)
  ),
  constraint opportunity_import_conflicts_details_object
    check (jsonb_typeof(conflict_details) = 'object')
);

create table if not exists public.opportunity_import_audit_events (
  id uuid primary key default gen_random_uuid(),
  import_run_id uuid not null,
  event_type text not null,
  actor text not null,
  occurred_at timestamptz not null default now(),
  packet_hash text not null,
  safe_details jsonb not null default '{}'::jsonb,
  constraint opportunity_import_audit_run_fk
    foreign key (import_run_id) references public.opportunity_import_runs(id) on delete cascade,
  constraint opportunity_import_audit_event_check
    check (event_type in ('import_completed', 'import_conflict_recorded')),
  constraint opportunity_import_audit_actor_nonempty check (length(trim(actor)) > 0),
  constraint opportunity_import_audit_packet_hash_check
    check (packet_hash ~ '^[a-f0-9]{64}$'),
  constraint opportunity_import_audit_details_object
    check (jsonb_typeof(safe_details) = 'object'),
  constraint opportunity_import_audit_once
    unique (import_run_id, event_type, packet_hash)
);

create index if not exists opportunity_import_runs_customer_time_idx
  on public.opportunity_import_runs(source_customer_id, started_at desc);
create index if not exists opportunity_import_conflicts_queue_idx
  on public.opportunity_import_conflicts(resolution_status, created_at asc);
create index if not exists opportunity_import_audit_history_idx
  on public.opportunity_import_audit_events(import_run_id, occurred_at asc);

create or replace function public.import_research_work_result_v0(
  p_import jsonb,
  p_packet_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result jsonb := p_import -> 'result';
  v_customer_payload jsonb := p_import -> 'customer';
  v_playbook_payload jsonb := p_import -> 'playbook';
  v_actor text := p_import ->> 'importedBy';
  v_source_run_id uuid;
  v_source_customer_id uuid;
  v_customer_id uuid;
  v_customer public.opportunity_customers%rowtype;
  v_playbook public.opportunity_playbook_versions%rowtype;
  v_existing_import public.opportunity_import_runs%rowtype;
  v_import_id uuid;
  v_result_item jsonb;
  v_account_payload jsonb;
  v_account public.opportunity_accounts%rowtype;
  v_account_by_source uuid;
  v_account_by_domain uuid;
  v_category jsonb;
  v_pattern jsonb;
  v_evidence jsonb;
  v_signal jsonb;
  v_existing_evidence public.opportunity_evidence%rowtype;
  v_canonical_evidence_id uuid;
  v_evidence_id_map jsonb;
  v_new_evidence_ids uuid[];
  v_contradictory_ids uuid[];
  v_opportunity_id uuid;
  v_existing_opportunity_id uuid;
  v_conflict_id uuid;
  v_conflict_type text;
  v_conflict_details jsonb;
  v_conflict_opportunity_id uuid;
  v_response jsonb;
  v_opportunity_ids jsonb := '[]'::jsonb;
  v_conflict_ids jsonb := '[]'::jsonb;
  v_accounts_count integer := 0;
  v_evidence_count integer := 0;
  v_signals_count integer := 0;
  v_opportunities_count integer := 0;
  v_audit_count integer := 0;
  v_latest_observation date;
  v_freshness text;
  v_locator text;
begin
  if p_packet_hash is null or p_packet_hash !~ '^[a-f0-9]{64}$' then
    raise exception using errcode = 'P0001', message = 'IMPORT_PACKET_HASH_INVALID';
  end if;

  begin
    v_source_run_id := (v_result ->> 'runId')::uuid;
    v_source_customer_id := (v_result ->> 'customerId')::uuid;
  exception when others then
    raise exception using errcode = 'P0001', message = 'IMPORT_RECORD_IDENTITY_INVALID';
  end;

  if v_customer_payload ->> 'id' <> v_result ->> 'customerId'
    or v_playbook_payload ->> 'versionKey' <> v_result ->> 'playbookVersionId'
    or coalesce(length(trim(v_actor)), 0) < 2 then
    raise exception using errcode = 'P0001', message = 'IMPORT_RECORD_IDENTITY_INVALID';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('import:' || v_source_run_id::text, 0));

  select * into v_existing_import
  from public.opportunity_import_runs
  where source_run_id = v_source_run_id
  for update;

  if found then
    if v_existing_import.packet_hash = p_packet_hash then
      return v_existing_import.completion_payload || jsonb_build_object('replayed', true);
    end if;

    insert into public.opportunity_import_conflicts (
      import_run_id,
      conflict_key,
      conflict_type,
      incoming_packet_hash,
      conflict_details
    ) values (
      v_existing_import.id,
      'run:' || v_source_run_id::text || ':' || p_packet_hash,
      'workflow_run_payload_changed',
      p_packet_hash,
      jsonb_build_object(
        'sourceRunId', v_source_run_id,
        'storedPacketHash', v_existing_import.packet_hash,
        'incomingPacketHash', p_packet_hash,
        'workflowVersion', v_result ->> 'workflowVersion',
        'contractVersion', v_result ->> 'contractVersion',
        'playbookVersion', v_result ->> 'playbookVersionId'
      )
    )
    on conflict (conflict_key) do update
      set conflict_key = excluded.conflict_key
    returning id into v_conflict_id;

    insert into public.opportunity_import_audit_events (
      import_run_id, event_type, actor, packet_hash, safe_details
    ) values (
      v_existing_import.id,
      'import_conflict_recorded',
      v_actor,
      p_packet_hash,
      jsonb_build_object('conflictId', v_conflict_id, 'conflictType', 'workflow_run_payload_changed')
    ) on conflict do nothing;

    return jsonb_build_object(
      'importId', v_existing_import.id,
      'sourceRunId', v_source_run_id,
      'status', 'conflict',
      'replayed', false,
      'packetHash', p_packet_hash,
      'opportunityIds', '[]'::jsonb,
      'conflictIds', jsonb_build_array(v_conflict_id),
      'counts', jsonb_build_object(
        'customers', 0, 'playbooks', 0, 'accounts', 0, 'evidence', 0,
        'signals', 0, 'opportunities', 0, 'workflowRuns', 0, 'auditEvents', 1
      )
    );
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(
      'customer:' || v_source_customer_id::text || ':' || (v_customer_payload ->> 'key'),
      0
    )
  );

  insert into public.opportunity_import_runs (
    source_run_id,
    source_customer_id,
    customer_key,
    playbook_version_key,
    workflow_version,
    contract_version,
    packet_hash,
    imported_by
  ) values (
    v_source_run_id,
    v_source_customer_id,
    v_customer_payload ->> 'key',
    v_playbook_payload ->> 'versionKey',
    v_result ->> 'workflowVersion',
    v_result ->> 'contractVersion',
    p_packet_hash,
    v_actor
  ) returning id into v_import_id;

  select count(*)
  into strict v_accounts_count
  from public.opportunity_customers
  where id = v_source_customer_id
     or customer_key = v_customer_payload ->> 'key';

  if v_accounts_count > 1 then
    v_conflict_type := 'customer_identity_mismatch';
    v_conflict_details := jsonb_build_object(
      'sourceCustomerId', v_source_customer_id,
      'customerKey', v_customer_payload ->> 'key'
    );
  elsif v_accounts_count = 1 then
    select * into strict v_customer
    from public.opportunity_customers
    where id = v_source_customer_id
       or customer_key = v_customer_payload ->> 'key';
    v_customer_id := v_customer.id;

    if v_customer.id <> v_source_customer_id
      or v_customer.customer_key <> v_customer_payload ->> 'key'
      or v_customer.is_fictional <> coalesce((v_customer_payload ->> 'fictional')::boolean, false) then
      v_conflict_type := 'customer_identity_mismatch';
      v_conflict_details := jsonb_build_object(
        'sourceCustomerId', v_source_customer_id,
        'customerKey', v_customer_payload ->> 'key'
      );
    end if;
  end if;

  if v_conflict_type is null and v_customer_id is not null then
    select * into v_playbook
    from public.opportunity_playbook_versions
    where customer_id = v_customer_id
      and version_key = v_playbook_payload ->> 'versionKey';

    if found and (
      v_playbook.workflow_version <> v_result ->> 'workflowVersion'
      or v_playbook.contract_version <> v_result ->> 'contractVersion'
    ) then
      v_conflict_type := 'playbook_identity_mismatch';
      v_conflict_details := jsonb_build_object(
        'playbookVersion', v_playbook_payload ->> 'versionKey',
        'workflowVersion', v_result ->> 'workflowVersion',
        'contractVersion', v_result ->> 'contractVersion'
      );
    end if;
  end if;

  if v_conflict_type is null and exists (
    select 1 from public.opportunity_workflow_runs where id = v_source_run_id
  ) then
    v_conflict_type := 'record_identity_mismatch';
    v_conflict_details := jsonb_build_object(
      'recordType', 'workflow_run',
      'sourceRunId', v_source_run_id
    );
  end if;

  if v_conflict_type is null then
    for v_result_item in
      select value from jsonb_array_elements(v_result -> 'results')
    loop
      v_account_payload := v_result_item -> 'account';
      v_category := v_result_item -> 'categoryVerification';
      v_pattern := v_result_item -> 'opportunityPatternDraft';

      if v_customer_id is not null then
        select id into v_account_by_source
        from public.opportunity_accounts
        where customer_id = v_customer_id
          and source_account_id = (v_account_payload ->> 'accountId')::uuid;

        select id into v_account_by_domain
        from public.opportunity_accounts
        where customer_id = v_customer_id
          and canonical_domain = v_account_payload ->> 'canonicalDomain';

        if v_account_by_source is not null
          and v_account_by_domain is not null
          and v_account_by_source <> v_account_by_domain then
          v_conflict_type := 'account_identity_mismatch';
          v_conflict_details := jsonb_build_object(
            'sourceAccountId', v_account_payload ->> 'accountId',
            'canonicalDomain', v_account_payload ->> 'canonicalDomain'
          );
          exit;
        end if;

        if coalesce(v_account_by_source, v_account_by_domain) is not null then
          select * into strict v_account
          from public.opportunity_accounts
          where id = coalesce(v_account_by_source, v_account_by_domain);

          if v_account.source_account_id <> (v_account_payload ->> 'accountId')::uuid
            or v_account.canonical_domain <> v_account_payload ->> 'canonicalDomain'
            or v_account.canonical_name <> v_account_payload ->> 'canonicalName'
            or v_account.country_code <> v_account_payload ->> 'countryCode'
            or v_account.proposed_category <> v_account_payload ->> 'proposedCategory'
            or v_account.category_verification_status <> v_category ->> 'status'
            or v_account.category_verification_rationale <> v_category ->> 'rationale' then
            v_conflict_type := 'account_identity_mismatch';
            v_conflict_details := jsonb_build_object(
              'sourceAccountId', v_account_payload ->> 'accountId',
              'canonicalDomain', v_account_payload ->> 'canonicalDomain'
            );
            exit;
          end if;

          if v_playbook.id is not null then
            select id into v_existing_opportunity_id
            from public.opportunities
            where account_id = v_account.id
              and playbook_version_id = v_playbook.id
            order by created_at desc
            limit 1;

            if found then
              v_conflict_type := 'existing_opportunity_requires_resolution';
              v_conflict_opportunity_id := v_existing_opportunity_id;
              v_conflict_details := jsonb_build_object(
                'sourceAccountId', v_account_payload ->> 'accountId',
                'canonicalDomain', v_account_payload ->> 'canonicalDomain',
                'incomingRecordVersion', v_result_item ->> 'recordVersion',
                'existingOpportunityId', v_existing_opportunity_id
              );
              exit;
            end if;
          end if;
        end if;
      end if;

      v_opportunity_id := (v_pattern ->> 'patternId')::uuid;
      if exists (select 1 from public.opportunities where id = v_opportunity_id) then
        v_conflict_type := 'record_identity_mismatch';
        v_conflict_details := jsonb_build_object(
          'recordType', 'opportunity',
          'recordId', v_opportunity_id
        );
        exit;
      end if;

      for v_evidence in
        select value from jsonb_array_elements(v_result_item -> 'evidence')
      loop
        select * into v_existing_evidence
        from public.opportunity_evidence
        where id = (v_evidence ->> 'evidenceId')::uuid;

        if found and (
          v_existing_evidence.account_id <>
            coalesce(v_account_by_source, v_account_by_domain, (v_account_payload ->> 'accountId')::uuid)
          or
          v_existing_evidence.content_hash <> v_evidence ->> 'contentHash'
          or v_existing_evidence.observed_at <> (v_evidence ->> 'observedAt')::date
          or coalesce(v_existing_evidence.source_url, '') <> coalesce(v_evidence ->> 'sourceUrl', '')
          or coalesce(v_existing_evidence.source_identifier, '') <> coalesce(v_evidence ->> 'sourceIdentifier', '')
        ) then
          v_conflict_type := 'record_identity_mismatch';
          v_conflict_details := jsonb_build_object(
            'recordType', 'evidence',
            'recordId', v_evidence ->> 'evidenceId'
          );
          exit;
        end if;
      end loop;
      exit when v_conflict_type is not null;

      for v_signal in
        select value from jsonb_array_elements(v_result_item -> 'signalNominations')
      loop
        if exists (
          select 1 from public.opportunity_signals
          where id = (v_signal ->> 'signalId')::uuid
        ) then
          v_conflict_type := 'record_identity_mismatch';
          v_conflict_details := jsonb_build_object(
            'recordType', 'signal',
            'recordId', v_signal ->> 'signalId'
          );
          exit;
        end if;
      end loop;
      exit when v_conflict_type is not null;
    end loop;
  end if;

  if v_conflict_type is not null then
    insert into public.opportunity_import_conflicts (
      import_run_id,
      opportunity_id,
      conflict_key,
      conflict_type,
      incoming_packet_hash,
      conflict_details
    ) values (
      v_import_id,
      v_conflict_opportunity_id,
      'import:' || v_import_id::text || ':' || p_packet_hash || ':' || v_conflict_type,
      v_conflict_type,
      p_packet_hash,
      coalesce(v_conflict_details, '{}'::jsonb)
    ) returning id into v_conflict_id;

    v_conflict_ids := jsonb_build_array(v_conflict_id);
    v_response := jsonb_build_object(
      'importId', v_import_id,
      'sourceRunId', v_source_run_id,
      'status', 'conflict',
      'replayed', false,
      'packetHash', p_packet_hash,
      'opportunityIds', '[]'::jsonb,
      'conflictIds', v_conflict_ids,
      'counts', jsonb_build_object(
        'customers', 0, 'playbooks', 0, 'accounts', 0, 'evidence', 0,
        'signals', 0, 'opportunities', 0, 'workflowRuns', 0, 'auditEvents', 1
      )
    );

    update public.opportunity_import_runs
    set import_status = 'conflict', completed_at = now(), completion_payload = v_response
    where id = v_import_id;

    insert into public.opportunity_import_audit_events (
      import_run_id, event_type, actor, packet_hash, safe_details
    ) values (
      v_import_id,
      'import_conflict_recorded',
      v_actor,
      p_packet_hash,
      jsonb_build_object('conflictId', v_conflict_id, 'conflictType', v_conflict_type)
    );

    return v_response;
  end if;

  insert into public.opportunity_customers (
    id, customer_key, display_name, is_fictional
  ) values (
    v_source_customer_id,
    v_customer_payload ->> 'key',
    v_customer_payload ->> 'displayName',
    coalesce((v_customer_payload ->> 'fictional')::boolean, false)
  )
  on conflict (id) do update
    set display_name = excluded.display_name, updated_at = now()
  returning * into v_customer;
  v_customer_id := v_customer.id;

  select * into v_playbook
  from public.opportunity_playbook_versions
  where customer_id = v_customer_id
    and version_key = v_playbook_payload ->> 'versionKey';

  if not found then
    insert into public.opportunity_playbook_versions (
      customer_id, version_key, name, workflow_version, contract_version
    ) values (
      v_customer_id,
      v_playbook_payload ->> 'versionKey',
      v_playbook_payload ->> 'name',
      v_result ->> 'workflowVersion',
      v_result ->> 'contractVersion'
    ) returning * into v_playbook;
  end if;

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
    v_source_run_id,
    v_customer_id,
    v_playbook.id,
    v_result ->> 'workflowVersion',
    v_result ->> 'contractVersion',
    'completed',
    (v_result -> 'executionMetrics' ->> 'startedAt')::timestamptz,
    (v_result -> 'executionMetrics' ->> 'completedAt')::timestamptz,
    (v_result -> 'executionMetrics' ->> 'durationMs')::integer,
    (v_result -> 'executionMetrics' ->> 'sourceRequests')::integer,
    (v_result -> 'executionMetrics' ->> 'retryCount')::integer,
    (v_result -> 'executionMetrics' ->> 'estimatedVariableCostIdr')::numeric,
    (v_result -> 'executionMetrics' ->> 'estimatedLlmCostIdr')::numeric
  );

  v_accounts_count := 0;
  for v_result_item in
    select value from jsonb_array_elements(v_result -> 'results')
  loop
    v_account_payload := v_result_item -> 'account';
    v_category := v_result_item -> 'categoryVerification';
    v_pattern := v_result_item -> 'opportunityPatternDraft';
    v_opportunity_id := (v_pattern ->> 'patternId')::uuid;

    select * into v_account
    from public.opportunity_accounts
    where customer_id = v_customer_id
      and source_account_id = (v_account_payload ->> 'accountId')::uuid;

    if not found then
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
        (v_account_payload ->> 'accountId')::uuid,
        (v_account_payload ->> 'accountId')::uuid,
        v_customer_id,
        v_account_payload ->> 'canonicalName',
        v_account_payload ->> 'canonicalDomain',
        v_account_payload ->> 'countryCode',
        v_account_payload ->> 'proposedCategory',
        v_category ->> 'status',
        v_category ->> 'rationale'
      ) returning * into v_account;
    end if;
    v_accounts_count := v_accounts_count + 1;

    v_evidence_id_map := '{}'::jsonb;
    v_new_evidence_ids := '{}'::uuid[];

    for v_evidence in
      select value from jsonb_array_elements(v_result_item -> 'evidence')
    loop
      v_locator := coalesce(
        v_evidence ->> 'sourceUrl',
        'identifier:' || (v_evidence ->> 'sourceIdentifier')
      );

      select * into v_existing_evidence
      from public.opportunity_evidence
      where account_id = v_account.id
        and coalesce(source_url, 'identifier:' || source_identifier) = v_locator
        and observed_at = (v_evidence ->> 'observedAt')::date
        and content_hash = v_evidence ->> 'contentHash'
      order by created_at asc
      limit 1;

      if found then
        v_canonical_evidence_id := v_existing_evidence.id;
      else
        v_canonical_evidence_id := (v_evidence ->> 'evidenceId')::uuid;
        insert into public.opportunity_evidence (
          id,
          account_id,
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
          verification_status,
          freshness_status,
          limitations,
          contradictory_evidence_ids,
          content_hash,
          reviewer_id,
          reviewed_at
        ) values (
          v_canonical_evidence_id,
          v_account.id,
          v_evidence ->> 'observedFact',
          v_evidence ->> 'sourceUrl',
          v_evidence ->> 'sourceIdentifier',
          v_evidence ->> 'sourceType',
          (v_evidence ->> 'publishedAt')::date,
          (v_evidence ->> 'observedAt')::date,
          (v_evidence ->> 'retrievedAt')::timestamptz,
          v_evidence ->> 'excerpt',
          v_evidence ->> 'extractionMethod',
          v_evidence ->> 'extractionVersion',
          v_evidence ->> 'verificationStatus',
          v_evidence ->> 'freshnessStatus',
          coalesce(v_evidence -> 'limitations', '[]'::jsonb),
          '{}'::uuid[],
          v_evidence ->> 'contentHash',
          v_evidence ->> 'reviewerId',
          (v_evidence ->> 'reviewedAt')::timestamptz
        );
        v_new_evidence_ids := array_append(v_new_evidence_ids, v_canonical_evidence_id);
        v_evidence_count := v_evidence_count + 1;
      end if;

      v_evidence_id_map := v_evidence_id_map || jsonb_build_object(
        v_evidence ->> 'evidenceId',
        v_canonical_evidence_id::text
      );
    end loop;

    for v_evidence in
      select value from jsonb_array_elements(v_result_item -> 'evidence')
    loop
      v_canonical_evidence_id := (v_evidence_id_map ->> (v_evidence ->> 'evidenceId'))::uuid;
      if v_canonical_evidence_id = any(v_new_evidence_ids) then
        select coalesce(array_agg((v_evidence_id_map ->> contradiction_id)::uuid), '{}'::uuid[])
        into v_contradictory_ids
        from jsonb_array_elements_text(
          coalesce(v_evidence -> 'contradictoryEvidenceIds', '[]'::jsonb)
        ) as contradiction(contradiction_id);

        update public.opportunity_evidence
        set contradictory_evidence_ids = v_contradictory_ids, updated_at = now()
        where id = v_canonical_evidence_id;
      end if;
    end loop;

    select
      max((item ->> 'observedAt')::date),
      case
        when bool_or(item ->> 'freshnessStatus' = 'stale') then 'stale'
        when bool_and(item ->> 'freshnessStatus' = 'current') then 'current'
        else 'unknown'
      end
    into v_latest_observation, v_freshness
    from jsonb_array_elements(v_result_item -> 'evidence') as evidence_item(item);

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
      lifecycle_status,
      review_status,
      commercial_potential,
      evidence_confidence,
      recommended_action,
      evidence_freshness_status,
      latest_observation_at,
      human_review_required,
      record_version,
      source_record_version,
      source_packet_hash
    ) values (
      v_opportunity_id,
      v_account.id,
      v_playbook.id,
      v_source_run_id,
      v_pattern ->> 'relevantService',
      v_pattern ->> 'hypothesis',
      v_pattern -> 'unknowns',
      v_pattern -> 'potentialDisqualifiers',
      v_pattern -> 'alternativeExplanations',
      v_pattern -> 'verifyNext',
      '[]'::jsonb,
      'human_review',
      'unreviewed',
      'unassessed',
      'unassessed',
      'unassessed',
      v_freshness,
      v_latest_observation,
      true,
      1,
      (v_result_item ->> 'recordVersion')::integer,
      p_packet_hash
    );

    for v_canonical_evidence_id in
      select (v_evidence_id_map ->> evidence_id)::uuid
      from jsonb_array_elements_text(v_category -> 'evidenceIds') as category_evidence(evidence_id)
    loop
      insert into public.opportunity_evidence_links (
        opportunity_id, evidence_id, relationship_type
      ) values (v_opportunity_id, v_canonical_evidence_id, 'category')
      on conflict do nothing;
    end loop;

    for v_canonical_evidence_id in
      select (v_evidence_id_map ->> evidence_id)::uuid
      from jsonb_array_elements_text(v_pattern -> 'supportingEvidenceIds') as supporting(evidence_id)
    loop
      insert into public.opportunity_evidence_links (
        opportunity_id, evidence_id, relationship_type
      ) values (v_opportunity_id, v_canonical_evidence_id, 'supporting')
      on conflict do nothing;
    end loop;

    for v_canonical_evidence_id in
      select (v_evidence_id_map ->> evidence_id)::uuid
      from jsonb_array_elements_text(v_pattern -> 'conflictingEvidenceIds') as conflicting(evidence_id)
    loop
      insert into public.opportunity_evidence_links (
        opportunity_id, evidence_id, relationship_type
      ) values (v_opportunity_id, v_canonical_evidence_id, 'conflicting')
      on conflict do nothing;
    end loop;

    for v_signal in
      select value from jsonb_array_elements(v_result_item -> 'signalNominations')
    loop
      insert into public.opportunity_signals (
        id,
        opportunity_id,
        playbook_version_id,
        definition_key,
        label,
        rationale,
        nomination_status
      ) values (
        (v_signal ->> 'signalId')::uuid,
        v_opportunity_id,
        v_playbook.id,
        v_signal ->> 'definitionKey',
        v_signal ->> 'label',
        v_signal ->> 'rationale',
        'draft'
      );
      v_signals_count := v_signals_count + 1;

      for v_canonical_evidence_id in
        select (v_evidence_id_map ->> evidence_id)::uuid
        from jsonb_array_elements_text(v_signal -> 'evidenceIds') as signal_evidence(evidence_id)
      loop
        insert into public.opportunity_signal_evidence (signal_id, evidence_id)
        values ((v_signal ->> 'signalId')::uuid, v_canonical_evidence_id);
      end loop;
    end loop;

    insert into public.opportunity_audit_events (
      opportunity_id,
      review_id,
      event_type,
      actor,
      record_version,
      previous_value,
      new_value,
      decision_rationale
    ) values (
      v_opportunity_id,
      null,
      'opportunity_imported',
      v_actor,
      1,
      null,
      jsonb_build_object(
        'lifecycleStatus', 'human_review',
        'reviewStatus', 'unreviewed',
        'commercialPotential', 'unassessed',
        'evidenceConfidence', 'unassessed',
        'recommendedAction', 'unassessed',
        'humanReviewRequired', true,
        'sourceRunId', v_source_run_id,
        'sourceRecordVersion', (v_result_item ->> 'recordVersion')::integer,
        'packetHash', p_packet_hash
      ),
      null
    );
    v_audit_count := v_audit_count + 1;
    v_opportunities_count := v_opportunities_count + 1;
    v_opportunity_ids := v_opportunity_ids || jsonb_build_array(v_opportunity_id);
  end loop;

  v_response := jsonb_build_object(
    'importId', v_import_id,
    'sourceRunId', v_source_run_id,
    'status', 'imported',
    'replayed', false,
    'packetHash', p_packet_hash,
    'opportunityIds', v_opportunity_ids,
    'conflictIds', '[]'::jsonb,
    'counts', jsonb_build_object(
      'customers', 1,
      'playbooks', 1,
      'accounts', v_accounts_count,
      'evidence', v_evidence_count,
      'signals', v_signals_count,
      'opportunities', v_opportunities_count,
      'workflowRuns', 1,
      'auditEvents', v_audit_count + 1
    )
  );

  update public.opportunity_import_runs
  set
    customer_id = v_customer_id,
    import_status = 'imported',
    completed_at = now(),
    completion_payload = v_response
  where id = v_import_id;

  insert into public.opportunity_import_audit_events (
    import_run_id, event_type, actor, packet_hash, safe_details
  ) values (
    v_import_id,
    'import_completed',
    v_actor,
    p_packet_hash,
    jsonb_build_object(
      'opportunityCount', v_opportunities_count,
      'evidenceCreated', v_evidence_count,
      'signalCount', v_signals_count
    )
  );

  return v_response;
end;
$$;

revoke all on function public.import_research_work_result_v0(jsonb, text) from public;
revoke all on function public.import_research_work_result_v0(jsonb, text) from anon;
revoke all on function public.import_research_work_result_v0(jsonb, text) from authenticated;
grant execute on function public.import_research_work_result_v0(jsonb, text) to service_role;

alter table public.opportunity_import_runs enable row level security;
alter table public.opportunity_import_conflicts enable row level security;
alter table public.opportunity_import_audit_events enable row level security;

comment on table public.opportunity_import_runs is
  'Durable Stage 1 import identity, packet hash, cost boundary, and completion result.';
comment on table public.opportunity_import_conflicts is
  'Pending human-resolution queue for changed packets and ambiguous Stage 2 record identity.';
comment on function public.import_research_work_result_v0(jsonb, text) is
  'Server-only atomic Stage 1 to Stage 2 import. It cannot create a human review or final assessment.';

-- Intentionally no public RLS policies. The RPC is executable only by service_role.
