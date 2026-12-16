-- Permit only the reviewed private SearXNG and official YouTube Data API adapters
-- to pass the service-role provider health gate. This does not register or enable providers.

-- Migrate any existing owner-scoped SearXNG registration away from the retired
-- remote URL/token contract without changing its owner or enabled status.
update public.collection_providers
set display_name = 'GiGo Private SearXNG Search',
    access_mode = 'self_hosted',
    configuration = jsonb_build_object(
      'execution_mode', 'batch_runner',
      'runner', 'github_actions',
      'adapter_key', 'searxng',
      'adapter_version', 1,
      'network_policy', 'runner_loopback_http',
      'authentication', 'none'
    ),
    quota_state = coalesce(quota_state, '{}'::jsonb) || '{"state":"ephemeral_github_runner","max_concurrent_runs":1}'::jsonb
where provider_key = 'searxng'
  and status in ('configured','degraded','healthy');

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

  if p_check_version = 'safe-http-batch-v1' then
    update public.collection_providers set status='healthy', last_health_check_at=now(), last_error_code=null
    where id=p_provider_id and provider_key='gigo_safe_http_batch' and status in ('configured','degraded','healthy')
      and provider_type='web_crawl' and access_mode='public_web_permitted'
      and capabilities @> '["web_fetch"]'::jsonb
      and configuration @> '{"execution_mode":"batch_runner","runner":"github_actions","adapter_key":"gigo_safe_http_batch","adapter_version":1,"network_policy":"public_https_only","authentication":"none"}'::jsonb;
  elsif p_check_version = 'apify-web-scraper-v1' then
    update public.collection_providers set status='healthy', last_health_check_at=now(), last_error_code=null
    where id=p_provider_id and provider_key='apify' and status in ('configured','degraded','healthy')
      and provider_type='web_crawl' and access_mode='external_service' and capabilities @> '["web_fetch"]'::jsonb
      and configuration @> '{"execution_mode":"batch_runner","runner":"github_actions","adapter_key":"apify","adapter_version":1,"network_policy":"public_https_only","authentication":"bearer_secret","credential_ref":"APIFY_API_TOKEN"}'::jsonb;
  elsif p_check_version = 'decodo-web-data-api-v1' then
    update public.collection_providers set status='healthy', last_health_check_at=now(), last_error_code=null
    where id=p_provider_id and provider_key='decodo' and status in ('configured','degraded','healthy')
      and provider_type='web_crawl' and access_mode='external_service' and capabilities @> '["web_fetch"]'::jsonb
      and configuration @> '{"execution_mode":"batch_runner","runner":"github_actions","adapter_key":"decodo","adapter_version":1,"network_policy":"public_https_only","authentication":"bearer_secret","credential_ref":"DECODO_API_KEY"}'::jsonb;
  elsif p_check_version = 'searxng-json-v1' then
    update public.collection_providers set status='healthy', last_health_check_at=now(), last_error_code=null
    where id=p_provider_id and provider_key='searxng' and status in ('configured','degraded','healthy')
      and provider_type='search' and access_mode='self_hosted' and capabilities @> '["web_search"]'::jsonb
      and configuration @> '{"execution_mode":"batch_runner","runner":"github_actions","adapter_key":"searxng","adapter_version":1,"network_policy":"runner_loopback_http","authentication":"none"}'::jsonb;
  elsif p_check_version = 'youtube-data-api-v1' then
    update public.collection_providers set status='healthy', last_health_check_at=now(), last_error_code=null
    where id=p_provider_id and provider_key='youtube_data_api' and status in ('configured','degraded','healthy')
      and provider_type='social_api' and access_mode='external_service'
      and capabilities @> '["social_discovery","social_metrics","video_metadata","lead_discovery"]'::jsonb
      and configuration @> '{"execution_mode":"batch_runner","runner":"github_actions","adapter_key":"youtube_data_api","adapter_version":1,"network_policy":"google_official_api","authentication":"api_key","credential_ref":"YOUTUBE_DATA_API_KEY"}'::jsonb;
  else
    raise exception 'unsupported collection health check' using errcode = '22023';
  end if;
  return found;
end;
$$;

revoke all on function public.gigo_set_collection_provider_health(uuid, text) from public, anon, authenticated;
grant execute on function public.gigo_set_collection_provider_health(uuid, text) to service_role;
comment on function public.gigo_set_collection_provider_health(uuid, text) is
  'Service-role-only promotion after a fixed provider-specific credential and runner health check.';
