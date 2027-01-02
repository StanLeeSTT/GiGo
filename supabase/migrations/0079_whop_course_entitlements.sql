-- Verified Whop payment -> creator course entitlement ledger.
-- The webhook handler writes only hashed buyer email / provider buyer ID. Raw email is never stored.
alter table public.whop_payment_events
  add column if not exists buyer_whop_user_id text,
  add column if not exists buyer_email_sha256 text
    check (buyer_email_sha256 is null or buyer_email_sha256 ~ '^[0-9a-f]{64}$');

create table if not exists public.creator_course_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null,
  distribution_id uuid not null,
  whop_payment_id text not null check (char_length(whop_payment_id) between 1 and 200),
  learner_whop_user_id text,
  learner_email_sha256 text check (learner_email_sha256 is null or learner_email_sha256 ~ '^[0-9a-f]{64}$'),
  learner_user_id uuid references auth.users(id) on delete set null,
  status text not null default 'active' check (status in ('active','refunded','disputed','revoked')),
  purchased_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (course_id,user_id) references public.creator_courses(id,user_id) on delete cascade,
  foreign key (distribution_id,user_id) references public.creator_course_distributions(id,user_id) on delete cascade,
  unique(user_id,whop_payment_id),
  unique(id,user_id)
);
create index if not exists creator_course_entitlements_learner_idx
  on public.creator_course_entitlements(learner_user_id,status,purchased_at desc);
create index if not exists creator_course_entitlements_email_hash_idx
  on public.creator_course_entitlements(learner_email_sha256,status)
  where learner_email_sha256 is not null;
alter table public.creator_course_entitlements enable row level security;
create policy creator_course_entitlements_owner_read on public.creator_course_entitlements
  for select to authenticated using (user_id = auth.uid());
create policy creator_course_entitlements_learner_read on public.creator_course_entitlements
  for select to authenticated using (learner_user_id = auth.uid());
revoke all on public.creator_course_entitlements from public,anon,authenticated;
grant select on public.creator_course_entitlements to authenticated;
grant select,insert,update,delete on public.creator_course_entitlements to service_role;
revoke all on public.whop_payment_events from public,anon,authenticated;
grant select,insert,update on public.whop_payment_events to service_role;

create or replace function public.gigo_apply_whop_course_entitlement(p_user_id uuid,p_whop_event_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.whop_payment_events%rowtype;
  v_distribution public.creator_course_distributions%rowtype;
  v_count integer := 0;
begin
  if p_user_id is null or p_whop_event_id is null then
    raise exception 'owner and Whop event IDs are required' using errcode='22023';
  end if;
  select * into v_event from public.whop_payment_events
    where user_id=p_user_id and whop_event_id=p_whop_event_id for update;
  if not found then return jsonb_build_object('processed',false,'reason','event_not_found'); end if;

  if v_event.event_type='payment.succeeded' then
    if v_event.payment_id is null or (v_event.buyer_email_sha256 is null and v_event.buyer_whop_user_id is null) then
      return jsonb_build_object('processed',false,'reason','buyer_identity_missing');
    end if;
    if exists(select 1 from public.whop_payment_events e
      where e.user_id=p_user_id and e.payment_id=v_event.payment_id
        and e.event_type='refund.created') then
      return jsonb_build_object('processed',true,'reason','payment_already_refunded');
    end if;
    if exists(select 1 from public.whop_payment_events e
      where e.user_id=p_user_id and e.payment_id=v_event.payment_id
        and e.event_type='dispute.created') then
      return jsonb_build_object('processed',true,'reason','payment_already_disputed');
    end if;
    for v_distribution in
      select * from public.creator_course_distributions
      where user_id=p_user_id and status='published'
        and whop_product_id=v_event.product_id and whop_variant_id=v_event.plan_id
    loop
      insert into public.creator_course_entitlements(
        user_id,course_id,distribution_id,whop_payment_id,learner_whop_user_id,learner_email_sha256,status
      ) values (
        p_user_id,v_distribution.course_id,v_distribution.id,v_event.payment_id,
        v_event.buyer_whop_user_id,v_event.buyer_email_sha256,'active'
      )
      on conflict(user_id,whop_payment_id) do update set
        learner_whop_user_id=coalesce(public.creator_course_entitlements.learner_whop_user_id,excluded.learner_whop_user_id),
        learner_email_sha256=coalesce(public.creator_course_entitlements.learner_email_sha256,excluded.learner_email_sha256),
        updated_at=now()
      where public.creator_course_entitlements.course_id=excluded.course_id
        and public.creator_course_entitlements.distribution_id=excluded.distribution_id;
      if found then v_count:=v_count+1; end if;
    end loop;
    return jsonb_build_object('processed',true,'entitlements_created_or_confirmed',v_count);
  elsif v_event.event_type in ('refund.created','dispute.created') and v_event.payment_id is not null then
    update public.creator_course_entitlements
      set status=case when v_event.event_type='refund.created' then 'refunded' else 'disputed' end,
          revoked_at=coalesce(revoked_at,now()),updated_at=now()
      where user_id=p_user_id and whop_payment_id=v_event.payment_id and status='active';
    get diagnostics v_count=row_count;
    return jsonb_build_object('processed',true,'entitlements_revoked',v_count);
  end if;
  return jsonb_build_object('processed',true,'entitlements_changed',0);
end;
$$;
revoke all on function public.gigo_apply_whop_course_entitlement(uuid,text) from public,anon,authenticated;
grant execute on function public.gigo_apply_whop_course_entitlement(uuid,text) to service_role;

create or replace function public.gigo_claim_creator_course_entitlements(p_email_sha256 text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_count integer;
begin
  if auth.uid() is null then raise exception 'authenticated learner required' using errcode='28000'; end if;
  if p_email_sha256 !~ '^[0-9a-f]{64}$' then raise exception 'valid verified email hash required' using errcode='22023'; end if;
  update public.creator_course_entitlements
    set learner_user_id=auth.uid(),updated_at=now()
    where learner_email_sha256=p_email_sha256 and status='active'
      and (learner_user_id is null or learner_user_id=auth.uid());
  get diagnostics v_count=row_count;
  return v_count;
end;
$$;
revoke all on function public.gigo_claim_creator_course_entitlements(text) from public,anon,service_role;
grant execute on function public.gigo_claim_creator_course_entitlements(text) to authenticated;

create or replace function public.set_creator_course_entitlement_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at=now(); return new; end;
$$;
drop trigger if exists creator_course_entitlements_set_updated_at on public.creator_course_entitlements;
create trigger creator_course_entitlements_set_updated_at before update on public.creator_course_entitlements
  for each row execute function public.set_creator_course_entitlement_updated_at();
revoke all on function public.set_creator_course_entitlement_updated_at() from public,anon,authenticated,service_role;
comment on table public.creator_course_entitlements is
  'Learner course access derived only from verified Whop payment events matched to an approved published distribution. Refunds and disputes revoke active access.';
