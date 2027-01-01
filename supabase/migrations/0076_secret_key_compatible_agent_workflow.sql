-- New Supabase secret API keys authenticate directly as the service_role
-- Postgres role but are not JWTs and do not populate request.jwt.claim.role.
-- Keep this SECURITY DEFINER wrapper executable only by service_role; the
-- function ACL is the authorization boundary. Bind the explicit owner ID to
-- the existing owner-authenticated validator in this transaction.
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
  if p_user_id is null then
    raise exception 'workflow owner is required' using errcode = '22023';
  end if;

  perform set_config('request.jwt.claim.sub', p_user_id::text, true);
  return public.gigo_create_workflow(p_name, p_description, p_idempotency_key, p_plan);
end;
$$;

revoke all on function public.gigo_create_agent_workflow(uuid,text,text,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.gigo_create_agent_workflow(uuid,text,text,text,jsonb) to service_role;

comment on function public.gigo_create_agent_workflow(uuid,text,text,text,jsonb) is
  'Service-role-only wrapper for scheduled AI Brain workflow creation. Uses the service_role EXECUTE grant for authorization (compatible with non-JWT Supabase secret API keys) and binds the explicit owner ID to the existing authenticated workflow validator within the current transaction.';
