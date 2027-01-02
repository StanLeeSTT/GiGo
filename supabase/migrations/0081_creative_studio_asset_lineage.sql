-- Extend the shared private creative asset library with studio identity and provenance.
alter table public.creative_assets
  add column if not exists studio text not null default 'general',
  add column if not exists asset_role text not null default 'generated',
  add column if not exists parent_asset_id uuid references public.creative_assets(id) on delete set null,
  add column if not exists rights_status text not null default 'not_applicable',
  add column if not exists actual_neurons integer;

alter table public.creative_assets drop constraint if exists creative_assets_studio_check;
alter table public.creative_assets add constraint creative_assets_studio_check
  check (studio in ('general','property','ad','shorts_thumbnail','course_cover','course_illustration'));
alter table public.creative_assets drop constraint if exists creative_assets_asset_role_check;
alter table public.creative_assets add constraint creative_assets_asset_role_check
  check (asset_role in ('source','generated','edited','export'));
alter table public.creative_assets drop constraint if exists creative_assets_rights_status_check;
alter table public.creative_assets add constraint creative_assets_rights_status_check
  check (rights_status in ('not_applicable','owner_owned','licensed','permission_granted','pending_review'));
alter table public.creative_assets drop constraint if exists creative_assets_actual_neurons_check;
alter table public.creative_assets add constraint creative_assets_actual_neurons_check
  check (actual_neurons is null or actual_neurons between 0 and 100000);

create index if not exists creative_assets_parent_asset_idx
  on public.creative_assets(user_id,parent_asset_id) where parent_asset_id is not null;
create index if not exists creative_assets_studio_recent_idx
  on public.creative_assets(user_id,studio,created_at desc);

comment on column public.creative_assets.studio is
  'Shared GiGo studio classification: property, ad, shorts thumbnail, course cover/illustration or general.';
comment on column public.creative_assets.parent_asset_id is
  'Optional source asset lineage. Original uploads and generated derivatives remain separate private objects.';
comment on column public.creative_assets.rights_status is
  'Rights/permission review state for source material. A public URL alone is not a permission grant.';
comment on column public.creative_assets.actual_neurons is
  'Provider-reported actual usage when available; null means not measured.';
