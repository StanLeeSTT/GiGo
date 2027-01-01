-- Remove default-privilege direct grants from application roles.
-- The two RPCs are intended to run only with an authenticated owner JWT.
revoke all on function public.gigo_get_or_create_assistant_message(uuid, uuid, text)
  from public, anon, service_role;
grant execute on function public.gigo_get_or_create_assistant_message(uuid, uuid, text)
  to authenticated;

revoke all on function public.gigo_create_task(text, uuid, text, text, text, timestamptz)
  from public, anon, service_role;
grant execute on function public.gigo_create_task(text, uuid, text, text, text, timestamptz)
  to authenticated;

-- Trigger functions are invoked by their table trigger, never by API roles.
revoke all on function public.prevent_task_idempotency_mutation()
  from public, anon, authenticated, service_role;
