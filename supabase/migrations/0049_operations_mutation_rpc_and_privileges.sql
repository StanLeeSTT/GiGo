-- Restrict direct writes to Operations Centre state and expose a narrow owner-bound mutation RPC.
-- Reads remain owner-scoped through RLS. Authenticated writes must use this function,
-- which derives ownership from the caller JWT and enforces permitted transitions.
-- The service_role retains only the table privileges needed by the trusted Worker.

create or replace function public.gigo_operations_mutate(
  p_resource text,
  p_action text,
  p_id uuid default null,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  payload jsonb := coalesce(p_payload, '{}'::jsonb);
  result jsonb;
  schedule_row public.operation_schedules%rowtype;
  schedule_name text;
  schedule_kind text;
  v_schedule_config jsonb;
  schedule_job_type text;
  schedule_job_input jsonb;
  schedule_enabled boolean;
  schedule_next_run_at timestamptz;
  approval_job_id uuid;
  notification_job_id uuid;
  notification_approval_id uuid;
  approval_channels jsonb;
  risk text;
  decision text;
  v_channel text;
  run_at timestamptz;
  scheduled_at timestamptz;
  idem_key text;
begin
  if owner_id is null then
    raise exception 'authenticated owner session required' using errcode = '28000';
  end if;
  if jsonb_typeof(payload) <> 'object' then
    raise exception 'payload must be a JSON object' using errcode = '22023';
  end if;

  -- Create a bounded internal job. Job execution state is owned by the Worker.
  if p_resource = 'jobs' and p_action = 'create' then
    if exists (
      select 1 from jsonb_object_keys(payload) as fields(key)
      where key not in ('job_type','input','run_after','idempotency_key')
    ) then
      raise exception 'unsupported job field' using errcode = '22023';
    end if;
    if coalesce(payload->>'job_type','') not in ('research_scan','business_review','daily_briefing','lead_review','custom') then
      raise exception 'unsupported job type' using errcode = '22023';
    end if;
    if payload ? 'input' and jsonb_typeof(payload->'input') <> 'object' then
      raise exception 'job input must be an object' using errcode = '22023';
    end if;
    if payload ? 'run_after' and jsonb_typeof(payload->'run_after') <> 'string' then
      raise exception 'run_after must be a timestamp string' using errcode = '22023';
    end if;
    if payload ? 'idempotency_key' then
      idem_key := payload->>'idempotency_key';
      if idem_key is null or char_length(idem_key) not between 8 and 160 then
        raise exception 'idempotency_key must contain 8 to 160 characters' using errcode = '22023';
      end if;
    else
      idem_key := gen_random_uuid()::text;
    end if;
    run_at := coalesce((payload->>'run_after')::timestamptz, now());
    insert into public.jobs as j (user_id, job_type, status, input, progress, checkpoint, idempotency_key, attempts, run_after)
    values (owner_id, payload->>'job_type', 'pending', coalesce(payload->'input','{}'::jsonb), '{}'::jsonb, '{}'::jsonb, idem_key, 0, run_at)
    on conflict (user_id, idempotency_key) do update set idempotency_key = excluded.idempotency_key
    returning to_jsonb(j) into result;
    return result;

  elsif p_resource = 'jobs' and p_action = 'cancel' then
    if p_id is null or payload <> '{}'::jsonb then
      raise exception 'job cancellation requires an ID and an empty payload' using errcode = '22023';
    end if;
    update public.jobs as j
      set status = 'cancelled', finished_at = now()
      where j.id = p_id and j.user_id = owner_id
        and j.status in ('pending','paused','waiting_for_worker','waiting_for_quota','awaiting_approval')
      returning to_jsonb(j) into result;
    if result is null then
      raise exception 'job not found or cancellation is not permitted' using errcode = 'P0002';
    end if;
    return result;

  -- Schedule creation and updates share one validation path. Every update validates
  -- the complete resulting row, not merely the fields present in the patch.
  elsif p_resource = 'operation_schedules' and p_action in ('create','update') then
    if exists (
      select 1 from jsonb_object_keys(payload) as fields(key)
      where key not in ('name','schedule_type','schedule_config','job_type','job_input','is_enabled','next_run_at')
    ) then
      raise exception 'unsupported schedule field' using errcode = '22023';
    end if;

    if p_action = 'update' then
      if p_id is null then raise exception 'schedule ID required' using errcode = '22023'; end if;
      select * into schedule_row from public.operation_schedules
        where id = p_id and user_id = owner_id for update;
      if not found then raise exception 'schedule not found' using errcode = 'P0002'; end if;
      schedule_name := coalesce(payload->>'name', schedule_row.name);
      schedule_kind := coalesce(payload->>'schedule_type', schedule_row.schedule_type);
      v_schedule_config := case when payload ? 'schedule_config' then payload->'schedule_config' else schedule_row.schedule_config end;
      schedule_job_type := coalesce(payload->>'job_type', schedule_row.job_type);
      schedule_job_input := case when payload ? 'job_input' then payload->'job_input' else schedule_row.job_input end;
      if payload ? 'is_enabled' then
        if jsonb_typeof(payload->'is_enabled') <> 'boolean' then raise exception 'is_enabled must be boolean' using errcode = '22023'; end if;
        schedule_enabled := (payload->>'is_enabled')::boolean;
      else
        schedule_enabled := schedule_row.is_enabled;
      end if;
      if payload ? 'next_run_at' then
        if payload->'next_run_at' = 'null'::jsonb then schedule_next_run_at := null;
        elsif jsonb_typeof(payload->'next_run_at') = 'string' then schedule_next_run_at := (payload->>'next_run_at')::timestamptz;
        else raise exception 'next_run_at must be a timestamp string or null' using errcode = '22023';
        end if;
      else
        schedule_next_run_at := schedule_row.next_run_at;
      end if;
    else
      if p_id is not null then raise exception 'new schedule must not include an ID' using errcode = '22023'; end if;
      schedule_name := payload->>'name';
      schedule_kind := coalesce(payload->>'schedule_type','event');
      v_schedule_config := coalesce(payload->'schedule_config','{}'::jsonb);
      schedule_job_type := payload->>'job_type';
      schedule_job_input := coalesce(payload->'job_input','{}'::jsonb);
      if payload ? 'is_enabled' then
        if jsonb_typeof(payload->'is_enabled') <> 'boolean' then raise exception 'is_enabled must be boolean' using errcode = '22023'; end if;
        schedule_enabled := (payload->>'is_enabled')::boolean;
      else
        schedule_enabled := true;
      end if;
      if payload ? 'next_run_at' and payload->'next_run_at' <> 'null'::jsonb then
        if jsonb_typeof(payload->'next_run_at') <> 'string' then raise exception 'next_run_at must be a timestamp string or null' using errcode = '22023'; end if;
        schedule_next_run_at := (payload->>'next_run_at')::timestamptz;
      else
        schedule_next_run_at := null;
      end if;
    end if;

    if schedule_name is null or char_length(schedule_name) not between 1 and 160 then
      raise exception 'schedule name must contain 1 to 160 characters' using errcode = '22023';
    end if;
    if schedule_kind not in ('interval','daily','weekly','event') then
      raise exception 'invalid schedule type' using errcode = '22023';
    end if;
    if schedule_job_type is null or schedule_job_type not in ('research_scan','business_review','daily_briefing','lead_review','custom') then
      raise exception 'unsupported schedule job type' using errcode = '22023';
    end if;
    if jsonb_typeof(v_schedule_config) <> 'object' or jsonb_typeof(schedule_job_input) <> 'object' then
      raise exception 'schedule_config and job_input must be objects' using errcode = '22023';
    end if;
    if schedule_kind = 'interval' and v_schedule_config ? 'interval_minutes' then
      if jsonb_typeof(v_schedule_config->'interval_minutes') <> 'number'
        or (v_schedule_config->>'interval_minutes')::numeric < 5
        or (v_schedule_config->>'interval_minutes')::numeric > 10080
        or trunc((v_schedule_config->>'interval_minutes')::numeric) <> (v_schedule_config->>'interval_minutes')::numeric then
        raise exception 'interval_minutes must be a whole number from 5 to 10080' using errcode = '22023';
      end if;
    end if;
    if schedule_kind in ('daily','weekly') and v_schedule_config ? 'time' then
      if jsonb_typeof(v_schedule_config->'time') <> 'string'
        or (v_schedule_config->>'time') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
        raise exception 'schedule time must use 24-hour HH:MM format' using errcode = '22023';
      end if;
    end if;
    if schedule_kind = 'weekly' and v_schedule_config ? 'day_of_week' then
      if jsonb_typeof(v_schedule_config->'day_of_week') <> 'number'
        or (v_schedule_config->>'day_of_week')::numeric < 1
        or (v_schedule_config->>'day_of_week')::numeric > 7
        or trunc((v_schedule_config->>'day_of_week')::numeric) <> (v_schedule_config->>'day_of_week')::numeric then
        raise exception 'day_of_week must be a whole number from 1 to 7' using errcode = '22023';
      end if;
    end if;
    if v_schedule_config ? 'timezone' then
      if jsonb_typeof(v_schedule_config->'timezone') <> 'string'
        or char_length(v_schedule_config->>'timezone') > 64
        or not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = v_schedule_config->>'timezone') then
        raise exception 'timezone must be a valid IANA timezone' using errcode = '22023';
      end if;
    end if;

    if p_action = 'create' then
      insert into public.operation_schedules as s (user_id,name,schedule_type,schedule_config,job_type,job_input,is_enabled,next_run_at)
      values (owner_id,schedule_name,schedule_kind,v_schedule_config,schedule_job_type,schedule_job_input,schedule_enabled,schedule_next_run_at)
      returning to_jsonb(s) into result;
    else
      update public.operation_schedules as s
        set name = schedule_name, schedule_type = schedule_kind, schedule_config = v_schedule_config,
            job_type = schedule_job_type, job_input = schedule_job_input,
            is_enabled = schedule_enabled, next_run_at = schedule_next_run_at
        where s.id = p_id and s.user_id = owner_id
        returning to_jsonb(s) into result;
    end if;
    return result;

  elsif p_resource = 'approval_requests' and p_action = 'create' then
    if exists (
      select 1 from jsonb_object_keys(payload) as fields(key)
      where key not in ('job_id','action_type','title','summary','action_payload','risk_level','requested_channels','expires_at')
    ) then
      raise exception 'unsupported approval field' using errcode = '22023';
    end if;
    if coalesce(payload->>'action_type','') = '' or char_length(payload->>'action_type') > 100
      or coalesce(payload->>'title','') = '' or char_length(payload->>'title') > 200
      or coalesce(payload->>'summary','') = '' or char_length(payload->>'summary') > 5000 then
      raise exception 'approval action_type, title and summary are required and must be within limits' using errcode = '22023';
    end if;
    if payload ? 'action_payload' and jsonb_typeof(payload->'action_payload') <> 'object' then
      raise exception 'action_payload must be an object' using errcode = '22023';
    end if;
    risk := coalesce(payload->>'risk_level','medium');
    if risk not in ('low','medium','high','critical') then raise exception 'invalid approval risk level' using errcode = '22023'; end if;
    if payload ? 'requested_channels' then
      approval_channels := payload->'requested_channels';
      if jsonb_typeof(approval_channels) <> 'array'
        or exists (select 1 from jsonb_array_elements(approval_channels) as c(value) where value <> '"in_app"'::jsonb) then
        raise exception 'only in_app approval notifications are currently supported' using errcode = '22023';
      end if;
    else
      approval_channels := '["in_app"]'::jsonb;
    end if;
    if payload ? 'job_id' and payload->'job_id' <> 'null'::jsonb then
      approval_job_id := (payload->>'job_id')::uuid;
      if not exists (select 1 from public.jobs j where j.id = approval_job_id and j.user_id = owner_id) then
        raise exception 'linked job does not belong to this owner' using errcode = '23514';
      end if;
    else
      approval_job_id := null;
    end if;
    insert into public.approval_requests as a (user_id,job_id,action_type,title,summary,action_payload,risk_level,requested_channels,expires_at)
    values (owner_id,approval_job_id,payload->>'action_type',payload->>'title',payload->>'summary',
      coalesce(payload->'action_payload','{}'::jsonb),risk,approval_channels,
      case when payload ? 'expires_at' and payload->'expires_at' <> 'null'::jsonb then (payload->>'expires_at')::timestamptz else null end)
    returning to_jsonb(a) into result;
    return result;

  elsif p_resource = 'approval_requests' and p_action = 'decide' then
    if p_id is null or exists (
      select 1 from jsonb_object_keys(payload) as fields(key)
      where key not in ('status','decision_note')
    ) then
      raise exception 'approval decision requires an ID and only status/decision_note fields' using errcode = '22023';
    end if;
    decision := payload->>'status';
    if decision is null or decision not in ('approved','rejected') then raise exception 'decision must be approved or rejected' using errcode = '22023'; end if;
    if payload ? 'decision_note' and payload->'decision_note' <> 'null'::jsonb
      and (jsonb_typeof(payload->'decision_note') <> 'string' or char_length(payload->>'decision_note') > 2000) then
      raise exception 'decision_note must be a string up to 2000 characters' using errcode = '22023';
    end if;
    update public.approval_requests as a
      set status = decision,
          decision_note = case when payload ? 'decision_note' then payload->>'decision_note' else null end,
          decided_at = now()
      where a.id = p_id and a.user_id = owner_id and a.status = 'pending'
        and (a.expires_at is null or a.expires_at > now())
      returning to_jsonb(a) into result;
    if result is null then raise exception 'approval not found, expired, or already decided' using errcode = 'P0002'; end if;
    return result;

  elsif p_resource = 'notification_events' and p_action = 'create' then
    if exists (
      select 1 from jsonb_object_keys(payload) as fields(key)
      where key not in ('approval_request_id','job_id','channel','event_type','title','body','scheduled_for','metadata')
    ) then
      raise exception 'unsupported notification field' using errcode = '22023';
    end if;
    v_channel := coalesce(payload->>'channel','');
    if v_channel <> 'in_app' then raise exception 'only in_app notifications are currently supported' using errcode = '22023'; end if;
    if coalesce(payload->>'event_type','') = '' or char_length(payload->>'event_type') > 100
      or coalesce(payload->>'title','') = '' or char_length(payload->>'title') > 200
      or coalesce(payload->>'body','') = '' or char_length(payload->>'body') > 5000 then
      raise exception 'notification event_type, title and body are required and must be within limits' using errcode = '22023';
    end if;
    if payload ? 'metadata' and jsonb_typeof(payload->'metadata') <> 'object' then raise exception 'metadata must be an object' using errcode = '22023'; end if;
    if payload ? 'job_id' and payload->'job_id' <> 'null'::jsonb then
      notification_job_id := (payload->>'job_id')::uuid;
      if not exists (select 1 from public.jobs j where j.id = notification_job_id and j.user_id = owner_id) then
        raise exception 'linked job does not belong to this owner' using errcode = '23514';
      end if;
    else
      notification_job_id := null;
    end if;
    if payload ? 'approval_request_id' and payload->'approval_request_id' <> 'null'::jsonb then
      notification_approval_id := (payload->>'approval_request_id')::uuid;
      if not exists (select 1 from public.approval_requests a where a.id = notification_approval_id and a.user_id = owner_id) then
        raise exception 'linked approval does not belong to this owner' using errcode = '23514';
      end if;
    else
      notification_approval_id := null;
    end if;
    if payload ? 'scheduled_for' and jsonb_typeof(payload->'scheduled_for') <> 'string' then
      raise exception 'scheduled_for must be a timestamp string' using errcode = '22023';
    end if;
    scheduled_at := coalesce((payload->>'scheduled_for')::timestamptz, now());
    insert into public.notification_events as n (user_id,approval_request_id,job_id,channel,event_type,title,body,status,scheduled_for,metadata)
    values (owner_id,notification_approval_id,notification_job_id,v_channel,payload->>'event_type',payload->>'title',payload->>'body','queued',
      scheduled_at,coalesce(payload->'metadata','{}'::jsonb))
    returning to_jsonb(n) into result;
    return result;
  end if;

  raise exception 'unsupported Operations Centre mutation' using errcode = '22023';
