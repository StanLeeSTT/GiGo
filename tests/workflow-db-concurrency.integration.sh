#!/usr/bin/env bash
set -euo pipefail

: "${WORKFLOW_TEST_DATABASE_URL:?WORKFLOW_TEST_DATABASE_URL is required}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/tests/fixtures/workflow-db-bootstrap.sql"
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0063_durable_workflows.sql"
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0064_owner_workflow_creation.sql"
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0065_pause_aware_workflow_claims.sql"
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0066_workflow_owner_controls.sql"
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0067_resume_completed_workflows.sql"
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0068_serialize_workflow_claims_with_lifecycle.sql"
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0072_allow_idempotent_internal_task_workflows.sql"
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0073_service_role_agent_workflow_creation.sql"
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0076_secret_key_compatible_agent_workflow.sql"
# Creator-course schema is exercised in the same isolated Postgres instance.
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  unique (id,user_id)
);
SQL
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0069_creator_video_course_factory.sql"
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0074_creator_course_content_and_progress.sql"
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0075_harden_creator_course_permissions.sql"

psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
insert into auth.users(id) values ('30000000-0000-4000-8000-000000000003');
insert into public.autonomy_control_state(user_id,is_paused)
values ('30000000-0000-4000-8000-000000000003',false);
insert into public.autonomy_policies(user_id,scope,enabled,require_approval)
values ('30000000-0000-4000-8000-000000000003','observe',true,false);
insert into public.workflows(id,user_id,name,status,plan, idempotency_key)
values (
  '20000000-0000-4000-8000-000000000002',
  '30000000-0000-4000-8000-000000000003',
  'lease concurrency integration',
  'queued',
  '{"version":1,"steps":[{"id":"snapshot","action":"workspace_snapshot"}]}'::jsonb,
  'integration-workflow-1'
);
insert into public.workflow_steps(
  id,workflow_id,user_id,step_key,action_name,action_class,idempotency_key
) values (
  '10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000002',
  '30000000-0000-4000-8000-000000000003',
  'snapshot','workspace_snapshot','observe','integration-step-1'
);
SQL

# Session A acquires the only eligible row and deliberately holds its row lock.
psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "begin; select id::text || '|' || lease_token::text from public.gigo_claim_workflow_step(120); select pg_sleep(2); commit;" \
  >"$TMP/claim-a.txt" &
CLAIM_A_PID=$!
sleep 0.5

# Session B must skip the row locked by A rather than block and claim it twice.
CLAIM_B_COUNT="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select count(*) from public.gigo_claim_workflow_step(120);")"
if [[ "$CLAIM_B_COUNT" != "0" ]]; then
  echo "Expected concurrent claimant B to skip the locked step; got: $CLAIM_B_COUNT" >&2
  wait "$CLAIM_A_PID" || true
  exit 1
fi
wait "$CLAIM_A_PID"

CLAIM_A_ROW="$(grep -E '^[0-9a-f-]{36}\|[0-9a-f-]{36}$' "$TMP/claim-a.txt" | head -n 1 || true)"
if [[ -z "$CLAIM_A_ROW" ]]; then
  echo "Claimant A did not receive a valid step ID and lease token." >&2
  cat "$TMP/claim-a.txt" >&2
  exit 1
fi
STEP_ID="${CLAIM_A_ROW%%|*}"
OLD_TOKEN="${CLAIM_A_ROW##*|}"

# Expire the lease, reclaim it, and prove the old worker is fenced out.
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -c \
  "update public.workflow_steps set lease_expires_at = now() - interval '1 second' where id = '$STEP_ID';" >/dev/null
NEW_TOKEN="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select lease_token::text from public.gigo_claim_workflow_step(120);")"
if [[ ! "$NEW_TOKEN" =~ ^[0-9a-f-]{36}$ || "$NEW_TOKEN" == "$OLD_TOKEN" ]]; then
  echo "Expired lease was not reclaimed with a fresh token." >&2
  exit 1
fi

