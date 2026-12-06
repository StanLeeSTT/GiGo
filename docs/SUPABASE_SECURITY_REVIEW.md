# Supabase security and performance review — 2026-12-06

## Scope and method

This review used the connected Supabase project's Security and Performance issues/advisors plus read-only PostgreSQL catalog queries before and after the approved migrations.

Project ref: `evluebrvgleewebddhjl` (GiGo, ACTIVE_HEALTHY, PostgreSQL 17).

## Applied hardening

Both migrations below were explicitly authorized and successfully applied to the live project. The first attempt at the RLS optimization failed its postflight assertion and rolled back in full; the corrected canonical migration was then applied successfully. The migration ledger records both applied migrations. Do not replay either migration or the one-file bundle against this existing project.

### Trigger-only SECURITY DEFINER functions

Before the migration, six trigger handlers were directly executable by API roles:

- `public.gigo_check_research_document_owner()`
- `public.gigo_check_research_evidence_ownership()`
- `public.gigo_enforce_outreach_copy_policy()`
- `public.gigo_guard_outreach_send_eligibility()`
- `public.gigo_schedule_next_outreach_followup()`
- `public.handle_new_user()`

The migration also hardens `public.set_updated_at()`, a trigger-only invoker function.

Applied migration: `20261206081143_harden_trigger_function_privileges.sql`.

It revokes EXECUTE from `PUBLIC`, `anon` and `authenticated` on the six trigger handlers and `set_updated_at()`; sets the timestamp helper's search_path to `pg_catalog`; and asserts all seven trigger bindings remain present. Post-application catalog checks confirmed all seven functions deny direct execution to `anon` and `authenticated`, while their trigger bindings remain intact.

The two Operations Centre owner RPCs checked after application, `gigo_operations_mutate(text,text,uuid,jsonb)` and `gigo_set_autonomy_pause(boolean,text)`, remain executable by `authenticated` and not by `anon`.

### RLS tables without client policies

The five reviewed tables `telegram_connections`, `telegram_delivery_receipts`, `telegram_pairing_tokens`, `telegram_update_receipts` and `whop_payment_events` have RLS enabled and no `anon`/`authenticated` table grants. They are service-role-only integration tables. No broad client policies should be added.

## Performance hardening

### RLS initplan warnings

Before the migration, 59 public RLS policies used direct `auth.uid()` expressions.

Applied migration: `20261206081350_optimize_rls_auth_initplans.sql`.

It preserves existing scalar-wrapped calls, converts direct `auth.uid()` calls to scalar subqueries, and alters only policy expressions. It does not create/drop policies or change their roles, commands, ownership predicates or table grants. Its postflight assertion accounts for PostgreSQL's normalized `pg_policies` output.

Post-application verification confirmed:
- All 59 public policies remain present.
- Zero policies retain direct/unwrapped `auth.uid()` expressions.
- The migration ledger records the migration as applied.

### Unused indexes

The earlier advisor reported 38 unused indexes, including indexes for newer GiGo modules. Usage counters can be low or reset before those workflows receive production traffic. No index is dropped based only on the unused-index warning; retain them until workload and query-plan evidence supports a removal.

## Remaining findings and limits

- The post-change Supabase issues response still reports nine authenticated SECURITY DEFINER RPC warnings. These are the intentionally retained owner-authenticated RPC surface. Do not blanket-revoke them; review each function's authorization body and exact product use before changing grants.
- Leaked-password protection remains disabled. Supabase documents this as a Pro-and-above feature, so it remains a known Free-plan limitation under GiGo's free-first constraint. Do not upgrade solely to clear the warning without owner approval.
- The five service-role-only integration tables remain intentionally inaccessible to client roles.
- The earlier Health Advisor check reported no findings; recheck it as part of future release reviews.

References:
- https://supabase.com/docs/guides/auth/password-security
- https://supabase.com/docs/guides/database/postgres/row-level-security#call-functions-with-select
