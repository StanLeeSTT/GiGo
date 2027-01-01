#!/usr/bin/env bash
set -euo pipefail
: "${TASK_IDEMPOTENCY_TEST_DATABASE_URL:?TASK_IDEMPOTENCY_TEST_DATABASE_URL is required}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB="$TASK_IDEMPOTENCY_TEST_DATABASE_URL"
OWNER_A="30000000-0000-4000-8000-000000000031"
OWNER_B="30000000-0000-4000-8000-000000000032"
CONVERSATION="40000000-0000-4000-8000-000000000031"
KEY="integration-task-idempotency-0001"
REQUEST_ID="50000000-0000-4000-8000-000000000031"

psql "$DB" -X -v ON_ERROR_STOP=1 -f "$ROOT/tests/fixtures/workflow-db-bootstrap.sql"
psql "$DB" -X -v ON_ERROR_STOP=1 <<'SQL'
create table public.projects (
  id uuid primary key,
  user_id uuid not null references auth.users(id),
  name text not null
);
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  project_id uuid references public.projects(id),
  title text not null,
  description text,
  status text not null default 'todo',
  priority text not null default 'normal',
  due_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.assistant_conversations (
  id uuid primary key,
  user_id uuid not null references auth.users(id),
  title text,
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.assistant_conversations(id),
  user_id uuid not null references auth.users(id),
  role text not null,
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.assistant_conversations enable row level security;
alter table public.assistant_messages enable row level security;
create policy projects_owner_select on public.projects for select to authenticated using (user_id = auth.uid());
create policy tasks_owner_all on public.tasks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy conversations_owner_all on public.assistant_conversations for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy messages_owner_all on public.assistant_messages for all to authenticated using (user_id = auth.uid()) with check (
  user_id = auth.uid() and exists (
    select 1 from public.assistant_conversations c
    where c.id = conversation_id and c.user_id = auth.uid()
  )
);
grant select on public.projects to authenticated;
grant select, insert, update on public.tasks to authenticated;
grant select, insert on public.assistant_conversations to authenticated;
grant select, insert on public.assistant_messages to authenticated;
insert into auth.users(id) values
 ('30000000-0000-4000-8000-000000000031'),
 ('30000000-0000-4000-8000-000000000032');
insert into public.projects(id,user_id,name) values
 ('60000000-0000-4000-8000-000000000031','30000000-0000-4000-8000-000000000031','Owner A project'),
 ('60000000-0000-4000-8000-000000000032','30000000-0000-4000-8000-000000000032','Owner B project');
insert into public.assistant_conversations(id,user_id,title)
values ('40000000-0000-4000-8000-000000000031','30000000-0000-4000-8000-000000000031','Idempotency test');
SQL
psql "$DB" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0070_task_create_idempotency.sql"
psql "$DB" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0071_restrict_task_idempotency_function_grants.sql"

# RPCs are authenticated-owner only; trigger function is not executable by API roles.
GRANTS="$(psql "$DB" -X -qAt -v ON_ERROR_STOP=1 -c "select has_function_privilege('anon','public.gigo_create_task(text,uuid,text,text,text,timestamptz)','EXECUTE')::text || '|' || has_function_privilege('authenticated','public.gigo_create_task(text,uuid,text,text,text,timestamptz)','EXECUTE')::text || '|' || has_function_privilege('service_role','public.gigo_create_task(text,uuid,text,text,text,timestamptz)','EXECUTE')::text || '|' || has_function_privilege('anon','public.prevent_task_idempotency_mutation()','EXECUTE')::text || '|' || has_function_privilege('authenticated','public.prevent_task_idempotency_mutation()','EXECUTE')::text || '|' || has_function_privilege('service_role','public.prevent_task_idempotency_mutation()','EXECUTE')::text;")"
if [[ "$GRANTS" != "false|true|false|false|false|false" ]]; then echo "Unexpected task idempotency function grants: $GRANTS" >&2; exit 1; fi

CALL_A="set role authenticated; set request.jwt.claim.sub='$OWNER_A'; select (public.gigo_create_task('$KEY',null,'Idempotent task','same payload','normal',null)->'task'->>'id');"
FIRST_ID="$(psql "$DB" -X -qAt -v ON_ERROR_STOP=1 -c "$CALL_A")"
REPLAY_RESULT="$(psql "$DB" -X -qAt -v ON_ERROR_STOP=1 -c "set role authenticated; set request.jwt.claim.sub='$OWNER_A'; select (r->'task'->>'id') || '|' || (r->>'already_exists') from (select public.gigo_create_task('$KEY',null,'Idempotent task','same payload','normal',null) r) q;")"
REPLAY_ID="${REPLAY_RESULT%%|*}"
REPLAY_FLAG="${REPLAY_RESULT##*|}"
if [[ "$FIRST_ID" != "$REPLAY_ID" || "$REPLAY_FLAG" != "true" ]]; then
  echo "Same-key replay did not return the original task: $FIRST_ID / $REPLAY_RESULT" >&2; exit 1
fi
COUNT_A="$(psql "$DB" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from public.tasks where user_id='$OWNER_A' and idempotency_key='$KEY';")"
if [[ "$COUNT_A" != "1" ]]; then echo "Expected exactly one task after replay, got $COUNT_A" >&2; exit 1; fi

