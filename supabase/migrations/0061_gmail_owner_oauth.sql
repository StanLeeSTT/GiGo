-- Owner-only Gmail OAuth connection and encrypted refresh-token storage.
-- Shared outbound quota and attempt audit are defined in 0060_shared_outbound_quota.sql.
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

alter table public.gmail_oauth_states enable row level security;
alter table public.gmail_owner_connections enable row level security;

revoke all on public.gmail_oauth_states from public, anon, authenticated, service_role;
revoke all on public.gmail_owner_connections from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.gmail_oauth_states, public.gmail_owner_connections to service_role;

comment on table public.gmail_owner_connections is
  'Owner-only Gmail OAuth connection. Refresh tokens are AES-GCM encrypted by the Cloudflare Worker; only gmail.send is permitted.';
