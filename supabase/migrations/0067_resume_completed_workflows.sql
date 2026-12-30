-- Resume a paused workflow into its true aggregate state.
-- An in-flight read-only step is allowed to finish while paused. If it was
-- the final step, the finish RPC intentionally preserves the paused state;
-- resume must therefore detect that all steps are already complete.
create or replace function public.gigo_control_workflow(
  p_workflow_id uuid,
  p_action text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  workflow_row public.workflows%rowtype;
  next_status text;
  active_step_remains boolean := false;
  audit_decision text := 'completed';
  audit_reason text;
begin
  if owner_id is null then
    raise exception 'authenticated owner session required' using errcode = '28000';
  end if;
  if p_workflow_id is null or p_action is null
    or p_action not in ('pause','resume','cancel') then
    raise exception 'invalid workflow control request' using errcode = '22023';
  end if;

  select * into workflow_row
    from public.workflows
    where id = p_workflow_id and user_id = owner_id
    for update;
  if not found then
    raise exception 'workflow not found in this workspace' using errcode = 'P0002';
  end if;

  if p_action = 'pause' then
    if workflow_row.status not in ('queued','running','paused') then
      raise exception 'only queued or running workflows can be paused' using errcode = '55000';
    end if;
    next_status := 'paused';
    audit_reason := 'WORKFLOW_PAUSED';
    update public.workflows
      set status = next_status, updated_at = now()
      where id = p_workflow_id and user_id = owner_id;
  elsif p_action = 'resume' then
    if workflow_row.status <> 'paused' then
      raise exception 'only paused workflows can be resumed' using errcode = '55000';
    end if;
    if exists (
      select 1 from public.workflow_steps
      where workflow_id = p_workflow_id and user_id = owner_id
        and status in ('failed','blocked','cancelled')
    ) then
      raise exception 'workflow has failed, blocked or cancelled steps; replan or repair it before resuming' using errcode = '55000';
    end if;

    -- A final in-flight step may have completed while the workflow was paused.
    -- Prefer active work, then remaining pending work, otherwise complete now.
    next_status := case
      when exists (
        select 1 from public.workflow_steps
        where workflow_id = p_workflow_id and user_id = owner_id and status = 'processing'
      ) then 'running'
      when exists (
        select 1 from public.workflow_steps
        where workflow_id = p_workflow_id and user_id = owner_id and status = 'pending'
      ) then 'queued'
      else 'completed'
    end;
    audit_reason := case
      when next_status = 'completed' then 'WORKFLOW_RESUMED_ALREADY_COMPLETE'
      else 'WORKFLOW_RESUMED'
    end;
    update public.workflows
      set status = next_status,
          finished_at = case when next_status = 'completed' then coalesce(finished_at, now()) else null end,
          updated_at = now()
      where id = p_workflow_id and user_id = owner_id;
  else
    if workflow_row.status not in ('queued','running','paused') then
      raise exception 'only queued, running or paused workflows can be cancelled' using errcode = '55000';
    end if;
    next_status := 'cancelled';
    audit_reason := 'WORKFLOW_CANCELLED';
    update public.workflows
      set status = next_status, finished_at = now(), updated_at = now()
      where id = p_workflow_id and user_id = owner_id;
    update public.workflow_steps
      set status = 'cancelled', finished_at = now(),
          last_error = 'Workflow cancelled by its owner.'
      where workflow_id = p_workflow_id and user_id = owner_id and status = 'pending';
    select exists (
      select 1 from public.workflow_steps
      where workflow_id = p_workflow_id and user_id = owner_id and status = 'processing'
    ) into active_step_remains;
  end if;

  insert into public.autonomy_audit_events(
    user_id,tool_name,action_class,decision,reason_code,target_ref,idempotency_key,result_summary
  ) values (
    owner_id,
    'workflows_' || p_action,
    'internal_execute',
    audit_decision,
    audit_reason,
    p_workflow_id::text,
    'workflow-control:' || p_workflow_id::text || ':' || p_action || ':' || txid_current()::text,
    case
      when p_action = 'cancel' and active_step_remains
        then 'Workflow cancelled. An already-processing read-only step may finish; no further steps will be claimed.'
      when p_action = 'resume' and next_status = 'completed'
        then 'Workflow resumed into completed state because every step had already completed while paused.'
      else 'Owner changed workflow state to ' || next_status || '.'
    end
  );

  return jsonb_build_object(
    'workflow_id',p_workflow_id,
    'action',p_action,
    'status',next_status,
    'active_step_may_finish',active_step_remains
  );
end;
$$;

revoke all on function public.gigo_control_workflow(uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.gigo_control_workflow(uuid,text) to authenticated;

comment on function public.gigo_control_workflow(uuid,text) is
  'Owner-authenticated pause/resume/cancel controls for durable workflows. Resume reconciles completed in-flight work and writes an autonomy audit event.';
