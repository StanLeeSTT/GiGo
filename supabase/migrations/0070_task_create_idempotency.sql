-- Durable, owner-scoped idempotency for Assistant task creation.\n\n-- Stable chat request identity lets a retried browser submission recover the
-- original user message row rather than minting a new task-idempotency scope.
create unique index if not exists assistant_messages_user_request_id_uidx
  on public.assistant_messages(user_id, (metadata->>'request_id'))
  where role = 'user' and metadata ? 'request_id';

create or replace function public.gigo_get_or_create_assistant_message(
  p_request_id uuid,
  p_conversation_id uuid,
  p_content text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  saved_message public.assistant_messages%rowtype;
  inserted boolean := false;
begin
  if owner_id is null then
    raise exception 'authenticated owner session required' using errcode = '28000';
  end if;
  if p_request_id is null or p_conversation_id is null then
    raise exception 'request and conversation IDs are required' using errcode = '22023';
  end if;
  if p_content is null or char_length(btrim(p_content)) not between 1 and 12000 then
    raise exception 'message must contain 1 to 12000 characters' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.assistant_conversations
    where id = p_conversation_id and user_id = owner_id
  ) then
    raise exception 'conversation not found in the authenticated owner workspace' using errcode = '42501';
  end if;

  insert into public.assistant_messages(user_id, conversation_id, role, content, metadata)
  values (owner_id, p_conversation_id, 'user', btrim(p_content), jsonb_build_object('request_id', p_request_id::text))
  on conflict (user_id, (metadata->>'request_id'))
    where role = 'user' and metadata ? 'request_id'
  do nothing
  returning * into saved_message;

  if found then
    inserted := true;
  else
    select * into saved_message
    from public.assistant_messages
    where user_id = owner_id and role = 'user'
      and metadata->>'request_id' = p_request_id::text
    limit 1;

    if not found then
      raise exception 'idempotent assistant message is not visible to the authenticated owner' using errcode = '42501';
    end if;
    if saved_message.conversation_id is distinct from p_conversation_id
      or saved_message.content is distinct from btrim(p_content) then
      raise exception 'chat request ID was already used for a different message' using errcode = '23505';
    end if;
  end if;

  return jsonb_build_object('message', jsonb_build_object(
    'id', saved_message.id,
    'conversation_id', saved_message.conversation_id,
    'content', saved_message.content,
    'created_at', saved_message.created_at
  ), 'already_exists', not inserted);
end;
$$;

revoke all on function public.gigo_get_or_create_assistant_message(uuid, uuid, text) from public;
revoke all on function public.gigo_get_or_create_assistant_message(uuid, uuid, text) from anon;
grant execute on function public.gigo_get_or_create_assistant_message(uuid, uuid, text) to authenticated;
-- Additive only: legacy rows retain NULL keys and remain unchanged.

alter table public.tasks
  add column if not exists idempotency_key text,
  add column if not exists idempotency_payload jsonb;

alter table public.tasks
  add constraint tasks_idempotency_key_length_check
  check (idempotency_key is null or char_length(idempotency_key) between 16 and 160);

create unique index if not exists tasks_user_idempotency_key_uidx
  on public.tasks(user_id, idempotency_key)
  where idempotency_key is not null;

create or replace function public.prevent_task_idempotency_mutation()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.idempotency_key is distinct from new.idempotency_key
    or old.idempotency_payload is distinct from new.idempotency_payload then
    raise exception 'task idempotency identity is immutable' using errcode = '23000';
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_task_idempotency_mutation() from public;

drop trigger if exists tasks_idempotency_immutable on public.tasks;
create trigger tasks_idempotency_immutable
before update on public.tasks
for each row execute function public.prevent_task_idempotency_mutation();

create or replace function public.gigo_create_task(
  p_idempotency_key text,
  p_project_id uuid,
  p_title text,
  p_description text,
  p_priority text,
  p_due_at timestamptz
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  normalized_payload jsonb;
  saved_task public.tasks%rowtype;
  inserted boolean := false;
begin
  if owner_id is null then
    raise exception 'authenticated owner session required' using errcode = '28000';
  end if;
  if p_idempotency_key is null or char_length(p_idempotency_key) not between 16 and 160 then
    raise exception 'valid task idempotency key required' using errcode = '22023';
  end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 240 then
    raise exception 'task title must contain 1 to 240 characters' using errcode = '22023';
  end if;
  if p_description is not null and char_length(p_description) > 5000 then
    raise exception 'task description exceeds 5000 characters' using errcode = '22023';
  end if;
  if p_priority is null or p_priority not in ('low','normal','high','urgent') then
    raise exception 'invalid task priority' using errcode = '22023';
  end if;
  if p_project_id is not null and not exists (
    select 1 from public.projects where id = p_project_id and user_id = owner_id
  ) then
    raise exception 'project not found in the authenticated owner workspace' using errcode = '42501';
  end if;

  normalized_payload := jsonb_build_object(
    'project_id', p_project_id,
    'title', btrim(p_title),
    'description', p_description,
    'status', 'todo',
    'priority', p_priority,
    'due_at', p_due_at,
    'completed_at', null
  );

  insert into public.tasks(
    user_id, project_id, title, description, status, priority, due_at,
    completed_at, idempotency_key, idempotency_payload
  )
  values (
    owner_id, p_project_id, btrim(p_title), p_description, 'todo', p_priority,
    p_due_at, null, p_idempotency_key, normalized_payload
  )
  on conflict (user_id, idempotency_key) where idempotency_key is not null
  do nothing
  returning * into saved_task;

  if found then
    inserted := true;
  else
    select * into saved_task
    from public.tasks
    where user_id = owner_id and idempotency_key = p_idempotency_key
    limit 1;

    if not found then
      raise exception 'idempotent task row is not visible to the authenticated owner' using errcode = '42501';
    end if;
    if saved_task.idempotency_payload is distinct from normalized_payload then
      raise exception 'task idempotency key was already used for a different payload' using errcode = '23505';
    end if;
  end if;

  return jsonb_build_object(
    'task', jsonb_build_object(
      'id', saved_task.id,
      'project_id', saved_task.project_id,
      'title', saved_task.title,
      'description', saved_task.description,
      'status', saved_task.status,
      'priority', saved_task.priority,
      'due_at', saved_task.due_at,
      'completed_at', saved_task.completed_at,
      'created_at', saved_task.created_at,
      'updated_at', saved_task.updated_at
    ),
    'already_exists', not inserted
  );
end;
$$;

revoke all on function public.gigo_create_task(text, uuid, text, text, text, timestamptz) from public;
revoke all on function public.gigo_create_task(text, uuid, text, text, text, timestamptz) from anon;
grant execute on function public.gigo_create_task(text, uuid, text, text, text, timestamptz) to authenticated;
