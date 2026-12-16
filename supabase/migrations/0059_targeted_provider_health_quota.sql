-- One-shot, quota-aware reservation for a manually requested Decodo credential probe.
-- This is deliberately separate from collection-job reservations: it cannot claim or run a collection job.
create or replace function public.gigo_reserve_collection_provider_health_usage(p_provider_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  provider_row public.collection_providers%rowtype;
  policy_row public.collection_provider_quota_policies%rowtype;
  target_period date := date_trunc('month', now())::date;
  new_total integer;
begin
  if p_provider_id is null then
    raise exception 'provider health quota reservation requires a provider ID' using errcode = '22023';
  end if;

  select * into provider_row
  from public.collection_providers
  where id = p_provider_id
  for update;

  if not found or provider_row.provider_key <> 'decodo' then
    raise exception 'health quota reservation is restricted to a registered Decodo provider' using errcode = '42501';
  end if;

  select * into policy_row
  from public.collection_provider_quota_policies
  where user_id = provider_row.user_id and provider_key = 'decodo'
  for update;

  if not found or not policy_row.enabled or policy_row.monthly_request_limit < 1 then
    raise exception 'Decodo monthly request quota is not enabled' using errcode = '55000';
  end if;

  insert into public.collection_provider_usage_monthly(user_id, provider_key, period_start, requests_reserved)
  values(provider_row.user_id, 'decodo', target_period, 0)
  on conflict(user_id, provider_key, period_start) do nothing;

  update public.collection_provider_usage_monthly
  set requests_reserved = requests_reserved + 1, updated_at = now()
  where user_id = provider_row.user_id
    and provider_key = 'decodo'
    and period_start = target_period
    and requests_reserved + 1 <= policy_row.monthly_request_limit
  returning requests_reserved into new_total;

  if new_total is null then
    raise exception 'Decodo monthly request quota exhausted' using errcode = '54000';
  end if;

  return jsonb_build_object(
    'reserved', true,
    'provider_key', 'decodo',
    'period_start', target_period,
    'requests_reserved', new_total,
    'requests_remaining', policy_row.monthly_request_limit - new_total
  );
end;
$$;

revoke all on function public.gigo_reserve_collection_provider_health_usage(uuid) from public, anon, authenticated;
grant execute on function public.gigo_reserve_collection_provider_health_usage(uuid) to service_role;
comment on function public.gigo_reserve_collection_provider_health_usage(uuid) is
  'Atomically reserves exactly one Decodo monthly request for an owner-triggered credential health probe. It cannot create or claim collection jobs.';