STALE_FINISH="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select public.gigo_finish_workflow_step('$STEP_ID','$OLD_TOKEN','completed','{}'::jsonb,'{}'::jsonb,null,300);")"
if [[ "$STALE_FINISH" != "f" ]]; then
  echo "Stale lease token unexpectedly finalized the reclaimed step." >&2
  exit 1
fi

CURRENT_FINISH="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select public.gigo_finish_workflow_step('$STEP_ID','$NEW_TOKEN','completed','{}'::jsonb,'{}'::jsonb,null,300);")"
if [[ "$CURRENT_FINISH" != "t" ]]; then
  echo "Current lease token could not finalize its own step." >&2
  exit 1
fi

FINAL_STATE="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select w.status || '|' || s.status from public.workflows w join public.workflow_steps s on s.workflow_id=w.id where s.id='$STEP_ID';")"
if [[ "$FINAL_STATE" != "completed|completed" ]]; then
  echo "Unexpected final workflow/step state: $FINAL_STATE" >&2
  exit 1
fi

# Verify lease exhaustion is terminal and owner pause/policy gates prevent claims.
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
insert into public.workflows(id,user_id,name,status,plan,idempotency_key)
values
  ('20000000-0000-4000-8000-000000000003','30000000-0000-4000-8000-000000000003',
   'policy gate integration','queued','{"version":1,"steps":[{"id":"gated","action":"workspace_snapshot"}]}'::jsonb,
   'integration-workflow-2'),
  ('20000000-0000-4000-8000-000000000004','30000000-0000-4000-8000-000000000003',
   'retry exhaustion integration','running','{"version":1,"steps":[{"id":"exhausted","action":"workspace_snapshot"}]}'::jsonb,
   'integration-workflow-3');
insert into public.workflow_steps(
  id,workflow_id,user_id,step_key,action_name,action_class,idempotency_key
) values (
  '10000000-0000-4000-8000-000000000002',
  '20000000-0000-4000-8000-000000000003',
  '30000000-0000-4000-8000-000000000003',
  'gated','workspace_snapshot','observe','integration-step-2'
);
insert into public.workflow_steps(
  id,workflow_id,user_id,step_key,action_name,action_class,idempotency_key,
  status,attempt_count,max_attempts,lease_token,lease_expires_at,started_at
) values (
  '10000000-0000-4000-8000-000000000003',
  '20000000-0000-4000-8000-000000000004',
  '30000000-0000-4000-8000-000000000003',
  'exhausted','workspace_snapshot','observe','integration-step-3',
  'processing',3,3,'50000000-0000-4000-8000-000000000005',now()-interval '1 second',now()
);
update public.autonomy_control_state set is_paused=true
where user_id='30000000-0000-4000-8000-000000000003';
SQL

# Even with the owner paused, the claim RPC must terminally fail an expired
# lease whose attempt budget is exhausted, without claiming another step.
PAUSED_CLAIM_COUNT="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select count(*) from public.gigo_claim_workflow_step(120);")"
if [[ "$PAUSED_CLAIM_COUNT" != "0" ]]; then
  echo "Paused owner unexpectedly received a workflow claim." >&2
  exit 1
fi
EXHAUSTED_STATE="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select w.status || '|' || s.status || '|' || s.attempt_count from public.workflows w join public.workflow_steps s on s.workflow_id=w.id where s.id='10000000-0000-4000-8000-000000000003';")"
if [[ "$EXHAUSTED_STATE" != "failed|failed|3" ]]; then
  echo "Exhausted lease did not become terminal failed: $EXHAUSTED_STATE" >&2
  exit 1
fi

# An approval-required observe policy must also prevent a claim.
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -c \
  "update public.autonomy_control_state set is_paused=false where user_id='30000000-0000-4000-8000-000000000003'; update public.autonomy_policies set require_approval=true where user_id='30000000-0000-4000-8000-000000000003' and scope='observe';" >/dev/null
APPROVAL_REQUIRED_COUNT="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select count(*) from public.gigo_claim_workflow_step(120);")"
if [[ "$APPROVAL_REQUIRED_COUNT" != "0" ]]; then
  echo "Approval-required observe policy unexpectedly allowed a claim." >&2
  exit 1
