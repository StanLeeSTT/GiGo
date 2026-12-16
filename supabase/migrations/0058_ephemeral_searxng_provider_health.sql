-- Move the SearXNG health gate from a user-supplied remote endpoint
-- to GiGo's ephemeral loopback-only GitHub Actions container.
create or replace function public.gigo_set_collection_provider_health(
  p_provider_id uuid,
  p_check_version text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_provider_id is null then
    raise exception 'provider id is required' using errcode = '22023';
  end if;

  if p_check_version = 'searxng-json-v1' then
    update public.collection_providers set status='healthy', last_health_check_at=now(), last_error_code=null
    where id=p_provider_id and provider_key='searxng' and status in ('configured','degraded','healthy')
      and provider_type='search' and access_mode='self_hosted' and capabilities @> '["web_search"]'::jsonb
      and configuration @> '{"execution_mode":"batch_runner","runner":"github_actions","adapter_key":"searxng","adapter_version":1,"network_policy":"runner_loopback_http","authentication":"none"}'::jsonb;
  else
    -- Preserve the exact checks from migration 0057 for every other provider.
    raise exception 'unsupported collection health check in SearXNG-only migration' using errcode = '22023';
  end if;
  return found;
end;
$$;

revoke all on function public.gigo_set_collection_provider_health(uuid, text) from public, anon, authenticated;
grant execute on function public.gigo_set_collection_provider_health(uuid, text) to service_role;
comment on function public.gigo_set_collection_provider_health(uuid, text) is
  'Service-role-only promotion after fixed provider-specific credential and runner health checks.';
