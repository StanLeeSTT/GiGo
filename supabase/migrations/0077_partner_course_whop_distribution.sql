-- Partner-authorized creator courses and Whop distribution tracking.
-- Public social content is research input only; commercial derivative publishing
-- requires verified partner authorization for course derivation, sale and promotion.

create unique index if not exists partner_candidates_id_user_id_uidx
  on public.partner_candidates(id,user_id);

alter table public.creator_library_videos
  add column if not exists partner_candidate_id uuid,
  add column if not exists partner_authorization_id uuid;

create table if not exists public.creator_partner_authorizations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  partner_candidate_id uuid not null,
  status text not null default 'draft'
    check (status in ('draft','requested','granted','denied','revoked','expired')),
  partner_identity_confirmed boolean not null default false,
  confirmation_method text check (confirmation_method is null or confirmation_method in ('signed_agreement','email_confirmation','platform_message','contract','other')),
  evidence_url text,
  evidence_sha256 text check (evidence_sha256 is null or evidence_sha256 ~ '^[0-9a-f]{64}$'),
  authorized_platforms text[] not null default '{}',
  authorized_uses text[] not null default '{}',
  restrictions text,
  effective_at timestamptz,
  expires_at timestamptz,
  verified_at timestamptz,
  verified_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,user_id),
  foreign key(partner_candidate_id,user_id)
    references public.partner_candidates(id,user_id) on delete cascade,
  check (expires_at is null or effective_at is null or expires_at > effective_at),
  check (
    status <> 'granted' or (
      partner_identity_confirmed = true
      and confirmation_method is not null
      and evidence_url is not null
      and verified_at is not null
      and verified_by = user_id
      and 'derive_course' = any(authorized_uses)
      and 'commercial_distribution' = any(authorized_uses)
      and 'promote_course_link' = any(authorized_uses)
      and cardinality(authorized_platforms) > 0
    )
  ),
  check (status <> 'revoked' or revoked_at is not null)
);

create index if not exists creator_partner_authorizations_owner_partner_idx
  on public.creator_partner_authorizations(user_id,partner_candidate_id,created_at desc);

alter table public.creator_library_videos
  add constraint creator_library_videos_partner_owner_fk
    foreign key(partner_candidate_id,user_id)
    references public.partner_candidates(id,user_id) on delete restrict,
  add constraint creator_library_videos_partner_authorization_fk
    foreign key(partner_authorization_id,user_id)
    references public.creator_partner_authorizations(id,user_id) on delete restrict;

alter table public.creator_courses
  add column if not exists partner_candidate_id uuid,
  add column if not exists partner_authorization_id uuid,
  add constraint creator_courses_partner_owner_fk
    foreign key(partner_candidate_id,user_id)
    references public.partner_candidates(id,user_id) on delete restrict,
  add constraint creator_courses_partner_authorization_fk
    foreign key(partner_authorization_id,user_id)
    references public.creator_partner_authorizations(id,user_id) on delete restrict;

create table if not exists public.creator_course_distributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null,
  partner_candidate_id uuid not null,
  partner_authorization_id uuid not null,
  provider text not null default 'whop' check (provider = 'whop'),
  status text not null default 'draft'
    check (status in ('draft','ready_for_approval','approval_pending','publishing','published','paused','failed','reconciliation_required')),
  whop_account_id text not null,
  whop_product_id text,
  whop_variant_id text,
  checkout_url text,
  price_amount numeric(12,2) check (price_amount is null or price_amount >= 0),
  price_currency char(3) not null default 'USD' check (price_currency ~ '^[A-Z]{3}$'),
  approval_request_id uuid references public.approval_requests(id) on delete restrict,
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 200),
  provider_result jsonb not null default '{}'::jsonb,
  last_error_code text,
  last_error_summary text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,user_id),
  unique(user_id,idempotency_key),
  foreign key(course_id,user_id) references public.creator_courses(id,user_id) on delete cascade,
  foreign key(partner_candidate_id,user_id) references public.partner_candidates(id,user_id) on delete restrict,
  foreign key(partner_authorization_id,user_id) references public.creator_partner_authorizations(id,user_id) on delete restrict,
  check (
    status not in ('published','publishing','approval_pending','ready_for_approval')
    or (price_amount is not null and approval_request_id is not null)
  ),
  check (status <> 'published' or (whop_product_id is not null and whop_variant_id is not null and checkout_url is not null and published_at is not null))
);

create index if not exists creator_course_distributions_owner_recent_idx
  on public.creator_course_distributions(user_id,created_at desc);
create index if not exists creator_course_distributions_course_idx
  on public.creator_course_distributions(user_id,course_id,status);

