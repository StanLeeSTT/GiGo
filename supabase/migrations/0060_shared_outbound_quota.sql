-- Shared, provider-neutral outbound attempt budget.
-- This migration creates the quota primitive only; it does not enable a sender or dispatch messages.

create table if not exists public.owner_outbound_send_policy (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_attempt_limit integer not null default 10
    check (daily_attempt_limit in (10, 15, 20, 30)),
  globally_paused boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.outbound_daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  local_send_date date not null,
  attempted_count integer not null default 0 check (attempted_count between 0 and 30),
  updated_at timestamptz not null default now(),
  primary key (user_id, local_send_date)
);

create table if not exists public.outbound_send_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  local_send_date date not null,
  provider text not null check (provider in ('gmail', 'brevo', 'resend')),
  recipient_count integer not null default 1 check (recipient_count between 1 and 30),
  outcome text not null default 'reserved'
    check (outcome in ('reserved', 'accepted', 'rejected', 'unknown')),
  provider_message_id text check (provider_message_id is null or char_length(provider_message_id) <= 500),
  error_code text check (error_code is null or char_length(error_code) <= 120),
  reserved_at timestamptz not null default now(),
  finalized_at timestamptz,
  check ((outcome = 'reserved' and finalized_at is null)
    or (outcome <> 'reserved' and finalized_at is not null))
);

create index if not exists outbound_send_attempts_owner_date_idx
  on public.outbound_send_attempts(user_id, local_send_date, reserved_at desc);

alter table public.owner_outbound_send_policy enable row level security;
alter table public.outbound_daily_usage enable row level security;
alter table public.outbound_send_attempts enable row level security;

revoke all on public.owner_outbound_send_policy from public, anon, authenticated, service_role;
revoke all on public.outbound_daily_usage from public, anon, authenticated, service_role;
revoke all on public.outbound_send_attempts from public, anon, authenticated, service_role;
grant select on public.owner_outbound_send_policy to authenticated;
grant select, insert, update on public.owner_outbound_send_policy to service_role;
grant select, insert, update on public.outbound_daily_usage to service_role;
grant select, insert, update on public.outbound_send_attempts to service_role;

drop policy if exists owner_outbound_send_policy_read on public.owner_outbound_send_policy;
create policy owner_outbound_send_policy_read on public.owner_outbound_send_policy
  for select to authenticated using ((select auth.uid()) = user_id);

