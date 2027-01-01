#!/usr/bin/env bash
set -euo pipefail

: "${OUTBOUND_TEST_DATABASE_URL:?OUTBOUND_TEST_DATABASE_URL is required}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

psql "$OUTBOUND_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/tests/fixtures/workflow-db-bootstrap.sql"
psql "$OUTBOUND_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0060_shared_outbound_quota.sql"

# The isolated fixture models Supabase's service_role BYPASSRLS property.
psql "$OUTBOUND_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
alter role service_role bypassrls;
insert into auth.users(id) values ('70000000-0000-4000-8000-000000000007');

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '70000000-0000-4000-8000-000000000007', true);

-- A new owner policy starts at the first stage and remains globally paused.
select public.gigo_set_outbound_send_policy(10, true);

-- Skipping a stage must fail; a valid staged increase must succeed.
do $$
declare rejected boolean := false;
begin
  begin
    perform public.gigo_set_outbound_send_policy(20, null);
  exception when sqlstate '22023' then
    rejected := true;
  end;
  if not rejected then
    raise exception 'OUTBOUND_TEST_EXPECTED_STAGED_RAMP_REJECTION';
  end if;
end;
$$;
select public.gigo_set_outbound_send_policy(15, null);
select public.gigo_set_outbound_send_policy(20, null);
select public.gigo_set_outbound_send_policy(30, null);
select public.gigo_set_outbound_send_policy(null, false);
commit;

-- Only the service role may reserve or finalize provider attempts.
set role service_role;
create temporary table quota_test_attempts (
  attempt_id uuid not null,
  recipient_count integer not null,
  provider text not null
);

insert into quota_test_attempts(attempt_id, recipient_count, provider)
select (public.gigo_reserve_outbound_attempt(
  '70000000-0000-4000-8000-000000000007', 'brevo', 25
)->>'attempt_id')::uuid, 25, 'brevo';

-- The legacy two-argument Gmail RPC remains a one-recipient wrapper.
insert into quota_test_attempts(attempt_id, recipient_count, provider)
select (public.gigo_reserve_outbound_attempt(
  '70000000-0000-4000-8000-000000000007', 'gmail'
)->>'attempt_id')::uuid, 1, 'gmail';
insert into quota_test_attempts(attempt_id, recipient_count, provider)
select (public.gigo_reserve_outbound_attempt(
  '70000000-0000-4000-8000-000000000007', 'gmail'
)->>'attempt_id')::uuid, 1, 'gmail';
insert into quota_test_attempts(attempt_id, recipient_count, provider)
select (public.gigo_reserve_outbound_attempt(
  '70000000-0000-4000-8000-000000000007', 'gmail'
)->>'attempt_id')::uuid, 1, 'gmail';
insert into quota_test_attempts(attempt_id, recipient_count, provider)
select (public.gigo_reserve_outbound_attempt(
  '70000000-0000-4000-8000-000000000007', 'gmail'
)->>'attempt_id')::uuid, 1, 'gmail';
insert into quota_test_attempts(attempt_id, recipient_count, provider)
select (public.gigo_reserve_outbound_attempt(
  '70000000-0000-4000-8000-000000000007', 'gmail'
)->>'attempt_id')::uuid, 1, 'gmail';

do $$
declare rejected boolean := false;
begin
  if (select attempted_count from public.outbound_daily_usage
      where user_id = '70000000-0000-4000-8000-000000000007'
        and local_send_date = (now() at time zone 'Africa/Lagos')::date) <> 30 then
    raise exception 'OUTBOUND_TEST_SHARED_RECIPIENT_COUNT_WRONG';
  end if;

  begin
    perform public.gigo_reserve_outbound_attempt(
      '70000000-0000-4000-8000-000000000007', 'resend', 1
    );
  exception when sqlstate '54000' then
    rejected := true;
  end;
  if not rejected then
    raise exception 'OUTBOUND_TEST_EXPECTED_ATOMIC_BATCH_REJECTION';
  end if;
end;
$$;

-- A rejected result and an uncertain result remain counted; neither refunds quota.
select public.gigo_record_outbound_attempt_result(
  (select attempt_id from quota_test_attempts where provider = 'brevo'),
  'rejected', null, 'PROVIDER_REJECTED'
);
select public.gigo_record_outbound_attempt_result(
  (select attempt_id from quota_test_attempts where provider = 'gmail' order by attempt_id limit 1),
  'unknown', null, 'PROVIDER_OUTCOME_UNKNOWN'
);

do $$
begin
  if (select attempted_count from public.outbound_daily_usage
      where user_id = '70000000-0000-4000-8000-000000000007'
        and local_send_date = (now() at time zone 'Africa/Lagos')::date) <> 29 then
    raise exception 'OUTBOUND_TEST_ATTEMPT_WAS_REFUNDED';
  end if;
  if (select count(*) from public.outbound_send_attempts
      where user_id = '70000000-0000-4000-8000-000000000007') <> 6 then
    raise exception 'OUTBOUND_TEST_ATTEMPT_LEDGER_MISMATCH';
  end if;
end;
$$;
reset role;
SQL

echo "Shared outbound quota PostgreSQL integration passed."
