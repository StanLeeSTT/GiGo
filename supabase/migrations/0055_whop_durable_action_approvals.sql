-- Dedicated owner-approved Whop execution ledger.
-- This does not relax the non-financial-only autonomy approvals in migrations 0037/0039.
-- Whop writes remain disabled until the Worker route is wired to these RPCs and tested.

alter table public.approval_requests
  add column if not exists whop_consumed_at timestamptz;

create table if not exists public.whop_action_executions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  approval_request_id uuid not null unique references public.approval_requests(id) on delete cascade,
  resource text not null check (resource in ('products','plans','memberships','payments','transfers','withdrawals','disputes','affiliates')),
  action text not null check (action ~ '^[a-z][a-z0-9_-]{0,59}$'),
  target_ref text not null check (char_length(target_ref) between 1 and 500),
  parameters_sha256 text not null check (parameters_sha256 ~ '^[0-9a-f]{64}$'),
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 200),
  amount_minor bigint check (amount_minor is null or amount_minor > 0),
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  status text not null default 'executing'
    check (status in ('executing','succeeded','failed','unknown','reconciliation_required')),
  provider_reference text check (provider_reference is null or char_length(provider_reference) <= 255),
  result_summary text check (result_summary is null or char_length(result_summary) <= 1000),
  failure_code text check (failure_code is null or failure_code ~ '^[A-Z0-9_]{1,80}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint whop_execution_completion_consistency check (
    (status = 'executing' and completed_at is null) or (status <> 'executing' and completed_at is not null)
  ),
  constraint whop_execution_amount_currency_pair check (
    (amount_minor is null and currency is null) or (amount_minor is not null and currency is not null)
  )
);

create unique index if not exists whop_action_execution_owner_idempotency
  on public.whop_action_executions(user_id, idempotency_key);
create index if not exists whop_action_execution_owner_recent
  on public.whop_action_executions(user_id, created_at desc);

alter table public.whop_action_executions enable row level security;
drop policy if exists whop_action_executions_owner_read on public.whop_action_executions;
create policy whop_action_executions_owner_read on public.whop_action_executions
  for select to authenticated using (user_id = auth.uid());

revoke all on public.whop_action_executions from public, anon, authenticated, service_role;
grant select on public.whop_action_executions to authenticated;
grant select, insert, update on public.whop_action_executions to service_role;

-- Log creation and owner decisions for Whop approvals without copying request bodies,
-- credentials, payment details or other sensitive payload values into the event log.
create or replace function public.gigo_audit_whop_approval_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_type text;
  v_severity text;
  v_title text;
  v_detail text;
begin
  if new.action_type not like 'whop.%' then return new; end if;

  if tg_op = 'INSERT' then
    v_event_type := 'whop.approval.created';
    v_severity := 'warning';
    v_title := 'Whop action approval requested';
    v_detail := 'A Whop action is waiting for owner review in the Operations Centre.';
  elsif tg_op = 'UPDATE' and old.status is distinct from new.status then
    v_event_type := 'whop.approval.' || new.status;
    v_severity := case when new.status = 'approved' then 'success' else 'warning' end;
    v_title := case when new.status = 'approved' then 'Whop action approved' else 'Whop action decision recorded' end;
    v_detail := 'The owner recorded an approval decision in the Operations Centre.';
  else
    return new;
  end if;

  insert into public.operation_events(
    user_id, approval_request_id, event_type, severity, title, detail, data
  ) values (
    new.user_id, new.id, v_event_type, v_severity, v_title, v_detail,
    jsonb_build_object('action_type', new.action_type, 'risk_level', new.risk_level, 'approval_status', new.status)
  );
  return new;
end;
$$;

drop trigger if exists whop_approval_request_audit on public.approval_requests;
create trigger whop_approval_request_audit
  after insert or update of status on public.approval_requests
  for each row execute function public.gigo_audit_whop_approval_request();

