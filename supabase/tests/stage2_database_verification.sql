-- Transactional database-behaviour verification for the synthetic Harborline record.
-- The outer rollback leaves the seeded record at version 1 with no human reviews.

begin;

do $$
declare
  opportunity_record public.opportunities%rowtype;
begin
  select *
  into strict opportunity_record
  from public.opportunities
  where id = '50000000-0000-4000-8000-000000000001'
  for update;

  if opportunity_record.record_version <> 1
    or opportunity_record.review_status <> 'unreviewed'
    or not opportunity_record.human_review_required then
    raise exception 'Harborline seed is not in the expected version-1 review state';
  end if;

  if exists (
    select 1 from public.opportunity_reviews
    where opportunity_id = opportunity_record.id
  ) then
    raise exception 'Harborline seed unexpectedly contains human reviews';
  end if;
end;
$$;

insert into public.opportunity_reviews (
  opportunity_id,
  reviewer,
  decision,
  decision_rationale,
  commercial_potential,
  evidence_confidence,
  recommended_action,
  verify_next,
  resolution_reason,
  next_review_at,
  expected_record_version
) values (
  '50000000-0000-4000-8000-000000000001',
  'sql-success-reviewer',
  'approve',
  'The fictional evidence supports verification before any approach is considered.',
  'high',
  'medium',
  'verify_first',
  '["Confirm the fictional initiative owner and approved scope"]'::jsonb,
  null,
  null,
  1
);

do $$
declare
  persisted_review public.opportunity_reviews%rowtype;
  persisted_audit public.opportunity_audit_events%rowtype;
  opportunity_record public.opportunities%rowtype;
begin
  select *
  into strict persisted_review
  from public.opportunity_reviews
  where opportunity_id = '50000000-0000-4000-8000-000000000001'
    and reviewer = 'sql-success-reviewer';

  select *
  into strict persisted_audit
  from public.opportunity_audit_events
  where review_id = persisted_review.id;

  select *
  into strict opportunity_record
  from public.opportunities
  where id = persisted_review.opportunity_id;

  if persisted_review.previous_record_version <> 1
    or persisted_review.resulting_record_version <> 2
    or opportunity_record.record_version <> 2
    or opportunity_record.review_status <> 'approved'
    or opportunity_record.human_review_required then
    raise exception 'Successful review did not atomically update the opportunity state';
  end if;

  if persisted_audit.record_version <> 2
    or persisted_audit.event_type <> 'human_review_saved'
    or persisted_audit.previous_value ->> 'reviewStatus' <> 'unreviewed'
    or persisted_audit.new_value ->> 'reviewStatus' <> 'approved' then
    raise exception 'Successful review did not atomically create the expected audit event';
  end if;
end;
$$;

do $$
begin
  begin
    insert into public.opportunity_reviews (
      opportunity_id, reviewer, decision, decision_rationale,
      commercial_potential, evidence_confidence, recommended_action,
      verify_next, expected_record_version
    ) values (
      '50000000-0000-4000-8000-000000000001',
      'sql-stale-reviewer',
      'edit',
      'This stale fictional review must be rejected without changing stored state.',
      'medium',
      'medium',
      'verify_first',
      '["Refresh and reconsider the current fictional record"]'::jsonb,
      1
    );
    raise exception 'Stale expected version was accepted';
  exception
    when raise_exception then
      if sqlerrm <> 'OPPORTUNITY_VERSION_CONFLICT' then
        raise;
      end if;
  end;

  if (
    select record_version from public.opportunities
    where id = '50000000-0000-4000-8000-000000000001'
  ) <> 2 or exists (
    select 1 from public.opportunity_reviews where reviewer = 'sql-stale-reviewer'
  ) or exists (
    select 1 from public.opportunity_audit_events where actor = 'sql-stale-reviewer'
  ) then
    raise exception 'Stale-version failure did not roll back completely';
  end if;
end;
$$;

do $$
begin
  begin
    insert into public.opportunity_reviews (
      opportunity_id, reviewer, decision, decision_rationale,
      commercial_potential, evidence_confidence, recommended_action,
      verify_next, expected_record_version
    ) values (
      '50000000-0000-4000-8000-000000000001',
      'sql-low-contact-reviewer',
      'approve',
      'This invalid fictional review must fail the low-confidence action boundary.',
      'high',
      'low',
      'contact_now',
      '["Collect stronger fictional evidence before considering an approach"]'::jsonb,
      2
    );
    raise exception 'Low-confidence contact-now review was accepted';
  exception
    when check_violation then null;
  end;

  if (
    select record_version from public.opportunities
    where id = '50000000-0000-4000-8000-000000000001'
  ) <> 2 or exists (
    select 1 from public.opportunity_reviews where reviewer = 'sql-low-contact-reviewer'
  ) or exists (
    select 1 from public.opportunity_audit_events where actor = 'sql-low-contact-reviewer'
  ) then
    raise exception 'Review-constraint failure did not roll back opportunity, review, and audit writes';
  end if;