fi

# A disabled observe policy must also prevent a claim.
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -c \
  "update public.autonomy_policies set require_approval=false, enabled=false where user_id='30000000-0000-4000-8000-000000000003' and scope='observe';" >/dev/null
DISABLED_POLICY_COUNT="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select count(*) from public.gigo_claim_workflow_step(120);")"
if [[ "$DISABLED_POLICY_COUNT" != "0" ]]; then
  echo "Disabled observe policy unexpectedly allowed a claim." >&2
  exit 1
fi

# Re-enable the explicitly allowed observe policy and verify the pending step
# becomes claimable again.
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -c \
  "update public.autonomy_policies set enabled=true, require_approval=false where user_id='30000000-0000-4000-8000-000000000003' and scope='observe';" >/dev/null
GATED_STEP_ID="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select id::text from public.gigo_claim_workflow_step(120);")"
if [[ "$GATED_STEP_ID" != "10000000-0000-4000-8000-000000000002" ]]; then
  echo "Eligible observe policy did not release the pending step: $GATED_STEP_ID" >&2
  exit 1
fi

# Exercise the actual owner lifecycle RPC against the same PostgreSQL database.
# A pause transaction holds the parent workflow row lock while a concurrent
# claimant runs. The claim RPC must SKIP LOCKED on the workflow row and leave
# the pending step and attempt counter untouched.
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
insert into public.workflows(id,user_id,name,status,plan,idempotency_key)
values
  ('20000000-0000-4000-8000-000000000005','30000000-0000-4000-8000-000000000003',
   'pause claim race integration','running','{"version":1,"steps":[{"id":"pause-race","action":"workspace_snapshot"}]}'::jsonb,
   'integration-workflow-5'),
  ('20000000-0000-4000-8000-000000000006','30000000-0000-4000-8000-000000000003',
   'resume completed integration','paused','{"version":1,"steps":[{"id":"already-done","action":"workspace_snapshot"}]}'::jsonb,
   'integration-workflow-6');
insert into public.workflow_steps(
  id,workflow_id,user_id,step_key,action_name,action_class,idempotency_key
) values (
  '10000000-0000-4000-8000-000000000004',
  '20000000-0000-4000-8000-000000000005',
  '30000000-0000-4000-8000-000000000003',
  'pause-race','workspace_snapshot','observe','integration-step-4'
);
insert into public.workflow_steps(
  id,workflow_id,user_id,step_key,action_name,action_class,idempotency_key,status,finished_at
) values (
  '10000000-0000-4000-8000-000000000005',
  '20000000-0000-4000-8000-000000000006',
  '30000000-0000-4000-8000-000000000003',
  'already-done','workspace_snapshot','observe','integration-step-5','completed',now()
);
SQL

psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "begin; select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000003',false); select public.gigo_control_workflow('20000000-0000-4000-8000-000000000005','pause'); select pg_sleep(2); commit;" \
  >"$TMP/pause-a.txt" &
PAUSE_A_PID=$!
sleep 0.5
PAUSE_RACE_CLAIM_COUNT="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select count(*) from public.gigo_claim_workflow_step(120);")"
if [[ "$PAUSE_RACE_CLAIM_COUNT" != "0" ]]; then
  echo "Claim slipped through while owner pause held the workflow row lock." >&2
  wait "$PAUSE_A_PID" || true
  exit 1
fi
wait "$PAUSE_A_PID"

PAUSED_STEP_STATE="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select w.status || '|' || s.status || '|' || s.attempt_count from public.workflows w join public.workflow_steps s on s.workflow_id=w.id where s.id='10000000-0000-4000-8000-000000000004';")"
if [[ "$PAUSED_STEP_STATE" != "paused|pending|0" ]]; then
  echo "Pause/claim race consumed or changed the pending step: $PAUSED_STEP_STATE" >&2
  exit 1
fi

RESUME_RESULT="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000003',false); select public.gigo_control_workflow('20000000-0000-4000-8000-000000000005','resume')->>'status';")"
if [[ "$RESUME_RESULT" != *"queued" ]]; then
  echo "Owner resume did not restore queued state: $RESUME_RESULT" >&2
  exit 1
