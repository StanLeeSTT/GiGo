-- Extend the service-role-only provider health gate to verified Apify and Decodo adapters.
-- Health checks validate credentials against official endpoints before promoting a
-- manually registered provider. They never store or return provider credentials.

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
    update public.collection_providers
      set status = 'healthy', last_health_check_at = now(), last_error_code = null
      where id = p_provider_id
        and provider_key = 'gigo_safe_http_batch'
        and status in ('configured','degraded','healthy')
        and provider_type = 'web_crawl'
        and access_mode = 'public_web_permitted'
        and capabilities @> '["web_fetch"]'::jsonb
        and configuration @> '{"execution_mode":"batch_runner","runner":"github_actions","adapter_key":"gigo_safe_http_batch","adapter_version":1,"network_policy":"public_https_only","authentication":"none"}'::jsonb;

  elsif p_check_version = 'apify-web-scraper-v1' then
    update public.collection_providers
      set status = 'healthy', last_health_check_at = now(), last_error_code = null
      where id = p_provider_id
        and provider_key = 'apify'
        and status in ('configured','degraded','healthy')
        and provider_type = 'web_crawl'
        and access_mode = 'external_service'
        and capabilities @> '["web_fetch"]'::jsonb
        and configuration @> '{"execution_mode":"batch_runner","runner":"github_actions","adapter_key":"apify","adapter_version":1,"network_policy":"public_https_only","authentication":"bearer_secret","credential_ref":"APIFY_API_TOKEN"}'::jsonb;

  elsif p_check_version = 'decodo-web-data-api-v1' then
    update public.collection_providers
      set status = 'healthy', last_health_check_at = now(), last_error_code = null
      where id = p_provider_id
        and provider_key = 'decodo'
        and status in ('configured','degraded','healthy')
        and provider_type = 'web_crawl'
        and access_mode = 'external_service'
        and capabilities @> '["web_fetch"]'::jsonb
        and configuration @> '{"execution_mode":"batch_runner","runner":"github_actions","adapter_key":"decodo","adapter_version":1,"network_policy":"public_https_only","authentication":"bearer_secret","credential_ref":"DECODO_API_KEY"}'::jsonb;

  else
    raise exception 'unsupported collection health check' using errcode = '22023';
  end if;

  return found;
end;
$$;

revoke all on function public.gigo_set_collection_provider_health(uuid, text) from public, anon, authenticated;
grant execute on function public.gigo_set_collection_provider_health(uuid, text) to service_role;

comment on function public.gigo_set_collection_provider_health(uuid, text) is
  'Service-role-only promotion after a fixed, provider-specific credential and runner health check.';
