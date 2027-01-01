-- Owner-authenticated, atomic creation of validated internal workflow plans.
-- The function is SECURITY DEFINER only because the workflow tables are
-- server-write-only; it binds every row to auth.uid() and enforces an action allowlist.

create or replace function public.gigo_create_workflow(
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
declare
  owner_id uuid := auth.uid();
  step_value jsonb;
  dependency_value jsonb;
  step_id text;
  step_action text;
  step_key text;
  step_input jsonb;
  dependencies jsonb;
  workflow_id uuid;
  existing_plan jsonb;
  existing_name text;
  existing_description text;
  existing_status text;
  step_count integer;
begin
  if owner_id is null then
    raise exception 'authenticated owner session required' using errcode = '28000';
  end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 160 then
    raise exception 'workflow name must contain 1 to 160 characters' using errcode = '22023';
  end if;
  if p_description is not null and char_length(p_description) > 2000 then
    raise exception 'workflow description exceeds 2000 characters' using errcode = '22023';
  end if;
  if p_idempotency_key is null or char_length(p_idempotency_key) not between 8 and 160 then
    raise exception 'workflow idempotency key must contain 8 to 160 characters' using errcode = '22023';
  end if;
  if jsonb_typeof(p_plan) is distinct from 'object'
    or p_plan->>'version' is distinct from '1'
    or jsonb_typeof(p_plan->'steps') is distinct from 'array' then
    raise exception 'workflow plan must be version 1 with a steps array' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_object_keys(p_plan) as fields(field_name)
    where field_name not in ('version','steps')
  ) then
    raise exception 'unsupported workflow plan field' using errcode = '22023';
  end if;
  select jsonb_array_length(p_plan->'steps') into step_count;
  if step_count < 1 or step_count > 20 then
    raise exception 'workflow must contain 1 to 20 steps' using errcode = '22023';
  end if;

  for step_value in select value from jsonb_array_elements(p_plan->'steps') as item(value)
  loop
    if jsonb_typeof(step_value) <> 'object' then
      raise exception 'workflow step must be an object' using errcode = '22023';
    end if;
    if exists (
      select 1 from jsonb_object_keys(step_value) as fields(field_name)
      where field_name not in ('id','action','input','depends_on','idempotency_key')
    ) then
      raise exception 'unsupported workflow step field' using errcode = '22023';
    end if;

    step_id := step_value->>'id';
    step_action := step_value->>'action';
    step_key := step_value->>'idempotency_key';
    step_input := coalesce(step_value->'input','{}'::jsonb);
    dependencies := coalesce(step_value->'depends_on','[]'::jsonb);

    if step_id is null or step_id !~ '^[a-z][a-z0-9_-]{0,63}$' then
      raise exception 'invalid workflow step ID' using errcode = '22023';
    end if;
    if step_action is null or step_action not in (
      'projects_list','tasks_list','research_list','products_list',
      'partners_list','leads_list','offers_list','workspace_snapshot','tasks_update_status'
    ) then
      raise exception 'workflow action is not in the supported internal read-only allowlist' using errcode = '42501';
    end if;
    if jsonb_typeof(step_input) is distinct from 'object' then
      raise exception 'workflow step input must be an object' using errcode = '22023';
    end if;
    if step_action = 'tasks_update_status' then
      if (select count(*) from jsonb_object_keys(step_input)) <> 2
        or not (step_input ? 'task_id')
        or not (step_input ? 'status')
        or coalesce(step_input->>'task_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}
    if step_key is null or char_length(step_key) not between 8 and 160 then
      raise exception 'workflow step idempotency key must contain 8 to 160 characters' using errcode = '22023';
    end if;
    if jsonb_typeof(dependencies) is distinct from 'array' then
      raise exception 'workflow dependencies must be an array' using errcode = '22023';
    end if;
    for dependency_value in select value from jsonb_array_elements(dependencies) as dep(value)
    loop
      if jsonb_typeof(dependency_value) <> 'string'
        or dependency_value #>> '{}' !~ '^[a-z][a-z0-9_-]{0,63}$'
        or dependency_value #>> '{}' = step_id then
        raise exception 'invalid or self-referencing workflow dependency' using errcode = '22023';
      end if;
    end loop;
  end loop;

  if (
    select count(*) from jsonb_array_elements(p_plan->'steps') as item(value)
  ) <> (
    select count(distinct value->>'id') from jsonb_array_elements(p_plan->'steps') as item(value)
  ) then
    raise exception 'duplicate workflow step ID' using errcode = '22023';
  end if;

  if (
    select count(*) from jsonb_array_elements(p_plan->'steps') as item(value)
  ) <> (
    select count(distinct value->>'idempotency_key') from jsonb_array_elements(p_plan->'steps') as item(value)
  ) then
    raise exception 'duplicate workflow step idempotency key' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_plan->'steps') as item(value)
    cross join lateral jsonb_array_elements_text(coalesce(item.value->'depends_on','[]'::jsonb)) as dep(step_key)
    group by item.value->>'id', dep.step_key
    having count(*) > 1
  ) then
    raise exception 'duplicate workflow dependency' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_plan->'steps') as item(value)
    cross join lateral jsonb_array_elements_text(coalesce(item.value->'depends_on','[]'::jsonb)) as dep(step_key)
    where not exists (
      select 1 from jsonb_array_elements(p_plan->'steps') as candidate(value)
      where candidate.value->>'id' = dep.step_key
    )
  ) then
    raise exception 'workflow dependency does not exist' using errcode = '22023';
  end if;

  if exists (
    with recursive edges as (
      select item.value->>'id' as step_id, dep.step_key as dependency_id
      from jsonb_array_elements(p_plan->'steps') as item(value)
      cross join lateral jsonb_array_elements_text(coalesce(item.value->'depends_on','[]'::jsonb)) as dep(step_key)
    ),
    walk(start_id,current_id,path,cycle) as (
      select edge.step_id,edge.dependency_id,array[edge.step_id,edge.dependency_id],edge.step_id = edge.dependency_id
      from edges edge
      union all
      select walk.start_id,edge.dependency_id,walk.path || edge.dependency_id,edge.dependency_id = any(walk.path)
      from walk
      join edges edge on edge.step_id = walk.current_id
      where not walk.cycle
    )
    select 1 from walk where cycle
  ) then
    raise exception 'workflow dependency cycle detected' using errcode = '22023';
  end if;

  insert into public.workflows(user_id,name,description,status,plan_version,plan,idempotency_key)
  values(owner_id,btrim(p_name),p_description,'queued',1,p_plan,p_idempotency_key)
  on conflict (user_id,idempotency_key) do nothing
  returning id into workflow_id;

  if workflow_id is null then
    select id,plan,name,description,status
      into workflow_id,existing_plan,existing_name,existing_description,existing_status
      from public.workflows
      where user_id = owner_id and idempotency_key = p_idempotency_key;
    if existing_plan is distinct from p_plan
      or existing_name is distinct from btrim(p_name)
      or existing_description is distinct from p_description then
      raise exception 'workflow idempotency key was already used for a different plan' using errcode = '23505';
    end if;
    return jsonb_build_object('id',workflow_id,'status',existing_status,'already_exists',true,'step_count',step_count);
  end if;

  for step_value in select value from jsonb_array_elements(p_plan->'steps') as item(value)
  loop
    insert into public.workflow_steps(
      workflow_id,user_id,step_key,action_name,action_class,input,depends_on,idempotency_key
    ) values (
      workflow_id,
      owner_id,
      step_value->>'id',
      step_value->>'action',
      case when step_value->>'action' = 'tasks_update_status' then 'internal_execute' else 'observe' end,
      coalesce(step_value->'input','{}'::jsonb),
      array(select jsonb_array_elements_text(coalesce(step_value->'depends_on','[]'::jsonb))),
      'workflow:' || workflow_id::text || ':' || (step_value->>'id') || ':' || (step_value->>'idempotency_key')
    );
  end loop;

  return jsonb_build_object('id',workflow_id,'status','queued','already_exists',false,'step_count',step_count);