fi
RESUMED_CLAIM="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select id::text from public.gigo_claim_workflow_step(120);")"
if [[ "$RESUMED_CLAIM" != "10000000-0000-4000-8000-000000000004" ]]; then
  echo "Resumed workflow did not release its pending step: $RESUMED_CLAIM" >&2
  exit 1
fi

# Migration 0067 must resume an all-complete paused workflow as completed,
# preserving a finished_at timestamp rather than leaving it queued.
RESUMED_COMPLETE="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000003',false); select public.gigo_control_workflow('20000000-0000-4000-8000-000000000006','resume')->>'status';")"
if [[ "$RESUMED_COMPLETE" != *"completed" ]]; then
  echo "Already-complete paused workflow did not resume as completed: $RESUMED_COMPLETE" >&2
  exit 1
fi
COMPLETE_FINISHED_AT="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select finished_at is not null from public.workflows where id='20000000-0000-4000-8000-000000000006';")"
if [[ "$COMPLETE_FINISHED_AT" != "t" ]]; then
  echo "Completed workflow is missing finished_at." >&2
  exit 1
fi

# Add the cancellation workflow only after the pause/claim test so it cannot
# supply an unrelated eligible step to the concurrent claimant.
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
insert into public.workflows(id,user_id,name,status,plan,idempotency_key)
values (
  '20000000-0000-4000-8000-000000000007',
  '30000000-0000-4000-8000-000000000003',
  'cancel in-flight integration',
  'running',
  '{"version":1,"steps":[{"id":"active","action":"workspace_snapshot"},{"id":"pending","action":"projects_list"}]}'::jsonb,
  'integration-workflow-7'
);
insert into public.workflow_steps(
  id,workflow_id,user_id,step_key,action_name,action_class,idempotency_key,
  status,attempt_count,max_attempts,lease_token,lease_expires_at,started_at
) values (
  '10000000-0000-4000-8000-000000000006',
  '20000000-0000-4000-8000-000000000007',
  '30000000-0000-4000-8000-000000000003',
  'active','workspace_snapshot','observe','integration-step-6',
  'processing',1,3,'50000000-0000-4000-8000-000000000006',now()+interval '2 minutes',now()
);
insert into public.workflow_steps(
  id,workflow_id,user_id,step_key,action_name,action_class,idempotency_key
) values (
  '10000000-0000-4000-8000-000000000007',
  '20000000-0000-4000-8000-000000000007',
  '30000000-0000-4000-8000-000000000003',
  'pending','projects_list','observe','integration-step-7'
);
SQL

# Cancellation must cancel pending work but preserve an in-flight read-only
# lease long enough for that already-processing step to finish safely.
CANCEL_RESULT="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000003',false); select public.gigo_control_workflow('20000000-0000-4000-8000-000000000007','cancel')->>'active_step_may_finish';")"
if [[ "$CANCEL_RESULT" != *"true" ]]; then
  echo "Cancellation did not report the active read-only step correctly: $CANCEL_RESULT" >&2
  exit 1
fi
CANCELLED_STEPS="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select (select status from public.workflows where id='20000000-0000-4000-8000-000000000007') || '|' || (select status from public.workflow_steps where id='10000000-0000-4000-8000-000000000006') || '|' || (select status from public.workflow_steps where id='10000000-0000-4000-8000-000000000007');")"
if [[ "$CANCELLED_STEPS" != "cancelled|processing|cancelled" ]]; then
  echo "Unexpected cancellation lifecycle state: $CANCELLED_STEPS" >&2
  exit 1
fi
CANCEL_ACTIVE_FINISH="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select public.gigo_finish_workflow_step('10000000-0000-4000-8000-000000000006','50000000-0000-4000-8000-000000000006','completed','{}'::jsonb,'{}'::jsonb,null,300);")"
if [[ "$CANCEL_ACTIVE_FINISH" != "t" ]]; then
  echo "Already-processing read-only step could not finish after cancellation." >&2
  exit 1