-- Consume exactly one approved request. The service-role Worker must hash the exact
-- canonical request and pass the same action, target, amount, currency and idempotency
-- key that were placed in approval_requests.action_payload before the owner approved it.
create or replace function public.gigo_consume_whop_action_approval(
  p_owner_id uuid,
  p_approval_id uuid,
  p_resource text,
  p_resource_id text,
  p_action text,
  p_parameters_sha256 text,
  p_idempotency_key text,
  p_amount_minor bigint default null,
  p_currency text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_approval public.approval_requests%rowtype;
  v_execution public.whop_action_executions%rowtype;
  v_target_ref text;
  v_action_type text;
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_approval_id is null
    or p_resource is null or p_resource not in ('products','plans','memberships','payments','transfers','withdrawals','disputes','affiliates')
    or p_action is null or p_action !~ '^[a-z][a-z0-9_-]{0,59}$'
    or (p_resource_id is not null and (char_length(p_resource_id) not between 3 and 128 or p_resource_id ~ '[^A-Za-z0-9_-]'))
    or p_parameters_sha256 is null or p_parameters_sha256 !~ '^[0-9a-f]{64}$'
    or p_idempotency_key is null or p_idempotency_key !~ '^[A-Za-z0-9._:-]{8,200}$'
    or (p_amount_minor is null) <> (p_currency is null)
    or p_amount_minor is not null and p_amount_minor <= 0
    or p_currency is not null and p_currency !~ '^[A-Z]{3}$'
  then
    raise exception 'invalid Whop approval consumption request' using errcode = '22023';
  end if;

  v_target_ref := p_resource || ':' || coalesce(p_resource_id,'collection');
  v_action_type := 'whop.' || p_resource || '.' || p_action;

  select * into v_approval
  from public.approval_requests
  where id = p_approval_id and user_id = p_owner_id
  for update;

  if not found then
    return jsonb_build_object('consumed',false,'reason','approval_not_found');
  end if;
  if v_approval.status <> 'approved'
    or (v_approval.expires_at is not null and v_approval.expires_at <= now())
    or v_approval.action_type is distinct from v_action_type
    or v_approval.whop_consumed_at is not null
    or v_approval.action_payload->>'integration' is distinct from 'whop'
    or v_approval.action_payload->>'resource' is distinct from p_resource
    or v_approval.action_payload->>'resource_id' is distinct from p_resource_id
    or v_approval.action_payload->>'action' is distinct from p_action
    or v_approval.action_payload->>'parameters_sha256' is distinct from p_parameters_sha256
    or v_approval.action_payload->>'idempotency_key' is distinct from p_idempotency_key
    or v_approval.action_payload->>'amount_minor' is distinct from case when p_amount_minor is null then null else p_amount_minor::text end
    or v_approval.action_payload->>'currency' is distinct from p_currency
  then
    return jsonb_build_object('consumed',false,'reason','approval_mismatch_expired_or_already_used');
  end if;

  if exists (
    select 1 from public.whop_action_executions
    where user_id = p_owner_id and idempotency_key = p_idempotency_key
  ) then
    return jsonb_build_object('consumed',false,'reason','idempotency_key_already_used');
  end if;

  update public.approval_requests
    set whop_consumed_at = now()
    where id = p_approval_id and user_id = p_owner_id and whop_consumed_at is null;
  if not found then
    return jsonb_build_object('consumed',false,'reason','approval_already_consumed');
  end if;

  insert into public.whop_action_executions(
    user_id, approval_request_id, resource, action, target_ref,
    parameters_sha256, idempotency_key, amount_minor, currency, status
  ) values (
    p_owner_id, p_approval_id, p_resource, p_action, v_target_ref,
    p_parameters_sha256, p_idempotency_key, p_amount_minor, p_currency, 'executing'
  ) returning * into v_execution;

  insert into public.operation_events(
    user_id, approval_request_id, event_type, severity, title, detail, data
  ) values (
    p_owner_id, p_approval_id, 'whop.action.execution_started', 'warning',
    'Approved Whop action started',
    'The approved Whop request was consumed once and handed to the provider adapter.',
    jsonb_build_object(
      'execution_id', v_execution.id,
      'resource', p_resource,
      'action', p_action,
      'target_ref', v_target_ref,
      'amount_minor', p_amount_minor,
      'currency', p_currency,
      'idempotency_key', p_idempotency_key
    )
  );

  return jsonb_build_object('consumed',true,'execution',to_jsonb(v_execution));
end;
$$;

-- Record only bounded, allow-listed outcome metadata. Ambiguous provider outcomes
-- must be marked unknown/reconciliation_required and must never be retried blindly.
create or replace function public.gigo_finish_whop_action_execution(
  p_owner_id uuid,
  p_execution_id uuid,
  p_status text,
  p_provider_reference text default null,
  p_result_summary text default null,
  p_failure_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_execution public.whop_action_executions%rowtype;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_execution_id is null or p_status is null
    or p_status not in ('succeeded','failed','unknown','reconciliation_required')
    or p_provider_reference is not null and char_length(p_provider_reference) > 255
    or p_result_summary is not null and char_length(p_result_summary) > 1000
    or p_failure_code is not null and p_failure_code !~ '^[A-Z0-9_]{1,80}$'
  then
    raise exception 'invalid Whop execution result' using errcode = '22023';
  end if;

  update public.whop_action_executions
    set status = p_status,
        provider_reference = p_provider_reference,
        result_summary = p_result_summary,
        failure_code = p_failure_code,
        updated_at = now(),
        completed_at = now()
    where id = p_execution_id and user_id = p_owner_id and status = 'executing'
    returning * into v_execution;

  if not found then
    select * into v_execution
    from public.whop_action_executions
    where id = p_execution_id and user_id = p_owner_id;
    if not found then return jsonb_build_object('updated',false,'reason','execution_not_found'); end if;
    return jsonb_build_object('updated',false,'reason','execution_already_final','execution',to_jsonb(v_execution));
  end if;

  insert into public.operation_events(
    user_id, approval_request_id, event_type, severity, title, detail, data
  ) values (
    p_owner_id, v_execution.approval_request_id, 'whop.action.' || p_status,
    case when p_status = 'succeeded' then 'success' when p_status = 'failed' then 'error' else 'critical' end,
    case when p_status = 'succeeded' then 'Whop action completed' else 'Whop action needs review' end,
    coalesce(p_result_summary,'Whop provider outcome recorded; inspect the integration before retrying.'),
    jsonb_build_object(
      'execution_id', v_execution.id,
      'resource', v_execution.resource,
      'action', v_execution.action,
      'target_ref', v_execution.target_ref,
      'provider_reference', v_execution.provider_reference,
      'status', v_execution.status,
      'failure_code', v_execution.failure_code
    )
  );

  return jsonb_build_object('updated',true,'execution',to_jsonb(v_execution));
end;
$$;

revoke all on function public.gigo_audit_whop_approval_request() from public, anon, authenticated, service_role;
revoke all on function public.gigo_consume_whop_action_approval(uuid,uuid,text,text,text,text,text,bigint,text) from public, anon, authenticated;
revoke all on function public.gigo_finish_whop_action_execution(uuid,uuid,text,text,text,text) from public, anon, authenticated;
grant execute on function public.gigo_consume_whop_action_approval(uuid,uuid,text,text,text,text,text,bigint,text) to service_role;
grant execute on function public.gigo_finish_whop_action_execution(uuid,uuid,text,text,text,text) to service_role;

comment on table public.whop_action_executions is
  'Append-oriented execution ledger for explicit, owner-approved Whop actions. Does not enable autonomous financial execution.';
comment on column public.approval_requests.whop_consumed_at is
  'Single-use consumption timestamp for a Whop approval; only the service-role approval-consumption RPC may set it.';
comment on function public.gigo_consume_whop_action_approval(uuid,uuid,text,text,text,text,text,bigint,text) is
  'Service-role-only atomic consumption of a pending-free, approved, unexpired, exact-parameter Whop action approval.';
comment on function public.gigo_finish_whop_action_execution(uuid,uuid,text,text,text,text) is
  'Service-role-only finalization of a Whop execution with bounded outcome metadata and durable Operations Centre audit.';

    or p_parameters_sha256 is null or p_parameters_sha256 !~ '^[0-9a-f]{64}$'
    or p_idempotency_key is null or p_idempotency_key !~ '^[A-Za-z0-9._:-]{8,200}$'
    or (p_amount_minor is null) <> (p_currency is null)
    or p_amount_minor is not null and p_amount_minor <= 0
    or p_currency is not null and p_currency !~ '^[A-Z]{3}$'
  then
    raise exception 'invalid Whop approval consumption request' using errcode = '22023';
  end if;

  v_target_ref := p_resource || ':' || coalesce(p_resource_id,'collection');
  v_action_type := 'whop.' || p_resource || '.' || p_action;

  select * into v_approval
  from public.approval_requests
  where id = p_approval_id and user_id = p_owner_id
  for update;

  if not found then
    return jsonb_build_object('consumed',false,'reason','approval_not_found');
  end if;
  if v_approval.status <> 'approved'
    or (v_approval.expires_at is not null and v_approval.expires_at <= now())
    or v_approval.action_type <> v_action_type
    or v_approval.whop_consumed_at is not null
    or v_approval.action_payload->>'integration' <> 'whop'
    or v_approval.action_payload->>'resource' <> p_resource
    or v_approval.action_payload->>'resource_id' is distinct from p_resource_id
    or v_approval.action_payload->>'action' <> p_action
    or v_approval.action_payload->>'parameters_sha256' <> p_parameters_sha256
    or v_approval.action_payload->>'idempotency_key' <> p_idempotency_key
    or v_approval.action_payload->>'amount_minor' is distinct from case when p_amount_minor is null then null else p_amount_minor::text end
    or v_approval.action_payload->>'currency' is distinct from p_currency
  then
    return jsonb_build_object('consumed',false,'reason','approval_mismatch_expired_or_already_used');
  end if;

  if exists (
    select 1 from public.whop_action_executions
    where user_id = p_owner_id and idempotency_key = p_idempotency_key
  ) then
    return jsonb_build_object('consumed',false,'reason','idempotency_key_already_used');
  end if;

  update public.approval_requests
    set whop_consumed_at = now()
    where id = p_approval_id and user_id = p_owner_id and whop_consumed_at is null;
  if not found then
    return jsonb_build_object('consumed',false,'reason','approval_already_consumed');
  end if;

  insert into public.whop_action_executions(
    user_id, approval_request_id, resource, action, target_ref,
    parameters_sha256, idempotency_key, amount_minor, currency, status
  ) values (
    p_owner_id, p_approval_id, p_resource, p_action, v_target_ref,
    p_parameters_sha256, p_idempotency_key, p_amount_minor, p_currency, 'executing'
  ) returning * into v_execution;

  insert into public.operation_events(
    user_id, approval_request_id, event_type, severity, title, detail, data
  ) values (
    p_owner_id, p_approval_id, 'whop.action.execution_started', 'warning',
    'Approved Whop action started',
    'The approved Whop request was consumed once and handed to the provider adapter.',
    jsonb_build_object(
      'execution_id', v_execution.id,
      'resource', p_resource,
      'action', p_action,
      'target_ref', v_target_ref,
      'amount_minor', p_amount_minor,
      'currency', p_currency,
      'idempotency_key', p_idempotency_key
    )
  );

  return jsonb_build_object('consumed',true,'execution',to_jsonb(v_execution));
end;
$$;

-- Record only bounded, allow-listed outcome metadata. Ambiguous provider outcomes
-- must be marked unknown/reconciliation_required and must never be retried blindly.
create or replace function public.gigo_finish_whop_action_execution(
  p_owner_id uuid,
  p_execution_id uuid,
  p_status text,
  p_provider_reference text default null,
  p_result_summary text default null,
  p_failure_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_execution public.whop_action_executions%rowtype;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_execution_id is null
    or p_status not in ('succeeded','failed','unknown','reconciliation_required')
    or p_provider_reference is not null and char_length(p_provider_reference) > 255
    or p_result_summary is not null and char_length(p_result_summary) > 1000
    or p_failure_code is not null and p_failure_code !~ '^[A-Z0-9_]{1,80}$'
  then
    raise exception 'invalid Whop execution result' using errcode = '22023';
  end if;

  update public.whop_action_executions
    set status = p_status,
        provider_reference = p_provider_reference,
        result_summary = p_result_summary,
        failure_code = p_failure_code,
        updated_at = now(),
        completed_at = now()
    where id = p_execution_id and user_id = p_owner_id and status = 'executing'
    returning * into v_execution;

  if not found then
    select * into v_execution
    from public.whop_action_executions
    where id = p_execution_id and user_id = p_owner_id;
    if not found then return jsonb_build_object('updated',false,'reason','execution_not_found'); end if;
    return jsonb_build_object('updated',false,'reason','execution_already_final','execution',to_jsonb(v_execution));
  end if;

  insert into public.operation_events(
    user_id, approval_request_id, event_type, severity, title, detail, data
  ) values (
    p_owner_id, v_execution.approval_request_id, 'whop.action.' || p_status,
    case when p_status = 'succeeded' then 'success' when p_status = 'failed' then 'error' else 'critical' end,
    case when p_status = 'succeeded' then 'Whop action completed' else 'Whop action needs review' end,
    coalesce(p_result_summary,'Whop provider outcome recorded; inspect the integration before retrying.'),
    jsonb_build_object(
      'execution_id', v_execution.id,
      'resource', v_execution.resource,
      'action', v_execution.action,
      'target_ref', v_execution.target_ref,
      'provider_reference', v_execution.provider_reference,
      'status', v_execution.status,
      'failure_code', v_execution.failure_code
    )
  );

  return jsonb_build_object('updated',true,'execution',to_jsonb(v_execution));
end;
$$;

revoke all on function public.gigo_consume_whop_action_approval(uuid,uuid,text,text,text,text,text,bigint,text) from public, anon, authenticated;
revoke all on function public.gigo_finish_whop_action_execution(uuid,uuid,text,text,text,text) from public, anon, authenticated;
grant execute on function public.gigo_consume_whop_action_approval(uuid,uuid,text,text,text,text,text,bigint,text) to service_role;
grant execute on function public.gigo_finish_whop_action_execution(uuid,uuid,text,text,text,text) to service_role;

comment on table public.whop_action_executions is
  'Append-oriented execution ledger for explicit, owner-approved Whop actions. Does not enable autonomous financial execution.';
comment on column public.approval_requests.whop_consumed_at is
  'Single-use consumption timestamp for a Whop approval; only the service-role approval-consumption RPC may set it.';
comment on function public.gigo_consume_whop_action_approval(uuid,uuid,text,text,text,text,text,bigint,text) is
  'Service-role-only atomic consumption of a pending-free, approved, unexpired, exact-parameter Whop action approval.';
comment on function public.gigo_finish_whop_action_execution(uuid,uuid,text,text,text,text) is
  'Service-role-only finalization of a Whop execution with bounded outcome metadata and durable Operations Centre audit.';
)
    or p_parameters_sha256 is null or p_parameters_sha256 !~ '^[0-9a-f]{64}$'
    or p_idempotency_key is null or p_idempotency_key !~ '^[A-Za-z0-9._:-]{8,200}$'
    or (p_amount_minor is null) <> (p_currency is null)
    or p_amount_minor is not null and p_amount_minor <= 0
    or p_currency is not null and p_currency !~ '^[A-Z]{3}$'
  then
    raise exception 'invalid Whop approval consumption request' using errcode = '22023';
  end if;

  v_target_ref := p_resource || ':' || coalesce(p_resource_id,'collection');
  v_action_type := 'whop.' || p_resource || '.' || p_action;

  select * into v_approval
  from public.approval_requests
  where id = p_approval_id and user_id = p_owner_id
  for update;

  if not found then
    return jsonb_build_object('consumed',false,'reason','approval_not_found');
  end if;
  if v_approval.status <> 'approved'
    or (v_approval.expires_at is not null and v_approval.expires_at <= now())
    or v_approval.action_type is distinct from v_action_type
    or v_approval.whop_consumed_at is not null
    or v_approval.action_payload->>'integration' is distinct from 'whop'
    or v_approval.action_payload->>'resource' is distinct from p_resource
    or v_approval.action_payload->>'resource_id' is distinct from p_resource_id
    or v_approval.action_payload->>'action' is distinct from p_action
    or v_approval.action_payload->>'parameters_sha256' is distinct from p_parameters_sha256
    or v_approval.action_payload->>'idempotency_key' is distinct from p_idempotency_key
    or v_approval.action_payload->>'amount_minor' is distinct from case when p_amount_minor is null then null else p_amount_minor::text end
    or v_approval.action_payload->>'currency' is distinct from p_currency
  then
    return jsonb_build_object('consumed',false,'reason','approval_mismatch_expired_or_already_used');
  end if;

  if exists (
    select 1 from public.whop_action_executions
    where user_id = p_owner_id and idempotency_key = p_idempotency_key
  ) then
    return jsonb_build_object('consumed',false,'reason','idempotency_key_already_used');
  end if;

  update public.approval_requests
    set whop_consumed_at = now()
    where id = p_approval_id and user_id = p_owner_id and whop_consumed_at is null;
  if not found then
    return jsonb_build_object('consumed',false,'reason','approval_already_consumed');
  end if;

  insert into public.whop_action_executions(
    user_id, approval_request_id, resource, action, target_ref,
    parameters_sha256, idempotency_key, amount_minor, currency, status
  ) values (
    p_owner_id, p_approval_id, p_resource, p_action, v_target_ref,
    p_parameters_sha256, p_idempotency_key, p_amount_minor, p_currency, 'executing'
  ) returning * into v_execution;

  insert into public.operation_events(
    user_id, approval_request_id, event_type, severity, title, detail, data
  ) values (
    p_owner_id, p_approval_id, 'whop.action.execution_started', 'warning',
    'Approved Whop action started',
    'The approved Whop request was consumed once and handed to the provider adapter.',
    jsonb_build_object(
      'execution_id', v_execution.id,
      'resource', p_resource,
      'action', p_action,
      'target_ref', v_target_ref,
      'amount_minor', p_amount_minor,
      'currency', p_currency,
      'idempotency_key', p_idempotency_key
    )
  );

  return jsonb_build_object('consumed',true,'execution',to_jsonb(v_execution));
end;
$$;

-- Record only bounded, allow-listed outcome metadata. Ambiguous provider outcomes
-- must be marked unknown/reconciliation_required and must never be retried blindly.
create or replace function public.gigo_finish_whop_action_execution(
  p_owner_id uuid,
  p_execution_id uuid,
  p_status text,
  p_provider_reference text default null,
  p_result_summary text default null,
  p_failure_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_execution public.whop_action_executions%rowtype;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_execution_id is null or p_status is null
    or p_status not in ('succeeded','failed','unknown','reconciliation_required')
    or p_provider_reference is not null and char_length(p_provider_reference) > 255
    or p_result_summary is not null and char_length(p_result_summary) > 1000
    or p_failure_code is not null and p_failure_code !~ '^[A-Z0-9_]{1,80}$'
  then
    raise exception 'invalid Whop execution result' using errcode = '22023';
  end if;

  update public.whop_action_executions
    set status = p_status,
        provider_reference = p_provider_reference,
        result_summary = p_result_summary,
        failure_code = p_failure_code,
        updated_at = now(),
        completed_at = now()
    where id = p_execution_id and user_id = p_owner_id and status = 'executing'
    returning * into v_execution;

  if not found then
    select * into v_execution
    from public.whop_action_executions
    where id = p_execution_id and user_id = p_owner_id;
    if not found then return jsonb_build_object('updated',false,'reason','execution_not_found'); end if;
    return jsonb_build_object('updated',false,'reason','execution_already_final','execution',to_jsonb(v_execution));
  end if;

  insert into public.operation_events(
    user_id, approval_request_id, event_type, severity, title, detail, data
  ) values (
    p_owner_id, v_execution.approval_request_id, 'whop.action.' || p_status,
    case when p_status = 'succeeded' then 'success' when p_status = 'failed' then 'error' else 'critical' end,
    case when p_status = 'succeeded' then 'Whop action completed' else 'Whop action needs review' end,
    coalesce(p_result_summary,'Whop provider outcome recorded; inspect the integration before retrying.'),
    jsonb_build_object(
      'execution_id', v_execution.id,
      'resource', v_execution.resource,
      'action', v_execution.action,
      'target_ref', v_execution.target_ref,
      'provider_reference', v_execution.provider_reference,
      'status', v_execution.status,
      'failure_code', v_execution.failure_code
    )
  );

  return jsonb_build_object('updated',true,'execution',to_jsonb(v_execution));
end;
$$;

revoke all on function public.gigo_audit_whop_approval_request() from public, anon, authenticated, service_role;
revoke all on function public.gigo_consume_whop_action_approval(uuid,uuid,text,text,text,text,text,bigint,text) from public, anon, authenticated;
revoke all on function public.gigo_finish_whop_action_execution(uuid,uuid,text,text,text,text) from public, anon, authenticated;
grant execute on function public.gigo_consume_whop_action_approval(uuid,uuid,text,text,text,text,text,bigint,text) to service_role;
grant execute on function public.gigo_finish_whop_action_execution(uuid,uuid,text,text,text,text) to service_role;

comment on table public.whop_action_executions is
  'Append-oriented execution ledger for explicit, owner-approved Whop actions. Does not enable autonomous financial execution.';
comment on column public.approval_requests.whop_consumed_at is
  'Single-use consumption timestamp for a Whop approval; only the service-role approval-consumption RPC may set it.';
comment on function public.gigo_consume_whop_action_approval(uuid,uuid,text,text,text,text,text,bigint,text) is
  'Service-role-only atomic consumption of a pending-free, approved, unexpired, exact-parameter Whop action approval.';
comment on function public.gigo_finish_whop_action_execution(uuid,uuid,text,text,text,text) is
  'Service-role-only finalization of a Whop execution with bounded outcome metadata and durable Operations Centre audit.';

    or p_parameters_sha256 is null or p_parameters_sha256 !~ '^[0-9a-f]{64}$'
    or p_idempotency_key is null or p_idempotency_key !~ '^[A-Za-z0-9._:-]{8,200}$'
    or (p_amount_minor is null) <> (p_currency is null)
    or p_amount_minor is not null and p_amount_minor <= 0
    or p_currency is not null and p_currency !~ '^[A-Z]{3}$'
  then
    raise exception 'invalid Whop approval consumption request' using errcode = '22023';
  end if;

  v_target_ref := p_resource || ':' || coalesce(p_resource_id,'collection');
  v_action_type := 'whop.' || p_resource || '.' || p_action;

  select * into v_approval
  from public.approval_requests
  where id = p_approval_id and user_id = p_owner_id
  for update;

  if not found then
    return jsonb_build_object('consumed',false,'reason','approval_not_found');
  end if;
  if v_approval.status <> 'approved'
    or (v_approval.expires_at is not null and v_approval.expires_at <= now())
    or v_approval.action_type <> v_action_type
    or v_approval.whop_consumed_at is not null
    or v_approval.action_payload->>'integration' <> 'whop'
    or v_approval.action_payload->>'resource' <> p_resource
    or v_approval.action_payload->>'resource_id' is distinct from p_resource_id
    or v_approval.action_payload->>'action' <> p_action
    or v_approval.action_payload->>'parameters_sha256' <> p_parameters_sha256
    or v_approval.action_payload->>'idempotency_key' <> p_idempotency_key
    or v_approval.action_payload->>'amount_minor' is distinct from case when p_amount_minor is null then null else p_amount_minor::text end
    or v_approval.action_payload->>'currency' is distinct from p_currency
  then
    return jsonb_build_object('consumed',false,'reason','approval_mismatch_expired_or_already_used');
  end if;

  if exists (
    select 1 from public.whop_action_executions
    where user_id = p_owner_id and idempotency_key = p_idempotency_key
  ) then
    return jsonb_build_object('consumed',false,'reason','idempotency_key_already_used');
  end if;

  update public.approval_requests
    set whop_consumed_at = now()
    where id = p_approval_id and user_id = p_owner_id and whop_consumed_at is null;
  if not found then
    return jsonb_build_object('consumed',false,'reason','approval_already_consumed');
  end if;

  insert into public.whop_action_executions(
    user_id, approval_request_id, resource, action, target_ref,
    parameters_sha256, idempotency_key, amount_minor, currency, status
  ) values (
    p_owner_id, p_approval_id, p_resource, p_action, v_target_ref,
    p_parameters_sha256, p_idempotency_key, p_amount_minor, p_currency, 'executing'
  ) returning * into v_execution;

  insert into public.operation_events(
    user_id, approval_request_id, event_type, severity, title, detail, data
  ) values (
    p_owner_id, p_approval_id, 'whop.action.execution_started', 'warning',
    'Approved Whop action started',
    'The approved Whop request was consumed once and handed to the provider adapter.',
    jsonb_build_object(
      'execution_id', v_execution.id,
      'resource', p_resource,
      'action', p_action,
      'target_ref', v_target_ref,
      'amount_minor', p_amount_minor,
      'currency', p_currency,
      'idempotency_key', p_idempotency_key
    )
  );

  return jsonb_build_object('consumed',true,'execution',to_jsonb(v_execution));
end;
$$;

-- Record only bounded, allow-listed outcome metadata. Ambiguous provider outcomes
-- must be marked unknown/reconciliation_required and must never be retried blindly.
create or replace function public.gigo_finish_whop_action_execution(
  p_owner_id uuid,
  p_execution_id uuid,
  p_status text,
  p_provider_reference text default null,
  p_result_summary text default null,
  p_failure_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_execution public.whop_action_executions%rowtype;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_execution_id is null
    or p_status not in ('succeeded','failed','unknown','reconciliation_required')
    or p_provider_reference is not null and char_length(p_provider_reference) > 255
    or p_result_summary is not null and char_length(p_result_summary) > 1000
    or p_failure_code is not null and p_failure_code !~ '^[A-Z0-9_]{1,80}$'
  then
    raise exception 'invalid Whop execution result' using errcode = '22023';
  end if;

  update public.whop_action_executions
    set status = p_status,
        provider_reference = p_provider_reference,
        result_summary = p_result_summary,
        failure_code = p_failure_code,
        updated_at = now(),
        completed_at = now()
    where id = p_execution_id and user_id = p_owner_id and status = 'executing'
    returning * into v_execution;

  if not found then
    select * into v_execution
    from public.whop_action_executions
    where id = p_execution_id and user_id = p_owner_id;
    if not found then return jsonb_build_object('updated',false,'reason','execution_not_found'); end if;
    return jsonb_build_object('updated',false,'reason','execution_already_final','execution',to_jsonb(v_execution));
  end if;

  insert into public.operation_events(
    user_id, approval_request_id, event_type, severity, title, detail, data
  ) values (
    p_owner_id, v_execution.approval_request_id, 'whop.action.' || p_status,
    case when p_status = 'succeeded' then 'success' when p_status = 'failed' then 'error' else 'critical' end,
    case when p_status = 'succeeded' then 'Whop action completed' else 'Whop action needs review' end,
    coalesce(p_result_summary,'Whop provider outcome recorded; inspect the integration before retrying.'),
    jsonb_build_object(
      'execution_id', v_execution.id,
      'resource', v_execution.resource,
      'action', v_execution.action,
      'target_ref', v_execution.target_ref,
      'provider_reference', v_execution.provider_reference,
      'status', v_execution.status,
      'failure_code', v_execution.failure_code
    )
  );

  return jsonb_build_object('updated',true,'execution',to_jsonb(v_execution));
end;
$$;

revoke all on function public.gigo_consume_whop_action_approval(uuid,uuid,text,text,text,text,text,bigint,text) from public, anon, authenticated;
revoke all on function public.gigo_finish_whop_action_execution(uuid,uuid,text,text,text,text) from public, anon, authenticated;
grant execute on function public.gigo_consume_whop_action_approval(uuid,uuid,text,text,text,text,text,bigint,text) to service_role;
grant execute on function public.gigo_finish_whop_action_execution(uuid,uuid,text,text,text,text) to service_role;

comment on table public.whop_action_executions is
  'Append-oriented execution ledger for explicit, owner-approved Whop actions. Does not enable autonomous financial execution.';
comment on column public.approval_requests.whop_consumed_at is
  'Single-use consumption timestamp for a Whop approval; only the service-role approval-consumption RPC may set it.';
comment on function public.gigo_consume_whop_action_approval(uuid,uuid,text,text,text,text,text,bigint,text) is
  'Service-role-only atomic consumption of a pending-free, approved, unexpired, exact-parameter Whop action approval.';
comment on function public.gigo_finish_whop_action_execution(uuid,uuid,text,text,text,text) is
  'Service-role-only finalization of a Whop execution with bounded outcome metadata and durable Operations Centre audit.';