end;
$$;

revoke all on function public.gigo_operations_mutate(text, text, uuid, jsonb) from public, anon;
grant execute on function public.gigo_operations_mutate(text, text, uuid, jsonb) to authenticated;

-- Replace permissive owner ALL policies with read-only owner policies.
-- SECURITY DEFINER mutation RPCs perform the only authenticated write path.
drop policy if exists jobs_owner_all on public.jobs;
drop policy if exists jobs_owner_select on public.jobs;
create policy jobs_owner_select on public.jobs for select using (user_id = auth.uid());

drop policy if exists approval_requests_owner_all on public.approval_requests;
drop policy if exists approval_requests_owner_select on public.approval_requests;
create policy approval_requests_owner_select on public.approval_requests for select using (user_id = auth.uid());

drop policy if exists notification_events_owner_all on public.notification_events;
drop policy if exists notification_events_owner_select on public.notification_events;
create policy notification_events_owner_select on public.notification_events for select using (user_id = auth.uid());

drop policy if exists operation_schedules_owner_all on public.operation_schedules;
drop policy if exists operation_schedules_owner_select on public.operation_schedules;
create policy operation_schedules_owner_select on public.operation_schedules for select using (user_id = auth.uid());

-- Authenticated clients may read owner-scoped records, but may not write these
-- tables directly. The Worker retains only the CRUD operations it actually needs.
revoke all on table public.jobs, public.approval_requests, public.notification_events, public.operation_schedules
  from public, anon, authenticated, service_role;
grant select on table public.jobs, public.approval_requests, public.notification_events, public.operation_schedules
  to authenticated;
grant select, insert, update on table public.jobs, public.approval_requests, public.notification_events, public.operation_schedules
  to service_role;

-- The operation_events table is an audit ledger, not a client-authored activity feed.
-- Authenticated owners may read their own events but only the trusted Worker may append.
drop policy if exists operation_events_owner_insert on public.operation_events;
drop policy if exists operation_events_owner_select on public.operation_events;
create policy operation_events_owner_select on public.operation_events
  for select using (user_id = auth.uid());

revoke all on table public.operation_events from public, anon, authenticated, service_role;
grant select on table public.operation_events to authenticated;
grant select, insert on table public.operation_events to service_role;