alter table public.creator_partner_authorizations enable row level security;
alter table public.creator_course_distributions enable row level security;

create policy creator_partner_authorizations_owner_all
  on public.creator_partner_authorizations for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy creator_course_distributions_owner_read
  on public.creator_course_distributions for select to authenticated
  using (user_id = auth.uid());

revoke all on public.creator_partner_authorizations,public.creator_course_distributions from anon;
grant select,insert,update,delete on public.creator_partner_authorizations to authenticated;
grant select on public.creator_course_distributions to authenticated;
grant all on public.creator_partner_authorizations,public.creator_course_distributions to service_role;

create or replace function public.gigo_guard_partner_course_distribution()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_authorization public.creator_partner_authorizations%rowtype;
  v_course public.creator_courses%rowtype;
begin
  select * into v_authorization
  from public.creator_partner_authorizations
  where id = new.partner_authorization_id
    and user_id = new.user_id
    and partner_candidate_id = new.partner_candidate_id;

  if not found or v_authorization.status <> 'granted'
    or v_authorization.partner_identity_confirmed is not true
    or v_authorization.verified_at is null
    or v_authorization.verified_by is distinct from new.user_id
    or (v_authorization.effective_at is not null and v_authorization.effective_at > now())
    or (v_authorization.expires_at is not null and v_authorization.expires_at <= now())
    or v_authorization.revoked_at is not null
    or not ('derive_course' = any(v_authorization.authorized_uses))
    or not ('commercial_distribution' = any(v_authorization.authorized_uses))
    or not ('promote_course_link' = any(v_authorization.authorized_uses)) then
    raise exception 'verified partner authorization for course creation, commercial distribution and link promotion is required'
      using errcode = '42501';
  end if;

  select * into v_course from public.creator_courses
  where id = new.course_id and user_id = new.user_id;
  if not found or v_course.partner_candidate_id is distinct from new.partner_candidate_id
    or v_course.partner_authorization_id is distinct from new.partner_authorization_id
    or v_course.status not in ('ready','commercial_review') then
    raise exception 'course must be ready and bound to the same authorized partner'
      using errcode = '42501';
  end if;

  if new.status in ('ready_for_approval','approval_pending','publishing','published')
    and new.approval_request_id is null then
    raise exception 'explicit owner Whop publishing approval is required'
      using errcode = '42501';
  end if;
  if new.status = 'published' and (
    new.whop_product_id is null or new.whop_variant_id is null
    or new.checkout_url is null or new.published_at is null
  ) then
    raise exception 'published distribution must include verified Whop product, variant, checkout and timestamp'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists creator_course_distribution_guard on public.creator_course_distributions;
create trigger creator_course_distribution_guard
  before insert or update on public.creator_course_distributions
  for each row execute function public.gigo_guard_partner_course_distribution();

create or replace function public.gigo_guard_creator_course_partner_binding()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_authorization public.creator_partner_authorizations%rowtype;
begin
  if new.partner_authorization_id is null and new.partner_candidate_id is null then
    return new;
  end if;
  if new.partner_authorization_id is null or new.partner_candidate_id is null then
    raise exception 'partner and authorization must be linked together'
      using errcode = '22023';
  end if;
  select * into v_authorization from public.creator_partner_authorizations
  where id = new.partner_authorization_id and user_id = new.user_id
    and partner_candidate_id = new.partner_candidate_id;
  if not found then
    raise exception 'partner authorization does not belong to the selected partner'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists creator_course_partner_binding_guard on public.creator_courses;
create trigger creator_course_partner_binding_guard
  before insert or update of partner_candidate_id,partner_authorization_id
  on public.creator_courses for each row
  execute function public.gigo_guard_creator_course_partner_binding();

drop trigger if exists creator_video_partner_binding_guard on public.creator_library_videos;
create trigger creator_video_partner_binding_guard
  before insert or update of partner_candidate_id,partner_authorization_id
  on public.creator_library_videos for each row
  execute function public.gigo_guard_creator_course_partner_binding();

drop trigger if exists creator_partner_authorizations_set_updated_at on public.creator_partner_authorizations;
create trigger creator_partner_authorizations_set_updated_at before update on public.creator_partner_authorizations
  for each row execute function public.set_updated_at();

drop trigger if exists creator_course_distributions_set_updated_at on public.creator_course_distributions;
create trigger creator_course_distributions_set_updated_at before update on public.creator_course_distributions
  for each row execute function public.set_updated_at();

revoke all on function public.gigo_guard_partner_course_distribution() from public,anon,authenticated;
revoke all on function public.gigo_guard_creator_course_partner_binding() from public,anon,authenticated;
