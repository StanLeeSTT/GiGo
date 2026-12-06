# Supabase security and performance review — 2026-12-06

## Scope and method

This review used the connected Supabase project's Security Advisor, Performance Advisor and read-only PostgreSQL catalog queries. No production DDL, data mutation, secret change or migration application was performed.

Project ref: `evluebrvgleewebddhjl`.

## Security findings

### Trigger-only SECURITY DEFINER functions

The live advisor reported six `anon_security_definer_function_executable` findings and fifteen `authenticated_security_definer_function_executable` findings.

Catalog inspection confirmed the six anonymous-callable functions are trigger handlers, not intended PostgREST RPCs:

- `public.gigo_check_research_document_owner()`
- `public.gigo_check_research_evidence_ownership()`
- `public.gigo_enforce_outreach_copy_policy()`
- `public.gigo_guard_outreach_send_eligibility()`
- `public.gigo_schedule_next_outreach_followup()`
- `public.handle_new_user()`

The same six appear in the authenticated warning. The other nine authenticated SECURITY DEFINER RPCs were individually inspected: each contains an `auth.uid()` owner guard and has an empty/fixed search path. They are intended owner-authenticated Operations Centre/outreach RPCs and must not be blanket-revoked.

Prepared migration: `20261206081143_harden_trigger_function_privileges.sql`.

It revokes `EXECUTE` from `PUBLIC`, `anon` and `authenticated` on the six trigger-only functions and `public.set_updated_at()`; it fixes the timestamp helper's search path to `pg_catalog`. A postflight block verifies that the trigger bindings still exist, API-role execution is denied, and owner RPC privileges remain intact.

### RLS tables without user policies

The five reviewed tables `telegram_connections`, `telegram_delivery_receipts`, `telegram_pairing_tokens`, `telegram_update_receipts` and `whop_payment_events` have RLS enabled and no `anon`/`authenticated` table grants. They are service-role-only integration tables. No broad client policies should be added.

### Leaked-password protection

The advisor reports this disabled. Supabase's current documentation says leaked-password protection is available on Pro and above and is not included on Free. This is intentionally not worked around with a paid upgrade under GiGo's free-first constraint. Keep strong password requirements and owner MFA where available; record this as a known Free-plan limitation.

Reference: https://supabase.com/docs/guides/auth/password-security

## Performance findings

### RLS initplan warnings

The live Performance Advisor reported 59 policies with direct `auth.uid()` calls. A read-only `pg_policies` query confirmed all 59 use `auth.uid()`; none rely on `auth.jwt()` or `current_setting()`.

Prepared migration: `20261206081350_optimize_rls_auth_initplans.sql`.

The migration reads the current public policies, preserves existing scalar-wrapped calls, replaces direct `auth.uid()` occurrences with `(select auth.uid())`, and alters only the policy expressions. It does not create/drop policies or change their roles, commands, ownership predicates or table grants. It verifies that no unwrapped calls remain. This follows Supabase's documented RLS initplan optimization: https://supabase.com/docs/guides/database/postgres/row-level-security#call-functions-with-select

### Unused indexes

The advisor reported 38 unused indexes. These include indexes for newer GiGo modules (collection, Whop, Telegram, outreach and operations). Usage counters can be low or reset before these workflows receive production traffic. No index is dropped based only on the current unused-index warning; retain them until workload and query-plan evidence supports a removal.

## Health and release status

- Supabase Health Advisor: no findings at the time of review.
- The two migrations above are prepared in the draft PR and included in the canonical one-file setup bundle for fresh installations.
- Neither migration has been applied to the live Supabase project.
- Do not rerun migration 0055 or replay the one-file setup bundle against the existing project.
- After explicit authorization to apply these new migrations, re-run Security and Performance Advisors and verify the intended findings have cleared. Keep the nine owner-authenticated RPCs and service-only table boundaries intact.
