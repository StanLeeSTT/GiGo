-- Start a 14-day retention window only after the owner confirms delivery.
-- Keep metadata as a tombstone after object deletion for audit/idempotency.
alter table public.creative_assets
  add column if not exists delivery_confirmed_at timestamptz,
  add column if not exists delete_after timestamptz,
  add column if not exists storage_deleted_at timestamptz;

alter table public.creative_assets
  drop constraint if exists creative_assets_delivery_retention_consistent;
alter table public.creative_assets
  add constraint creative_assets_delivery_retention_consistent
  check (
    (delivery_confirmed_at is null and delete_after is null)
    or (delivery_confirmed_at is not null and delete_after = delivery_confirmed_at + interval '14 days')
  );

create index if not exists creative_assets_retention_due_idx
  on public.creative_assets(delete_after)
  where delivery_confirmed_at is not null and storage_deleted_at is null;

comment on column public.creative_assets.delivery_confirmed_at is 'Owner-confirmed delivery timestamp; starts the 14-day private image retention window.';
comment on column public.creative_assets.delete_after is 'Exact expiry timestamp, fixed at delivery confirmation plus 14 days.';
comment on column public.creative_assets.storage_deleted_at is 'Timestamp the private Storage object was successfully deleted; metadata is retained as an audit tombstone.';