fi
CANCEL_FINAL_STATE="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select w.status || '|' || s.status from public.workflows w join public.workflow_steps s on s.workflow_id=w.id where s.id='10000000-0000-4000-8000-000000000006';")"
if [[ "$CANCEL_FINAL_STATE" != "cancelled|completed" ]]; then
  echo "Cancellation did not remain terminal after in-flight completion: $CANCEL_FINAL_STATE" >&2
  exit 1
fi

# Verify migration 0072 accepts only the exact internal task-status schema and
# stores the action as internal_execute in an owner-bound workflow.
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
insert into public.autonomy_policies(user_id,scope,enabled,require_approval)
values ('30000000-0000-4000-8000-000000000003','internal_execute',true,false)
on conflict (user_id,scope) do update set enabled=true, require_approval=false;
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000003',false);
select public.gigo_create_workflow(
  'internal task status integration',
  null,
  'integration-task-workflow-1',
  '{"version":1,"steps":[{"id":"set-status","action":"tasks_update_status","input":{"task_id":"50000000-0000-4000-8000-000000000005","status":"in_progress"},"idempotency_key":"task-status-step-001"}]}'::jsonb
);
SQL
INTERNAL_ACTION_CLASS="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select action_class from public.workflow_steps where action_name='tasks_update_status' and user_id='30000000-0000-4000-8000-000000000003' limit 1;")"
if [[ "$INTERNAL_ACTION_CLASS" != "internal_execute" ]]; then
  echo "Internal task workflow was not persisted with internal_execute action class: $INTERNAL_ACTION_CLASS" >&2
  exit 1
fi

# Verify the scheduled agent wrapper is service-role-only and still delegates
# to the same owner-bound, idempotent workflow validator.
AGENT_RPC_GRANTS="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c \
  "select has_function_privilege('authenticated','public.gigo_create_agent_workflow(uuid,text,text,text,jsonb)','EXECUTE')::text || '|' || has_function_privilege('service_role','public.gigo_create_agent_workflow(uuid,text,text,text,jsonb)','EXECUTE')::text;")"
if [[ "$AGENT_RPC_GRANTS" != "false|true" ]]; then
  echo "Agent workflow RPC grants are not service-role-only: $AGENT_RPC_GRANTS" >&2
  exit 1
fi
AGENT_WORKFLOW_RESULT="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 <<'SQL'
select set_config('request.jwt.claim.role','service_role',false);
select public.gigo_create_agent_workflow(
  '30000000-0000-4000-8000-000000000003',
  'scheduled agent integration',
  null,
  'agent-cycle-integration-1',
  '{"version":1,"steps":[{"id":"snapshot","action":"workspace_snapshot","input":{},"idempotency_key":"agent-cycle-integration-step-1"}]}'::jsonb
)->>'status';
SQL
)"
if [[ "$AGENT_WORKFLOW_RESULT" != *"queued" ]]; then
  echo "Service-role agent workflow wrapper did not create an owner-bound workflow: $AGENT_WORKFLOW_RESULT" >&2
  exit 1
fi

