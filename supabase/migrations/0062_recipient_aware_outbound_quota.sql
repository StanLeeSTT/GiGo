-- Count recipient delivery attempts, not merely provider HTTP requests.
-- A single Brevo marketing campaign may address many contacts; reserve each recipient slot atomically.

alter table public.outbound_send_attempts
  add column if not exists recipient_count integer not null default 1
    check (recipient_count between 1 and 30);

drop function if exists public.gigo_reserve_outbound_attempt(uuid, text);

create or replace function public.gigo_reserve_outbound_attempt(
  p_owner_id uuid,
  p_provider text,
  p_recipient_count integer
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  policy_row public.owner_outbound_send_policy%rowtype;
  local_date date := (now() at time zone 'Africa/Lagos')::date;
  reserved_count integer;
  attempt_id uuid;
begin
  if p_owner_id is null then
    raise exception 'OUTBOUND_OWNER_REQUIRED' using errcode = '22023';
  end if;
  if p_provider is null or p_provider not in ('gmail', 'brevo', 'resend') then
    raise exception 'OUTBOUND_PROVIDER_INVALID' using errcode = '22023';
  end if;
  if p_recipient_count is null or p_recipient_count < 1 or p_recipient_count > 30 then
    raise exception 'OUTBOUND_RECIPIENT_COUNT_INVALID' using errcode = '22023';
  end if;

  select * into policy_row
  from public.owner_outbound_send_policy
  where user_id = p_owner_id
  for update;

  if not found or policy_row.globally_paused is true then
    raise exception 'OUTBOUND_SENDING_PAUSED' using errcode = '55000';
  end if;

  insert into public.outbound_daily_usage(user_id, local_send_date, attempted_count)
  values (p_owner_id, local_date, 0)
  on conflict (user_id, local_send_date) do nothing;

  update public.outbound_daily_usage
  set attempted_count = attempted_count + p_recipient_count,
      updated_at = now()
  where user_id = p_owner_id
    and local_send_date = local_date
    and attempted_count + p_recipient_count <= policy_row.daily_attempt_limit
  returning attempted_count into reserved_count;

  if reserved_count is null then
    raise exception 'OUTBOUND_DAILY_LIMIT_REACHED' using errcode = '54000';
  end if;

  insert into public.outbound_send_attempts(user_id, local_send_date, provider, recipient_count)
  values (p_owner_id, local_date, p_provider, p_recipient_count)
  returning id into attempt_id;

  return jsonb_build_object(
    'reserved', true,
    'attempt_id', attempt_id,
    'provider', p_provider,
    'local_send_date', local_date,
    'recipient_count', p_recipient_count,
    'attempted_count', reserved_count,
    'attempts_remaining', policy_row.daily_attempt_limit - reserved_count,
    'daily_attempt_limit', policy_row.daily_attempt_limit
  );
end;
$$;

revoke all on function public.gigo_reserve_outbound_attempt(uuid, text, integer) from public, anon, authenticated, service_role;
grant execute on function public.gigo_reserve_outbound_attempt(uuid, text, integer) to service_role;

-- Preserve the existing single-recipient RPC contract used by Gmail self-tests.
create or replace function public.gigo_reserve_outbound_attempt(
  p_owner_id uuid,
  p_provider text
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select public.gigo_reserve_outbound_attempt(p_owner_id, p_provider, 1);
$$;

revoke all on function public.gigo_reserve_outbound_attempt(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.gigo_reserve_outbound_attempt(uuid, text) to service_role;

comment on table public.outbound_daily_usage is
  'One shared recipient delivery attempt counter per owner and Africa/Lagos calendar date, regardless of provider.';
comment on column public.outbound_send_attempts.recipient_count is
  'Number of recipient delivery attempts charged to the shared daily budget for this provider request.';
comment on function public.gigo_reserve_outbound_attempt(uuid, text, integer) is
  'Atomically reserves one daily quota unit per recipient, up to the remaining shared Africa/Lagos daily budget. Batch campaigns must pass their exact eligible recipient count.';
comment on function public.gigo_reserve_outbound_attempt(uuid, text) is
  'Backward-compatible single-recipient reservation wrapper. Counts exactly one recipient delivery attempt.';