end;
$$;

revoke all on function public.gigo_create_workflow(text,text,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.gigo_create_workflow(text,text,text,jsonb) to authenticated;

comment on function public.gigo_create_workflow(text,text,text,jsonb) is
  'Owner-authenticated atomic creation of a bounded dependency-validated internal workflow plan with read-only and idempotent task-status steps. The function binds ownership to auth.uid() and rejects unsupported actions.';

        or coalesce(step_input->>'status','') not in ('todo','in_progress','blocked','done','cancelled') then
        raise exception 'tasks_update_status requires exactly a valid task_id and supported status' using errcode = '22023';
      end if;
    elsif step_input <> '{}'::jsonb then
      raise exception 'read-only workflow actions require empty input' using errcode = '22023';
    end if;
    if step_key is null or char_length(step_key) not between 8 and 160 then
      raise exception 'workflow step idempotency key must contain 8 to 160 characters' using errcode = '22023';
    end if;
    if jsonb_typeof(dependencies) is distinct from 'array' then
      raise exception 'workflow dependencies must be an array' using errcode = '22023';
    end if;
    for dependency_value in select value from jsonb_array_elements(dependencies) as dep(value)
    loop
      if jsonb_typeof(dependency_value) <> 'string'
        or dependency_value #>> '{}' !~ '^[a-z][a-z0-9_-]{0,63}$'
        or dependency_value #>> '{}' = step_id then
        raise exception 'invalid or self-referencing workflow dependency' using errcode = '22023';
      end if;
    end loop;
  end loop;

  if (
    select count(*) from jsonb_array_elements(p_plan->'steps') as item(value)
  ) <> (
    select count(distinct value->>'id') from jsonb_array_elements(p_plan->'steps') as item(value)
  ) then
    raise exception 'duplicate workflow step ID' using errcode = '22023';
  end if;

  if (
    select count(*) from jsonb_array_elements(p_plan->'steps') as item(value)
  ) <> (
    select count(distinct value->>'idempotency_key') from jsonb_array_elements(p_plan->'steps') as item(value)
  ) then
    raise exception 'duplicate workflow step idempotency key' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_plan->'steps') as item(value)
    cross join lateral jsonb_array_elements_text(coalesce(item.value->'depends_on','[]'::jsonb)) as dep(step_key)
    group by item.value->>'id', dep.step_key
    having count(*) > 1
  ) then
    raise exception 'duplicate workflow dependency' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_plan->'steps') as item(value)
    cross join lateral jsonb_array_elements_text(coalesce(item.value->'depends_on','[]'::jsonb)) as dep(step_key)
    where not exists (
      select 1 from jsonb_array_elements(p_plan->'steps') as candidate(value)
      where candidate.value->>'id' = dep.step_key
    )
  ) then
    raise exception 'workflow dependency does not exist' using errcode = '22023';
  end if;

  if exists (
    with recursive edges as (
      select item.value->>'id' as step_id, dep.step_key as dependency_id
      from jsonb_array_elements(p_plan->'steps') as item(value)
      cross join lateral jsonb_array_elements_text(coalesce(item.value->'depends_on','[]'::jsonb)) as dep(step_key)
    ),
    walk(start_id,current_id,path,cycle) as (
      select edge.step_id,edge.dependency_id,array[edge.step_id,edge.dependency_id],edge.step_id = edge.dependency_id
      from edges edge
      union all
      select walk.start_id,edge.dependency_id,walk.path || edge.dependency_id,edge.dependency_id = any(walk.path)
      from walk
      join edges edge on edge.step_id = walk.current_id
      where not walk.cycle
    )
    select 1 from walk where cycle
  ) then
    raise exception 'workflow dependency cycle detected' using errcode = '22023';
  end if;

  insert into public.workflows(user_id,name,description,status,plan_version,plan,idempotency_key)
  values(owner_id,btrim(p_name),p_description,'queued',1,p_plan,p_idempotency_key)
  on conflict (user_id,idempotency_key) do nothing
  returning id into workflow_id;

  if workflow_id is null then
    select id,plan,name,description,status
      into workflow_id,existing_plan,existing_name,existing_description,existing_status
      from public.workflows
      where user_id = owner_id and idempotency_key = p_idempotency_key;
    if existing_plan is distinct from p_plan
      or existing_name is distinct from btrim(p_name)
      or existing_description is distinct from p_description then
      raise exception 'workflow idempotency key was already used for a different plan' using errcode = '23505';
    end if;
    return jsonb_build_object('id',workflow_id,'status',existing_status,'already_exists',true,'step_count',step_count);
  end if;

  for step_value in select value from jsonb_array_elements(p_plan->'steps') as item(value)
  loop
    insert into public.workflow_steps(
      workflow_id,user_id,step_key,action_name,action_class,input,depends_on,idempotency_key
    ) values (
      workflow_id,
      owner_id,
      step_value->>'id',
      step_value->>'action',
      'observe',
      coalesce(step_value->'input','{}'::jsonb),
      array(select jsonb_array_elements_text(coalesce(step_value->'depends_on','[]'::jsonb))),
      'workflow:' || workflow_id::text || ':' || (step_value->>'id') || ':' || (step_value->>'idempotency_key')
    );
  end loop;

  return jsonb_build_object('id',workflow_id,'status','queued','already_exists',false,'step_count',step_count);
end;
$$;

revoke all on function public.gigo_create_workflow(text,text,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.gigo_create_workflow(text,text,text,jsonb) to authenticated;

comment on function public.gigo_create_workflow(text,text,text,jsonb) is
  'Owner-authenticated atomic creation of a bounded dependency-validated internal read-only workflow plan. The function binds ownership to auth.uid() and rejects unsupported actions.';