# A reused key with a different payload must fail and preserve the original.
if psql "$DB" -X -qAt -v ON_ERROR_STOP=1 -c "set role authenticated; set request.jwt.claim.sub='$OWNER_A'; select public.gigo_create_task('$KEY',null,'Different title','same payload','normal',null);" >/dev/null 2>&1; then
  echo "Conflicting payload unexpectedly reused an idempotency key." >&2; exit 1
fi
TITLE_AFTER="$(psql "$DB" -X -qAt -v ON_ERROR_STOP=1 -c "select title from public.tasks where user_id='$OWNER_A' and idempotency_key='$KEY';")"
if [[ "$TITLE_AFTER" != "Idempotent task" ]]; then echo "Conflict changed the original task." >&2; exit 1; fi

# Owner B may use the same key but must get a separate, isolated row.
OWNER_B_ID="$(psql "$DB" -X -qAt -v ON_ERROR_STOP=1 -c "set role authenticated; set request.jwt.claim.sub='$OWNER_B'; select (public.gigo_create_task('$KEY',null,'Owner B task',null,'normal',null)->'task'->>'id');")"
if [[ "$OWNER_B_ID" == "$FIRST_ID" ]]; then echo "Cross-owner key collision exposed the other owner's task." >&2; exit 1; fi
OWNER_B_COUNT="$(psql "$DB" -X -qAt -v ON_ERROR_STOP=1 -c "set role authenticated; set request.jwt.claim.sub='$OWNER_B'; select count(*) from public.tasks where idempotency_key='$KEY';")"
if [[ "$OWNER_B_COUNT" != "1" ]]; then echo "Owner B did not receive an isolated task." >&2; exit 1; fi

# A repeated browser request UUID recovers the same user message; conflicting
# reuse is rejected rather than silently changing the request.
MESSAGE_JSON="$(psql "$DB" -X -qAt -v ON_ERROR_STOP=1 -c "set role authenticated; set request.jwt.claim.sub='$OWNER_A'; select public.gigo_get_or_create_assistant_message('$REQUEST_ID','$CONVERSATION','hello');")"
MESSAGE_REPLAY="$(psql "$DB" -X -qAt -v ON_ERROR_STOP=1 -c "set role authenticated; set request.jwt.claim.sub='$OWNER_A'; select public.gigo_get_or_create_assistant_message('$REQUEST_ID','$CONVERSATION','hello');")"
if [[ "$MESSAGE_JSON" != *'"already_exists": false'* || "$MESSAGE_REPLAY" != *'"already_exists": true'* ]]; then
  echo "Assistant message request replay was not idempotent." >&2; exit 1
fi
if psql "$DB" -X -qAt -v ON_ERROR_STOP=1 -c "set role authenticated; set request.jwt.claim.sub='$OWNER_A'; select public.gigo_get_or_create_assistant_message('$REQUEST_ID','$CONVERSATION','different content');" >/dev/null 2>&1; then
  echo "Conflicting chat request ID unexpectedly succeeded." >&2; exit 1
fi

# Two independent sessions race on a fresh key. Exactly one task must exist,
# and both callers must observe the same task ID.
CONCURRENT_KEY="integration-task-concurrency-0001"
CONCURRENT_SQL="set role authenticated; set request.jwt.claim.sub='$OWNER_A'; select (public.gigo_create_task('$CONCURRENT_KEY',null,'Concurrent task',null,'normal',null)->'task'->>'id');"
psql "$DB" -X -qAt -v ON_ERROR_STOP=1 -c "$CONCURRENT_SQL" > /tmp/gigo-task-a.txt &
PID_A=$!
psql "$DB" -X -qAt -v ON_ERROR_STOP=1 -c "$CONCURRENT_SQL" > /tmp/gigo-task-b.txt &
PID_B=$!
wait "$PID_A"; wait "$PID_B"
CONCURRENT_A="$(tail -n 1 /tmp/gigo-task-a.txt)"
CONCURRENT_B="$(tail -n 1 /tmp/gigo-task-b.txt)"
if [[ -z "$CONCURRENT_A" || "$CONCURRENT_A" != "$CONCURRENT_B" ]]; then
  echo "Concurrent callers did not converge on one task ID: $CONCURRENT_A / $CONCURRENT_B" >&2; exit 1
fi
CONCURRENT_COUNT="$(psql "$DB" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from public.tasks where user_id='$OWNER_A' and idempotency_key='$CONCURRENT_KEY';")"
if [[ "$CONCURRENT_COUNT" != "1" ]]; then echo "Concurrent retries created $CONCURRENT_COUNT rows." >&2; exit 1; fi

echo "Task idempotency integration passed: replay, payload conflict, owner isolation, stable chat request, grants and concurrent creation."
