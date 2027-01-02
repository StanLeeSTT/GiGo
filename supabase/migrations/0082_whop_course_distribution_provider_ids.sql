-- Persist native Whop Courses identifiers and its separately approved visibility transition.
alter table public.creator_course_distributions
  add column if not exists whop_experience_id text,
  add column if not exists whop_course_id text,
  add column if not exists course_published_at timestamptz;

alter table public.creator_course_distributions drop constraint if exists creator_course_distribution_experience_id_check;
alter table public.creator_course_distributions add constraint creator_course_distribution_experience_id_check
  check (whop_experience_id is null or whop_experience_id ~ '^exp_[A-Za-z0-9_-]{4,120}$');
alter table public.creator_course_distributions drop constraint if exists creator_course_distribution_course_id_check;
alter table public.creator_course_distributions add constraint creator_course_distribution_course_id_check
  check (whop_course_id is null or whop_course_id ~ '^cors_[A-Za-z0-9_-]{4,120}$');
alter table public.creator_course_distributions drop constraint if exists creator_course_distribution_course_publish_consistency;
alter table public.creator_course_distributions add constraint creator_course_distribution_course_publish_consistency
  check (course_published_at is null or (whop_experience_id is not null and whop_course_id is not null and checkout_url is not null));
alter table public.creator_course_distributions drop constraint if exists creator_course_distribution_published_course_consistency;
alter table public.creator_course_distributions add constraint creator_course_distribution_published_course_consistency
  check (status <> 'published' or (course_published_at is not null and whop_experience_id is not null and whop_course_id is not null));

create index if not exists creator_course_distributions_whop_course_idx
  on public.creator_course_distributions(whop_account_id,whop_course_id)
  where whop_course_id is not null;

comment on column public.creator_course_distributions.whop_experience_id is
  'Whop Courses experience ID that is linked to the commercial product.';
comment on column public.creator_course_distributions.whop_course_id is
  'Whop native Courses course ID, created hidden and made visible only after a separate owner approval.';
comment on column public.creator_course_distributions.course_published_at is
  'Timestamp for the separately approved Whop course visibility change; distinct from product publication.';
