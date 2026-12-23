-- Owner-only Gmail OAuth connection, encrypted refresh-token storage and hard daily send cap.
-- The application stores only the Gmail send scope; inbox access is not requested.
create table if not exists public.gmail_oauth_states (
  state_hash text primary key check (state_hash ~ '^[A-Za-z0-9_-]{40,64}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_verifier_ciphertext text not null check (char_length(code_verifier_ciphertext) between 40 and 1000),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists gmail_oauth_states_expiry_idx
  on public.gmail_oauth_states(expires_at);

create table if not exists public.gmail_owner_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sender_email text not null check (lower(sender_email) = 'thegreatmind601@gmail.com'),
  refresh_token_ciphertext text not null check (char_length(refresh_token_ciphertext) between 40 and 4000),
  granted_scope text not null check (granted_scope = 'https://www.googleapis.com/auth/gmail.send'),
  identity_verified boolean not null default false,
  identity_verified_at timestamptz,
  connected_at timestamptz not null default now(),
  last_test_sent_at timestamptz,
  revoked_at timestamptz,
  check ((identity_verified = false and identity_verified_at is null) or (identity_verified = true and identity_verified_at is not null))
);

create table if not exists public.gmail_daily_send_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  local_send_date date not null,
  attempted_count integer not null default 0 check (attempted_count between 0 and 10),
  updated_at timestamptz not null default now(),
  primary key (user_id, local_send_date)
);

alter table public.gmail_oauth_states enable row level security;
alter table public.gmail_owner_connections enable row level security;
alter table public.gmail_daily_send_usage enable row level security;

revoke all on public.gmail_oauth_states from public, anon, authenticated;
revoke all on public.gmail_owner_connections from public, anon, authenticated;
revoke all on public.gmail_daily_send_usage from public, anon, authenticated;
grant select, insert, update, delete on public.gmail_oauth_states, public.gmail_owner_connections to service_role;

create or replace function public.gigo_reserve_gmail_daily_send(
  p_owner_id uuid,
  p_daily_limit integer default 10
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  reserved_count integer;
  local_date date := (now() at time zone 'Africa/Lagos')::date;
  safe_limit integer := greatest(1, least(coalesce(p_daily_limit, 10), 10));
begin
  if p_owner_id is null then
    raise exception 'GMAIL_OWNER_REQUIRED' using errcode = '22023';
  end if;

  insert into public.gmail_daily_send_usage as usage(user_id, local_send_date, attempted_count)
  values (p_owner_id, local_date, 1)
  on conflict (user_id, local_send_date) do update
    set attempted_count = usage.attempted_count + 1,
        updated_at = now()
    where usage.attempted_count < safe_limit
  returning attempted_count into reserved_count;

  if reserved_count is null then
    raise exception 'GMAIL_DAILY_LIMIT_REACHED' using errcode = '54000';
  end if;

  return reserved_count;
end;
$$;

revoke all on function public.gigo_reserve_gmail_daily_send(uuid, integer) from public, anon, authenticated;
grant execute on function public.gigo_reserve_gmail_daily_send(uuid, integer) to service_role;

comment on table public.gmail_owner_connections is
  'Owner-only Gmail OAuth connection. Refresh tokens are AES-GCM encrypted by the Cloudflare Worker; only gmail.send is permitted.';
comment on table public.gmail_daily_send_usage is
  'Atomic GiGo outbound send-attempt counter in Africa/Lagos local dates. Hard maximum is ten attempts per day, including test messages.';
comment on function public.gigo_reserve_gmail_daily_send(uuid, integer) is
  'Service-role-only atomic send reservation. The caller cannot raise the limit above ten; reserved attempts are never refunded automatically.';