# Creator-course caption replacement and learner progress are owner-bound.
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
insert into public.creator_library_videos(id,user_id,title,platform,source_url,duration_seconds,rights_status)
values ('70000000-0000-4000-8000-000000000007','30000000-0000-4000-8000-000000000003','Owned source video','YouTube','https://video.example/owned',120,'owner_created');
set role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000003',false);
select public.gigo_replace_creator_caption_cues(
  '70000000-0000-4000-8000-000000000007',
  '[{"start_seconds":1.0,"end_seconds":3.0,"text":"Start with the brief."},{"start_seconds":4.0,"end_seconds":6.0,"text":"Map the process."}]'::jsonb
);
reset role;
insert into public.creator_courses(id,user_id,title,target_audience,promised_outcome,course_content)
values ('71000000-0000-4000-8000-000000000007','30000000-0000-4000-8000-000000000003','Integration course','New learners','Create a workflow','{"title":"Integration course","modules":[]}'::jsonb);
insert into public.creator_course_enrollments(id,user_id,course_id,learner_name,learner_email)
values ('72000000-0000-4000-8000-000000000007','30000000-0000-4000-8000-000000000003','71000000-0000-4000-8000-000000000007','Test learner','learner@example.com');
insert into public.creator_course_progress(user_id,course_id,enrollment_id,lesson_key,status,percent_complete)
values ('30000000-0000-4000-8000-000000000003','71000000-0000-4000-8000-000000000007','72000000-0000-4000-8000-000000000007','lesson-1-1','in_progress',40);
SQL
ANON_CREATOR_ACCESS="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname = any(array['creator_library_videos','creator_video_caption_cues','creator_courses','creator_course_modules','creator_course_lessons','creator_course_video_refs','creator_course_steps','creator_course_assets','creator_course_enrollments','creator_course_progress']) and has_table_privilege('anon',c.oid,'SELECT');")"
if [[ "$ANON_CREATOR_ACCESS" != "0" ]]; then
  echo "Anonymous role retains creator-table SELECT access: $ANON_CREATOR_ACCESS" >&2
  exit 1
fi
CAPTION_RPC_SECURITY="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c "select prosecdef::text || '|' || has_function_privilege('authenticated',p.oid,'EXECUTE')::text from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='gigo_replace_creator_caption_cues';")"
if [[ "$CAPTION_RPC_SECURITY" != "false|true" ]]; then
  echo "Caption RPC must be SECURITY INVOKER and authenticated-only: $CAPTION_RPC_SECURITY" >&2
  exit 1
fi

CAPTION_COUNT="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from public.creator_video_caption_cues where video_id='70000000-0000-4000-8000-000000000007';")"
if [[ "$CAPTION_COUNT" != "2" ]]; then
  echo "Creator caption RPC did not persist both cues: $CAPTION_COUNT" >&2
  exit 1
fi
PROGRESS_COUNT="$(psql "$WORKFLOW_TEST_DATABASE_URL" -X -qAt -v ON_ERROR_STOP=1 -c "select count(*) from public.creator_course_progress where lesson_key='lesson-1-1' and percent_complete=40;")"
if [[ "$PROGRESS_COUNT" != "1" ]]; then
  echo "Creator learner progress was not persisted: $PROGRESS_COUNT" >&2
  exit 1
fi

echo "Workflow database integration passed: concurrent claim exclusion, lease fencing, retry exhaustion, policy gates, pause/claim serialization, resume and cancel lifecycle transitions."

# Verify the new secret-key-compatible agent workflow RPC after concurrency tests.
# The new Supabase secret API key maps to the service_role Postgres role but is
# not a JWT, so authorization must come from function EXECUTE grants rather
# than a request.jwt.claim.role check. Prove the wrapper works as service_role.
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $$
begin
  if has_function_privilege('anon','public.gigo_create_agent_workflow(uuid,text,text,text,jsonb)','execute')
    or has_function_privilege('authenticated','public.gigo_create_agent_workflow(uuid,text,text,text,jsonb)','execute')
    or not has_function_privilege('service_role','public.gigo_create_agent_workflow(uuid,text,text,text,jsonb)','execute') then
    raise exception 'agent workflow wrapper execute grants are not service-role-only';
  end if;
end $$;
begin;
set local role service_role;
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000003',true);
select public.gigo_create_agent_workflow(
  '30000000-0000-4000-8000-000000000003',
  'secret-key service role integration',
  'Prove new non-JWT secret key role authorization through database grants.',
  'agent-cycle-secret-key-integration',
  '{"version":1,"steps":[{"id":"read-tasks","action":"tasks_list","input":{},"depends_on":[],"idempotency_key":"agent-cycle-secret-key-step"}]}'::jsonb
);
commit;
do $$
begin
  if not exists(select 1 from public.workflows where user_id='30000000-0000-4000-8000-000000000003' and idempotency_key='agent-cycle-secret-key-integration') then
    raise exception 'service-role agent workflow wrapper did not persist the owner workflow';
  end if;
end $$;
SQL
