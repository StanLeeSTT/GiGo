-- Private, single-owner Telegram pairing and idempotent webhook receipts.
-- All access is through the trusted Worker using the Supabase service key.
create table if not exists public.telegram_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  telegram_user_id text not null unique check (telegram_user_id ~ '^[0-9]{1,24}$'),
  chat_id text not null unique check (chat_id ~ '^-?[0-9]{1,24}$'),
  username text,
  first_name text,
  assistant_conversation_id uuid references public.assistant_conversations(id) on delete set null,
  notifications_enabled boolean not null default true,
  is_enabled boolean not null default true,
  linked_at timestamptz not null default now(),
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- GiGo is deliberately single-owner in this phase: at most one Telegram connection.
create unique index if not exists telegram_connections_single_owner_idx
  on public.telegram_connections ((true));

create table if not exists public.telegram_pairing_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Only one active pairing code globally, matching the single-owner product boundary.
create unique index if not exists telegram_pairing_tokens_single_owner_idx
  on public.telegram_pairing_tokens ((true));

create table if not exists public.telegram_update_receipts (
  update_id bigint primary key check (update_id >= 0),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'processing' check (status in ('processing','completed','failed')),
  error_code text,
  processed_at timestamptz,
  received_at timestamptz not null default now()
);

create index if not exists telegram_update_receipts_user_received_idx
  on public.telegram_update_receipts (user_id, received_at desc);

create table if not exists public.telegram_delivery_receipts (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references public.jobs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'queued' check (status in ('queued','sending','sent','failed','skipped')),
  attempts integer not null default 0 check (attempts >= 0 and attempts <= 5),
  next_attempt_at timestamptz not null default now(),
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists telegram_delivery_due_idx
  on public.telegram_delivery_receipts (status, next_attempt_at)
  where status in ('queued','failed');

create or replace function public.gigo_telegram_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists telegram_delivery_receipts_set_updated_at on public.telegram_delivery_receipts;
create trigger telegram_delivery_receipts_set_updated_at
before update on public.telegram_delivery_receipts
for each row execute function public.gigo_telegram_set_updated_at();

drop trigger if exists telegram_connections_set_updated_at on public.telegram_connections;
create trigger telegram_connections_set_updated_at
before update on public.telegram_connections
for each row execute function public.gigo_telegram_set_updated_at();

alter table public.telegram_connections enable row level security;
alter table public.telegram_pairing_tokens enable row level security;
alter table public.telegram_update_receipts enable row level security;
alter table public.telegram_delivery_receipts enable row level security;

revoke all on public.telegram_connections from public, anon, authenticated;
revoke all on public.telegram_pairing_tokens from public, anon, authenticated;
revoke all on public.telegram_update_receipts from public, anon, authenticated;
revoke all on public.telegram_delivery_receipts from public, anon, authenticated;
grant select, insert, update, delete on public.telegram_connections to service_role;
grant select, insert, update, delete on public.telegram_pairing_tokens to service_role;
grant select, insert, update, delete on public.telegram_update_receipts to service_role;
grant select, insert, update, delete on public.telegram_delivery_receipts to service_role;

comment on table public.telegram_connections is
  'Single-owner Telegram Bot API connection. Only the trusted GiGo Worker may access it.';
comment on table public.telegram_pairing_tokens is
  'Short-lived SHA-256 pairing tokens. Raw pairing codes are never stored.';
comment on table public.telegram_update_receipts is
  'Idempotency ledger for Telegram webhook update IDs.';
comment on table public.telegram_delivery_receipts is
  'Durable, bounded retry queue for owner Telegram notifications; one receipt per completed job.';
