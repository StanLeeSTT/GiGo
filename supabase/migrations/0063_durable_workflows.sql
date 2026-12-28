-- Durable, owner-scoped internal workflow plans and leased step execution.
-- This migration creates storage and narrow service-role RPCs only. It does not
-- activate a Worker executor, apply itself to production, or enable external actions.

create table if not exists public.workflows (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  description text check (description is null or char_length(description) <= 2000),
  status text not null default 'queued'
    check (status in ('queued','running','paused','completed','failed','blocked','cancelled')),
  plan_version integer not null default 1 check (plan_version = 1),
  plan jsonb not null check (jsonb_typeof(plan) = 'object'),
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 160),
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key),
  unique (id, user_id),
  constraint workflow_finish_state check (
    (status in ('completed','failed','blocked','cancelled') and finished_at is not null)
    or (status not in ('completed','failed','blocked','cancelled') and finished_at is null)
  )
);

create table if not exists public.workflow_steps (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  step_key text not null check (step_key ~ '^[a-z][a-z0-9_-]{0,63}$'),
  action_name text not null check (action_name ~ '^[a-z][a-z0-9_.-]{0,95}$'),
  action_class text not null check (action_class in ('observe','analyse','draft','internal_execute')),
  input jsonb not null default '{}'::jsonb check (jsonb_typeof(input) = 'object'),
  depends_on text[] not null default '{}'::text[],
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 160),
  status text not null default 'pending'
    check (status in ('pending','processing','completed','failed','blocked','cancelled')),
  attempt_count integer not null default 0 check (attempt_count between 0 and 5),
  max_attempts integer not null default 3 check (max_attempts between 1 and 5),
  run_after timestamptz not null default now(),
  lease_token uuid,
  lease_expires_at timestamptz,
  result jsonb not null default '{}'::jsonb check (jsonb_typeof(result) = 'object'),
  evidence jsonb not null default '{}'::jsonb check (jsonb_typeof(evidence) = 'object'),
  last_error text check (last_error is null or char_length(last_error) <= 1000),
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workflow_step_parent_owner_fk
    foreign key (workflow_id, user_id) references public.workflows(id, user_id) on delete cascade,
  unique (workflow_id, step_key),
  unique (user_id, idempotency_key),
  constraint workflow_step_lease_consistency check (
    (status = 'processing' and lease_token is not null and lease_expires_at is not null)
    or (status <> 'processing' and lease_token is null and lease_expires_at is null)
  ),
  constraint workflow_step_finish_consistency check (
    (status in ('completed','failed','blocked','cancelled') and finished_at is not null)
    or (status in ('pending','processing') and finished_at is null)
  )
);

create index if not exists workflows_owner_recent_idx
  on public.workflows(user_id, created_at desc);
create index if not exists workflows_status_recent_idx
  on public.workflows(status, created_at);
create index if not exists workflow_steps_claim_idx
  on public.workflow_steps(status, run_after, created_at);
create index if not exists workflow_steps_parent_idx
  on public.workflow_steps(workflow_id, status, created_at);
create index if not exists workflow_steps_lease_idx
  on public.workflow_steps(lease_expires_at)
  where status = 'processing';

alter table public.workflows enable row level security;
alter table public.workflow_steps enable row level security;

drop policy if exists workflows_owner_select on public.workflows;
create policy workflows_owner_select on public.workflows
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists workflow_steps_owner_select on public.workflow_steps;
create policy workflow_steps_owner_select on public.workflow_steps
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on table public.workflows, public.workflow_steps from public, anon, authenticated, service_role;
grant select on table public.workflows, public.workflow_steps to authenticated;
grant select, insert, update, delete on table public.workflows, public.workflow_steps to service_role;

drop trigger if exists workflows_set_updated_at on public.workflows;
create trigger workflows_set_updated_at before update on public.workflows
  for each row execute function public.set_updated_at();
drop trigger if exists workflow_steps_set_updated_at on public.workflow_steps;
create trigger workflow_steps_set_updated_at before update on public.workflow_steps
  for each row execute function public.set_updated_at();

-- Claim one eligible step. Expired leases are reclaimable with a new token;
-- stale workers cannot finish after a different worker has acquired the step.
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
      for update of step skip locked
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

