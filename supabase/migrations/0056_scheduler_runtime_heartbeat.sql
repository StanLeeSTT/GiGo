-- Persist bounded, non-secret evidence of the most recent Worker scheduler tick.
-- The singleton row is readable/writable only by the trusted service role.
create table if not exists public.scheduler_heartbeat (
  singleton boolean primary key default true check (singleton),
  last_heartbeat_at timestamptz,
  last_outcome text check (last_outcome is null or last_outcome in ('success','failure')),
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  dispatched_jobs integer not null default 0 check (dispatched_jobs >= 0),
  claimed_jobs integer not null default 0 check (claimed_jobs >= 0),
  completed_jobs integer not null default 0 check (completed_jobs >= 0),
  retried_jobs integer not null default 0 check (retried_jobs >= 0),
  failed_jobs integer not null default 0 check (failed_jobs >= 0),
  error_code text check (error_code is null or error_code ~ '^[A-Z0-9_]{1,64}$'),
  updated_at timestamptz not null default now()
);

insert into public.scheduler_heartbeat (singleton)
values (true)
on conflict (singleton) do nothing;

alter table public.scheduler_heartbeat enable row level security;
revoke all on table public.scheduler_heartbeat from public, anon, authenticated, service_role;
grant select, update on table public.scheduler_heartbeat to service_role;

comment on table public.scheduler_heartbeat is
  'Single-row, non-secret scheduler runtime heartbeat. Access is restricted to the trusted Worker service role.';
