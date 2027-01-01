\set ON_ERROR_STOP on
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key);
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create table public.autonomy_control_state (
  user_id uuid primary key references auth.users(id),
  is_paused boolean not null default true
);
create table public.autonomy_policies (
  user_id uuid not null references auth.users(id),
  scope text not null,
  enabled boolean not null default false,
  require_approval boolean not null default true,
  primary key(user_id, scope)
);

create table public.autonomy_audit_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  tool_name text not null,
  action_class text not null,
  decision text not null,
  reason_code text,
  target_ref text,
  idempotency_key text not null,
  result_summary text,
  created_at timestamptz not null default now()
);