-- Complete, fail, block or safely retry a step only when the caller still owns
-- its active lease. Retry delay is bounded and exhausted retries become failed.
create or replace function public.gigo_finish_workflow_step(
  p_step_id uuid,
  p_lease_token uuid,
  p_outcome text,
  p_result jsonb default '{}'::jsonb,
  p_evidence jsonb default '{}'::jsonb,
  p_error text default null,
  p_retry_delay_seconds integer default 300
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  step_row public.workflow_steps%rowtype;
  final_outcome text := p_outcome;
begin
  if final_outcome is null or final_outcome not in ('completed','retry','failed','blocked') then
    raise exception 'unsupported workflow step outcome' using errcode = '22023';
  end if;
  if p_result is not null and jsonb_typeof(p_result) <> 'object' then
    raise exception 'workflow result must be a JSON object' using errcode = '22023';
  end if;
  if p_evidence is not null and jsonb_typeof(p_evidence) <> 'object' then
    raise exception 'workflow evidence must be a JSON object' using errcode = '22023';
  end if;
  if p_error is not null and char_length(p_error) > 1000 then
    raise exception 'workflow error exceeds 1000 characters' using errcode = '22023';
  end if;

  select * into step_row
    from public.workflow_steps
    where id = p_step_id
    for update;
  if not found
    or step_row.status <> 'processing'
    or step_row.lease_token is distinct from p_lease_token
    or step_row.lease_expires_at <= now() then
    return false;
  end if;

  if final_outcome = 'retry' and step_row.attempt_count >= step_row.max_attempts then
    final_outcome := 'failed';
  end if;

  update public.workflow_steps
    set status = case when final_outcome = 'retry' then 'pending' else final_outcome end,
        run_after = case when final_outcome = 'retry'
          then now() + make_interval(secs => greatest(5, least(coalesce(p_retry_delay_seconds, 300), 3600)))
          else run_after end,
        result = case when final_outcome = 'completed' then coalesce(p_result, '{}'::jsonb) else result end,
        evidence = case when final_outcome = 'completed' then coalesce(p_evidence, '{}'::jsonb) else evidence end,
        last_error = case when final_outcome = 'completed' then null else left(coalesce(p_error, 'Workflow step did not complete.'), 1000) end,
        lease_token = null,
        lease_expires_at = null,
        finished_at = case when final_outcome = 'retry' then null else now() end
    where id = step_row.id;

  update public.workflows as workflow
    set status = case
          when exists (
            select 1 from public.workflow_steps s
            where s.workflow_id = workflow.id and s.status = 'failed'
          ) then 'failed'
          when exists (
            select 1 from public.workflow_steps s
            where s.workflow_id = workflow.id and s.status = 'blocked'
          ) then 'blocked'
          when not exists (
            select 1 from public.workflow_steps s
            where s.workflow_id = workflow.id and s.status <> 'completed'
          ) then 'completed'
          else 'running'
        end,
        finished_at = case
          when exists (
            select 1 from public.workflow_steps s
            where s.workflow_id = workflow.id and s.status in ('failed','blocked')
          ) or not exists (
            select 1 from public.workflow_steps s
            where s.workflow_id = workflow.id and s.status <> 'completed'
          ) then now()
          else null
        end
    where workflow.id = step_row.workflow_id
      and workflow.user_id = step_row.user_id
      and workflow.status in ('queued','running');

  return true;
end;
$$;

revoke all on function public.gigo_claim_workflow_step(integer) from public, anon, authenticated, service_role;
revoke all on function public.gigo_finish_workflow_step(uuid,uuid,text,jsonb,jsonb,text,integer) from public, anon, authenticated, service_role;
grant execute on function public.gigo_claim_workflow_step(integer) to service_role;
grant execute on function public.gigo_finish_workflow_step(uuid,uuid,text,jsonb,jsonb,text,integer) to service_role;

comment on table public.workflows is
  'Owner-private durable workflow plans. The plan itself never grants action permission.';
comment on table public.workflow_steps is
  'Owner-private workflow steps with dependency, attempt, idempotency, result and expiring lease state.';
comment on function public.gigo_claim_workflow_step(integer) is
  'Atomically claims one eligible internal workflow step with a bounded expiring lease; service-role only.';
comment on function public.gigo_finish_workflow_step(uuid,uuid,text,jsonb,jsonb,text,integer) is
  'Finalizes a workflow step only for its current unexpired lease token; service-role only.';
