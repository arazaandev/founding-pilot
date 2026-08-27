-- Stage 2 persistence verification fix.
-- SQLSTATE 40001 asks PostgREST/PostgreSQL clients to retry the transaction and
-- causes a stale expected version to loop instead of returning a conflict.
-- P0001 preserves the explicit domain message without retry semantics.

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
      errcode = 'P0001',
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

comment on function public.apply_opportunity_review_v0() is
  'Atomically applies Stage 2 human reviews. Stale versions use non-retry SQLSTATE P0001.';
