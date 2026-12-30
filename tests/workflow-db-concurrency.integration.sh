#!/usr/bin/env bash
set -euo pipefail

: "${WORKFLOW_TEST_DATABASE_URL:?WORKFLOW_TEST_DATABASE_URL is required}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/tests/fixtures/workflow-db-bootstrap.sql"
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0063_durable_workflows.sql"
psql "$WORKFLOW_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$ROOT/supabase/migrations/0065_pause_aware_workflow_claims.sql"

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

echo "Workflow database integration passed: concurrent claim exclusion, lease recovery/fencing, retry exhaustion, and owner pause/policy gates."
