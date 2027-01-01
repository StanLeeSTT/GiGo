-- Allow the trusted scheduled worker to create owner-bound workflows.
-- This wrapper is callable only with the private Supabase service-role credential.
create or replace function public.gigo_create_agent_workflow(
  p_user_id uuid,
  p_name text,
  p_description text,
  p_idempotency_key text,
  p_plan jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'workflow owner is required' using errcode = '22023';
  end if;

  -- Reuse the same owner-authenticated atomic validator. The identity is
  -- transaction-local and cannot leak to a later request.
  perform set_config('request.jwt.claim.sub', p_user_id::text, true);
  return public.gigo_create_workflow(p_name, p_description, p_idempotency_key, p_plan);
end;
$$;

revoke all on function public.gigo_create_agent_workflow(uuid,text,text,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.gigo_create_agent_workflow(uuid,text,text,text,jsonb) to service_role;

comment on function public.gigo_create_agent_workflow(uuid,text,text,text,jsonb) is
  'Service-role-only wrapper for scheduled AI Brain workflow creation. Binds the explicit owner ID to the existing authenticated workflow validator within the current transaction.';