create schema if not exists private;
revoke create on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create or replace function private.gigo_set_outbound_send_policy(
  p_daily_attempt_limit integer default null,
  p_globally_paused boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  current_policy public.owner_outbound_send_policy%rowtype;
  next_limit integer;
  next_paused boolean;
begin
  if owner_id is null then
    raise exception 'OUTBOUND_OWNER_REQUIRED' using errcode = '42501';
  end if;
  if p_daily_attempt_limit is null and p_globally_paused is null then
    raise exception 'OUTBOUND_POLICY_CHANGE_REQUIRED' using errcode = '22023';
  end if;

  insert into public.owner_outbound_send_policy(user_id)
  values (owner_id)
  on conflict (user_id) do nothing;

  select * into current_policy
  from public.owner_outbound_send_policy
  where user_id = owner_id
  for update;

  next_limit := coalesce(p_daily_attempt_limit, current_policy.daily_attempt_limit);
  next_paused := coalesce(p_globally_paused, current_policy.globally_paused);

  if next_limit not in (10, 15, 20, 30) then
    raise exception 'OUTBOUND_DAILY_LIMIT_INVALID' using errcode = '22023';
  end if;

  -- Increases must follow the deliberate 10 -> 15 -> 20 -> 30 ramp.
  if next_limit > current_policy.daily_attempt_limit
     and next_limit <> (case current_policy.daily_attempt_limit
       when 10 then 15 when 15 then 20 when 20 then 30 else current_policy.daily_attempt_limit end) then
    raise exception 'OUTBOUND_DAILY_LIMIT_RAMP_REQUIRED' using errcode = '22023';
  end if;

  update public.owner_outbound_send_policy
  set daily_attempt_limit = next_limit,
      globally_paused = next_paused,
      updated_at = now()
  where user_id = owner_id;

  return jsonb_build_object(
    'daily_attempt_limit', next_limit,
    'globally_paused', next_paused,
    'timezone', 'Africa/Lagos'
  );
end;
$$;

revoke all on function private.gigo_set_outbound_send_policy(integer, boolean) from public, anon, authenticated, service_role;
grant execute on function private.gigo_set_outbound_send_policy(integer, boolean) to authenticated;

create or replace function public.gigo_set_outbound_send_policy(
  p_daily_attempt_limit integer default null,
  p_globally_paused boolean default null
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.gigo_set_outbound_send_policy(p_daily_attempt_limit, p_globally_paused);
$$;

revoke all on function public.gigo_set_outbound_send_policy(integer, boolean) from public, anon, service_role;
grant execute on function public.gigo_set_outbound_send_policy(integer, boolean) to authenticated;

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
  if p_recipient_count is null or p_recipient_count not between 1 and 30 then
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
    'recipient_count', p_recipient_count,
    'local_send_date', local_date,
    'attempted_count', reserved_count,
    'attempts_remaining', policy_row.daily_attempt_limit - reserved_count,
    'daily_attempt_limit', policy_row.daily_attempt_limit
  );
end;
$$;

revoke all on function public.gigo_reserve_outbound_attempt(uuid, text, integer) from public, anon, authenticated, service_role;
grant execute on function public.gigo_reserve_outbound_attempt(uuid, text, integer) to service_role;

-- Backward-compatible single-recipient wrapper used by the owner-only Gmail test.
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

create or replace function public.gigo_record_outbound_attempt_result(
  p_attempt_id uuid,
  p_outcome text,
  p_provider_message_id text default null,
  p_error_code text default null
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  attempt_row public.outbound_send_attempts%rowtype;
begin
  if p_attempt_id is null or p_outcome is null or p_outcome not in ('accepted', 'rejected', 'unknown') then
    raise exception 'OUTBOUND_ATTEMPT_RESULT_INVALID' using errcode = '22023';
  end if;
  if p_provider_message_id is not null and char_length(p_provider_message_id) > 500 then
    raise exception 'OUTBOUND_PROVIDER_MESSAGE_ID_INVALID' using errcode = '22023';
  end if;
  if p_error_code is not null and char_length(p_error_code) > 120 then
    raise exception 'OUTBOUND_ERROR_CODE_INVALID' using errcode = '22023';
  end if;

  select * into attempt_row
  from public.outbound_send_attempts
  where id = p_attempt_id
  for update;

  if not found then return false; end if;
  if attempt_row.outcome <> 'reserved' then
    return attempt_row.outcome = p_outcome
      and coalesce(attempt_row.provider_message_id, '') = coalesce(p_provider_message_id, '')
      and coalesce(attempt_row.error_code, '') = coalesce(p_error_code, '');
  end if;

  update public.outbound_send_attempts
  set outcome = p_outcome,
      provider_message_id = p_provider_message_id,
      error_code = p_error_code,
      finalized_at = now()
  where id = p_attempt_id;

  -- Quota is intentionally never refunded, including rejected and unknown outcomes.
  return true;
end;
$$;

revoke all on function public.gigo_record_outbound_attempt_result(uuid, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.gigo_record_outbound_attempt_result(uuid, text, text, text) to service_role;

comment on table public.owner_outbound_send_policy is
  'Owner-controlled provider-neutral outbound policy. New policies default to 10 attempts/day and globally paused; increases are staged 10 -> 15 -> 20 -> 30.';
comment on table public.outbound_daily_usage is
  'One shared outbound attempt counter per owner and Africa/Lagos calendar date, regardless of provider. Failed and uncertain attempts are not refunded.';
comment on table public.outbound_send_attempts is
  'Audit ledger for each provider attempt reserved immediately before external I/O. Claiming or leasing an outbox row must not call the reservation RPC.';
comment on function public.gigo_reserve_outbound_attempt(uuid, text, integer) is
  'Service-role-only atomic shared quota reservation for an exact frozen recipient count. Requires an owner policy with global pause disabled. Counts Gmail, Brevo and Resend against one daily limit.';
comment on function public.gigo_reserve_outbound_attempt(uuid, text) is
  'Backward-compatible single-recipient wrapper around the recipient-count reservation RPC.';