end;
$$;

do $$
begin
  begin
    insert into public.opportunity_reviews (
      opportunity_id, reviewer, decision, decision_rationale,
      commercial_potential, evidence_confidence, recommended_action,
      verify_next, resolution_reason, expected_record_version
    ) values (
      '50000000-0000-4000-8000-000000000001',
      'sql-reject-no-reason',
      'reject',
      'This fictional rejection intentionally omits its required resolution reason.',
      'low',
      'medium',
      'do_not_pursue',
      '["Record a valid fictional rejection reason"]'::jsonb,
      null,
      2
    );
    raise exception 'Rejection without reason was accepted';
  exception
    when check_violation then null;
  end;

  if exists (
    select 1 from public.opportunity_reviews where reviewer = 'sql-reject-no-reason'
  ) or exists (
    select 1 from public.opportunity_audit_events where actor = 'sql-reject-no-reason'
  ) then
    raise exception 'Invalid rejection left a review or audit record';
  end if;
end;
$$;

do $$
begin
  begin
    insert into public.opportunity_reviews (
      opportunity_id, reviewer, decision, decision_rationale,
      commercial_potential, evidence_confidence, recommended_action,
      verify_next, resolution_reason, next_review_at, expected_record_version
    ) values (
      '50000000-0000-4000-8000-000000000001',
      'sql-postpone-no-detail',
      'postpone',
      'This fictional postponement intentionally omits both required details.',
      'medium',
      'medium',
      'postpone',
      '["Set a fictional review date or postponement reason"]'::jsonb,
      null,
      null,
      2
    );
    raise exception 'Postponement without detail was accepted';
  exception
    when check_violation then null;
  end;

  if exists (
    select 1 from public.opportunity_reviews where reviewer = 'sql-postpone-no-detail'
  ) or exists (
    select 1 from public.opportunity_audit_events where actor = 'sql-postpone-no-detail'
  ) then
    raise exception 'Invalid postponement left a review or audit record';
  end if;
end;
$$;

create function pg_temp.stage2_fail_audit_insert()
returns trigger
language plpgsql
as $$
begin
  if new.event_type = 'human_review_saved' and new.actor = 'sql-audit-failure' then
    raise exception 'TEST_AUDIT_FAILURE';
  end if;
  return new;
end;
$$;

create trigger stage2_test_audit_failure
before insert on public.opportunity_audit_events
for each row execute function pg_temp.stage2_fail_audit_insert();

do $$
begin
  begin
    insert into public.opportunity_reviews (
      opportunity_id, reviewer, decision, decision_rationale,
      commercial_potential, evidence_confidence, recommended_action,
      verify_next, expected_record_version
    ) values (
      '50000000-0000-4000-8000-000000000001',
      'sql-audit-failure',
      'edit',
      'The injected fictional audit failure must roll back the entire review mutation.',
      'medium',
      'medium',
      'monitor',
      '["Verify the fictional record after the injected audit failure"]'::jsonb,
      2
    );
    raise exception 'Injected audit failure did not reject the review';
  exception
    when others then
      if sqlerrm <> 'TEST_AUDIT_FAILURE' then
        raise;
      end if;
  end;

  if (
    select record_version from public.opportunities
    where id = '50000000-0000-4000-8000-000000000001'
  ) <> 2 or exists (
    select 1 from public.opportunity_reviews where reviewer = 'sql-audit-failure'
  ) or exists (
    select 1 from public.opportunity_audit_events where actor = 'sql-audit-failure'
  ) then
    raise exception 'Injected audit failure did not roll back opportunity, review, and audit writes';
  end if;
end;
$$;

drop trigger stage2_test_audit_failure on public.opportunity_audit_events;

select jsonb_build_object(
  'successfulReviewVersion', (
    select resulting_record_version from public.opportunity_reviews
    where reviewer = 'sql-success-reviewer'
  ),
  'successfulAuditCount', (
    select count(*) from public.opportunity_audit_events
    where actor = 'sql-success-reviewer'
  ),
  'staleVersionRejected', not exists (
    select 1 from public.opportunity_reviews where reviewer = 'sql-stale-reviewer'
  ),
  'lowConfidenceContactRejected', not exists (
    select 1 from public.opportunity_reviews where reviewer = 'sql-low-contact-reviewer'
  ),
  'rejectionWithoutReasonRejected', not exists (
    select 1 from public.opportunity_reviews where reviewer = 'sql-reject-no-reason'
  ),
  'postponementWithoutDetailRejected', not exists (
    select 1 from public.opportunity_reviews where reviewer = 'sql-postpone-no-detail'
  ),
  'auditFailureRolledBack', not exists (
    select 1 from public.opportunity_reviews where reviewer = 'sql-audit-failure'
  ),
  'recordVersionBeforeOuterRollback', (
    select record_version from public.opportunities
    where id = '50000000-0000-4000-8000-000000000001'
  )
) as stage2_database_verification;

rollback;
