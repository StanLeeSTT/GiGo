begin;

-- These SECURITY DEFINER functions are internal trigger handlers, not public RPCs.
-- Existing triggers continue to invoke them; API roles must not call them directly.
revoke execute on function public.gigo_check_research_document_owner() from public, anon, authenticated;
revoke execute on function public.gigo_check_research_evidence_ownership() from public, anon, authenticated;
revoke execute on function public.gigo_enforce_outreach_copy_policy() from public, anon, authenticated;
revoke execute on function public.gigo_guard_outreach_send_eligibility() from public, anon, authenticated;
revoke execute on function public.gigo_schedule_next_outreach_followup() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- The shared timestamp helper is also trigger-only and runs with invoker privileges.
revoke execute on function public.set_updated_at() from public, anon, authenticated;
alter function public.set_updated_at() set search_path = pg_catalog;

-- Fail the migration if any intended privilege change did not take effect or a
-- trigger binding is unexpectedly missing. Keep the owner-authenticated RPCs intact.
do $verify$
declare
  v_name text;
  v_signature text;
  v_config text[];
begin
  foreach v_name in array array[
    'gigo_check_research_document_owner',
    'gigo_check_research_evidence_ownership',
    'gigo_enforce_outreach_copy_policy',
    'gigo_guard_outreach_send_eligibility',
    'gigo_schedule_next_outreach_followup',
    'handle_new_user',
    'set_updated_at'
  ] loop
    v_signature := format('public.%I()', v_name);
    if has_function_privilege('anon', v_signature, 'EXECUTE')
      or has_function_privilege('authenticated', v_signature, 'EXECUTE') then
      raise exception 'API role still has EXECUTE on trigger-only function %', v_signature;
    end if;
    if not exists (
      select 1 from pg_trigger
      where tgfoid = to_regprocedure(v_signature) and not tgisinternal
    ) then
      raise exception 'Expected trigger binding is missing for %', v_signature;
    end if;
  end loop;

  select proconfig into v_config
  from pg_proc where oid = 'public.set_updated_at()'::regprocedure;
  if not coalesce(v_config @> array['search_path=pg_catalog'], false) then
    raise exception 'set_updated_at must use a fixed pg_catalog search_path';
  end if;

  if not has_function_privilege('authenticated',
      'public.gigo_operations_mutate(text,text,uuid,jsonb)', 'EXECUTE')
    or not has_function_privilege('authenticated',
      'public.gigo_set_autonomy_pause(boolean,text)', 'EXECUTE') then
    raise exception 'Owner-authenticated Operations Centre RPC privileges were unexpectedly changed';
  end if;
end;
$verify$;

commit;
