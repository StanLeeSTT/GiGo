-- Serialize workflow claims with owner pause/resume/cancel controls. Lock both
-- the candidate step and parent workflow row; SKIP LOCKED prevents a claim from
-- slipping through while a lifecycle RPC holds the workflow row lock. Owner
-- observe policy is still checked in SQL and rechecked by the Worker.
create or replace function public.gigo_claim_workflow_step(p_lease_seconds integer default 120)
returns setof public.workflow_steps
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Exhausted leases become terminal rather than being replayed forever.
  update public.workflow_steps
    set status = 'failed',
        lease_token = null,
        lease_expires_at = null,
        finished_at = now(),
        last_error = coalesce(last_error, 'Workflow step lease expired after the maximum attempts.')
    where status = 'processing'
      and lease_expires_at <= now()
      and attempt_count >= max_attempts;

  -- A dependent step cannot run after one of its prerequisites failed.
  update public.workflow_steps as step
    set status = 'blocked',
        finished_at = now(),
        last_error = 'A required dependency did not complete.'
    where step.status = 'pending'
      and exists (
        select 1
        from unnest(step.depends_on) as dependency(step_key)
        join public.workflow_steps as parent_step
          on parent_step.workflow_id = step.workflow_id
         and parent_step.step_key = dependency.step_key
        where parent_step.status in ('failed','blocked','cancelled')
      );

  update public.workflows as workflow
    set status = case
          when exists (select 1 from public.workflow_steps s where s.workflow_id = workflow.id and s.status = 'failed') then 'failed'
          else 'blocked'
        end,
        finished_at = now()
    where workflow.status in ('queued','running')
      and exists (select 1 from public.workflow_steps s where s.workflow_id = workflow.id and s.status in ('failed','blocked'));

  return query
    with candidate as (
      select step.id
      from public.workflow_steps as step
      join public.workflows as workflow
        on workflow.id = step.workflow_id
       and workflow.user_id = step.user_id
      -- Do not consume attempts or leases while the owner has paused GiGo
      -- or has not explicitly enabled non-approval observe scope.
      join public.autonomy_control_state as control
        on control.user_id = workflow.user_id
       and control.is_paused = false
      join public.autonomy_policies as policy
        on policy.user_id = workflow.user_id
       and policy.scope = 'observe'
       and policy.enabled = true
       and policy.require_approval = false
      where workflow.status in ('queued','running')
        and step.attempt_count < step.max_attempts
        and step.run_after <= now()
        and (
          step.status = 'pending'
          or (step.status = 'processing' and step.lease_expires_at <= now())
        )
        and not exists (
          select 1
          from unnest(step.depends_on) as dependency(step_key)
          left join public.workflow_steps as prerequisite
            on prerequisite.workflow_id = step.workflow_id
           and prerequisite.step_key = dependency.step_key
          where prerequisite.id is null
             or prerequisite.status <> 'completed'
        )
      order by workflow.created_at, step.created_at
      for update of step, workflow skip locked
      limit 1
    ),
    claimed as (
      update public.workflow_steps as step
        set status = 'processing',
            attempt_count = step.attempt_count + 1,
            lease_token = gen_random_uuid(),
            lease_expires_at = now() + make_interval(secs => greatest(30, least(coalesce(p_lease_seconds, 120), 600))),
            started_at = coalesce(step.started_at, now()),
            finished_at = null,
            last_error = null
      from candidate
      where step.id = candidate.id
      returning step.*
    ),
    touched_workflow as (
      update public.workflows as workflow
        set status = 'running',
            started_at = coalesce(workflow.started_at, now()),
            finished_at = null
      from claimed
      where workflow.id = claimed.workflow_id
        and workflow.user_id = claimed.user_id
        and workflow.status in ('queued','running')
      returning workflow.id
    )
    select claimed.* from claimed;
end;
$$;


revoke all on function public.gigo_claim_workflow_step(integer) from public, anon, authenticated, service_role;
grant execute on function public.gigo_claim_workflow_step(integer) to service_role;

comment on function public.gigo_claim_workflow_step(integer) is
  'Atomically claims one dependency-ready read-only workflow step only when its workflow is active, owner is unpaused and current observe policy is enabled without approval. Locks the parent workflow row with SKIP LOCKED to serialize against pause/resume/cancel controls; service-role only.';
