#!/usr/bin/env bash
set -euo pipefail

: "${CREATIVE_WHOP_TEST_DATABASE_URL:?CREATIVE_WHOP_TEST_DATABASE_URL is required}"
root="$(cd "$(dirname "$0")/.." && pwd)"
psql "$CREATIVE_WHOP_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
create extension if not exists pgcrypto;
create schema if not exists auth;
create schema if not exists storage;

do $$
begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
end
$$;

create table if not exists auth.users (id uuid primary key);
create or replace function auth.uid()
returns uuid language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);
create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null,
  name text not null
);
alter table storage.objects enable row level security;
create or replace function storage.foldername(object_name text)
returns text[] language sql immutable
as $$ select string_to_array(object_name, '/') $$;

create or replace function public.set_updated_at()
returns trigger language plpgsql
as $$ begin new.updated_at = now(); return new; end $$;

create table if not exists public.creator_course_distributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  whop_account_id text not null,
  status text not null default 'draft',
  checkout_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

grant usage on schema auth, storage, public to authenticated;
grant execute on function auth.uid() to authenticated;
grant execute on function storage.foldername(text) to authenticated;
grant select, insert, update, delete on storage.objects to authenticated;
grant select on storage.buckets to authenticated;
SQL

psql "$CREATIVE_WHOP_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$root/supabase/migrations/0054_creative_image_generation.sql"
psql "$CREATIVE_WHOP_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$root/supabase/migrations/0081_creative_studio_asset_lineage.sql"
psql "$CREATIVE_WHOP_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$root/supabase/migrations/0082_whop_course_distribution_provider_ids.sql"
psql "$CREATIVE_WHOP_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f "$root/supabase/migrations/0083_creative_image_delivery_retention.sql"

psql "$CREATIVE_WHOP_TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
insert into auth.users(id) values
  ('30000000-0000-4000-8000-000000000003'),
  ('40000000-0000-4000-8000-000000000004')
on conflict do nothing;

do $$
declare
  required_columns text[] := array['studio','asset_role','parent_asset_id','rights_status','actual_neurons','delivery_confirmed_at','delete_after','storage_deleted_at'];
  missing text;
begin
  select string_agg(column_name, ',') into missing
  from unnest(required_columns) as required(column_name)
  where not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='creative_assets' and columns.column_name=required.column_name
  );
  if missing is not null then raise exception 'CREATIVE_ASSET_COLUMNS_MISSING:%', missing; end if;
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='creator_course_distributions' and column_name='whop_experience_id') then
    raise exception 'WHOP_EXPERIENCE_COLUMN_MISSING';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='creator_course_distributions' and column_name='whop_course_id') then
    raise exception 'WHOP_COURSE_COLUMN_MISSING';
  end if;
end
$$;

set request.jwt.claim.sub = '30000000-0000-4000-8000-000000000003';
set role authenticated;
insert into public.creative_assets(user_id,title,prompt,model,object_key,studio,asset_role,rights_status)
values (
  auth.uid(),
  'isolated migration test',
  'A safe test prompt',
  '@cf/black-forest-labs/flux-1-schnell',
  auth.uid()::text || '/10000000-0000-4000-8000-000000000001.jpg',
  'ad','generated','not_applicable'
);
do $$
begin
  if (select count(*) from public.creative_assets) <> 1 then raise exception 'CREATIVE_ASSET_OWNER_READ_FAILED'; end if;
  if (select reserved_neurons from public.gigo_reserve_creative_generation(400)) <> 400 then raise exception 'CREATIVE_QUOTA_RESERVATION_FAILED'; end if;
  update public.creative_assets
  set delivery_confirmed_at='2027-01-02T00:00:00Z',
      delete_after='2027-01-16T00:00:00Z'
  where title='isolated migration test';
  if not exists (
    select 1 from public.creative_assets
    where title='isolated migration test'
      and delete_after = delivery_confirmed_at + interval '14 days'
      and storage_deleted_at is null
  ) then raise exception 'CREATIVE_RETENTION_WINDOW_FAILED'; end if;
  begin
    update public.creative_assets
    set delete_after=delivery_confirmed_at + interval '13 days'
    where title='isolated migration test';
    raise exception 'CREATIVE_RETENTION_INVALID_WINDOW_ACCEPTED';
  exception when check_violation then
    null;
  end;
end
$$;
reset role;

set request.jwt.claim.sub = '40000000-0000-4000-8000-000000000004';
set role authenticated;
do $$
begin
  if (select count(*) from public.creative_assets) <> 0 then raise exception 'CREATIVE_ASSET_OWNER_ISOLATION_FAILED'; end if;
end
$$;
reset role;

insert into public.creator_course_distributions(user_id,whop_account_id,status)
values ('30000000-0000-4000-8000-000000000003','biz_test','draft');

do $$
begin
  begin
    update public.creator_course_distributions
    set status='published'
    where whop_account_id='biz_test';
    raise exception 'PUBLISHED_COURSE_WITHOUT_PROVIDER_IDS_WAS_ACCEPTED';
  exception when check_violation then
    null;
  end;
end
$$;

update public.creator_course_distributions
set whop_experience_id='exp_test1234',
    whop_course_id='cors_test1234',
    checkout_url='https://whop.com/checkout/test',
    course_published_at=now(),
    status='published'
where whop_account_id='biz_test';

do $$
begin
  if not exists (select 1 from public.creator_course_distributions where whop_account_id='biz_test' and status='published' and whop_experience_id='exp_test1234' and whop_course_id='cors_test1234') then
    raise exception 'WHOP_PUBLISHED_COURSE_READBACK_FAILED';
  end if;
end
$$;

select 'creative_and_whop_migrations_passed' as result;
