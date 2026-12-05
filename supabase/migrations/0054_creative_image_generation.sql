-- Free-only image generation assets and daily neuron reservation ledger.
-- Failed attempts remain reserved to prevent retries from evading the daily cap.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gigo-creative-private','gigo-creative-private',false,5242880,array['image/jpeg']::text[])
on conflict (id) do update set public=false,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists gigo_creative_storage_select on storage.objects;
create policy gigo_creative_storage_select on storage.objects for select to authenticated
using (bucket_id='gigo-creative-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists gigo_creative_storage_insert on storage.objects;
create policy gigo_creative_storage_insert on storage.objects for insert to authenticated
with check (bucket_id='gigo-creative-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists gigo_creative_storage_delete on storage.objects;
create policy gigo_creative_storage_delete on storage.objects for delete to authenticated
using (bucket_id='gigo-creative-private' and (storage.foldername(name))[1]=(select auth.uid())::text);

create table if not exists public.creative_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  prompt text not null check (char_length(prompt) between 1 and 2048),
  model text not null check (model = '@cf/black-forest-labs/flux-1-schnell'),
  object_key text not null unique check (object_key like user_id::text || '/%'),
  content_type text not null default 'image/jpeg' check (content_type = 'image/jpeg'),
  byte_size integer check (byte_size is null or byte_size between 1 and 5242880),
  status text not null default 'generating' check (status in ('generating','ready','failed')),
  reserved_neurons integer not null default 400 check (reserved_neurons = 400),
  failure_code text check (failure_code is null or char_length(failure_code) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists creative_assets_owner_recent_idx on public.creative_assets(user_id, created_at desc);
alter table public.creative_assets enable row level security;
drop policy if exists creative_assets_owner_all on public.creative_assets;
create policy creative_assets_owner_all on public.creative_assets for all
using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.creative_assets to authenticated;
drop trigger if exists creative_assets_set_updated_at on public.creative_assets;
create trigger creative_assets_set_updated_at before update on public.creative_assets
for each row execute function public.set_updated_at();

create table if not exists public.creative_generation_daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  reserved_neurons integer not null default 0 check (reserved_neurons between 0 and 8000),
  generation_count integer not null default 0 check (generation_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date)
);
alter table public.creative_generation_daily_usage enable row level security;
alter table public.creative_generation_daily_usage enable row level security;
drop policy if exists creative_generation_usage_owner_read on public.creative_generation_daily_usage;
create policy creative_generation_usage_owner_read on public.creative_generation_daily_usage for select to authenticated using (user_id = auth.uid());
revoke all on public.creative_generation_daily_usage from public, anon, authenticated;
grant select on public.creative_generation_daily_usage to authenticated;

create or replace function public.gigo_reserve_creative_generation(p_reserved_neurons integer default 400)
returns table(usage_date date, reserved_neurons integer, daily_limit integer)
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_usage_date date := (now() at time zone 'utc')::date;
  v_reserved integer;
begin
  if v_user_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  if p_reserved_neurons <> 400 then raise exception 'INVALID_RESERVATION_AMOUNT'; end if;
  insert into public.creative_generation_daily_usage(user_id, usage_date, reserved_neurons, generation_count)
  values (v_user_id, v_usage_date, p_reserved_neurons, 1)
  on conflict (user_id, usage_date) do update
    set reserved_neurons = public.creative_generation_daily_usage.reserved_neurons + excluded.reserved_neurons,
        generation_count = public.creative_generation_daily_usage.generation_count + 1,
        updated_at = now()
    where public.creative_generation_daily_usage.reserved_neurons + excluded.reserved_neurons <= 8000
  returning reserved_neurons into v_reserved;
  if v_reserved is null then raise exception 'DAILY_IMAGE_QUOTA_EXCEEDED'; end if;
  return query select v_usage_date, v_reserved, 8000;
end;
$$;
revoke all on function public.gigo_reserve_creative_generation(integer) from public, anon;
grant execute on function public.gigo_reserve_creative_generation(integer) to authenticated;

comment on table public.creative_assets is 'Owner-private generated images in gigo-creative-private. Only FLUX.1 schnell is enabled; no paid fallback.';
comment on table public.creative_generation_daily_usage is 'Conservative daily image-generation reservation ledger. Failed attempts are not refunded.';
comment on function public.gigo_reserve_creative_generation(integer) is 'Atomically reserves 400 neurons per image up to 8,000 reserved neurons per UTC day for the authenticated owner.';
