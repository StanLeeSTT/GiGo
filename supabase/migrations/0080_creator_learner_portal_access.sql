-- Learner course portal access follows active, claimed purchase entitlements.
create unique index if not exists creator_course_enrollments_learner_course_uidx
  on public.creator_course_enrollments(user_id,course_id,learner_user_id)
  where learner_user_id is not null;

create policy creator_courses_entitled_learner_read on public.creator_courses
  for select to authenticated using (
    exists(select 1 from public.creator_course_entitlements e
      where e.user_id=creator_courses.user_id and e.course_id=creator_courses.id
        and e.learner_user_id=auth.uid() and e.status='active')
  );
create policy creator_course_modules_entitled_learner_read on public.creator_course_modules
  for select to authenticated using (
    exists(select 1 from public.creator_course_entitlements e
      where e.user_id=creator_course_modules.user_id and e.course_id=creator_course_modules.course_id
        and e.learner_user_id=auth.uid() and e.status='active')
  );
create policy creator_course_lessons_entitled_learner_read on public.creator_course_lessons
  for select to authenticated using (
    exists(select 1 from public.creator_course_entitlements e
      where e.user_id=creator_course_lessons.user_id and e.course_id=creator_course_lessons.course_id
        and e.learner_user_id=auth.uid() and e.status='active')
  );
create policy creator_course_video_refs_entitled_learner_read on public.creator_course_video_refs
  for select to authenticated using (
    exists(select 1 from public.creator_course_entitlements e
      join public.creator_course_lessons l on l.id=creator_course_video_refs.lesson_id and l.user_id=creator_course_video_refs.user_id
      where e.user_id=creator_course_video_refs.user_id and e.course_id=l.course_id
        and e.learner_user_id=auth.uid() and e.status='active')
  );
create policy creator_course_steps_entitled_learner_read on public.creator_course_steps
  for select to authenticated using (
    exists(select 1 from public.creator_course_entitlements e
      join public.creator_course_lessons l on l.id=creator_course_steps.lesson_id and l.user_id=creator_course_steps.user_id
      where e.user_id=creator_course_steps.user_id and e.course_id=l.course_id
        and e.learner_user_id=auth.uid() and e.status='active')
  );
create policy creator_course_assets_entitled_learner_read on public.creator_course_assets
  for select to authenticated using (
    exists(select 1 from public.creator_course_entitlements e
      where e.user_id=creator_course_assets.user_id and e.course_id=creator_course_assets.course_id
        and e.learner_user_id=auth.uid() and e.status='active')
  );
grant select on public.creator_courses,public.creator_course_modules,public.creator_course_lessons,
  public.creator_course_video_refs,public.creator_course_steps,public.creator_course_assets to authenticated;

create or replace function public.gigo_claim_creator_course_entitlements(p_email_sha256 text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_entitlement record;
  v_user_name text;
begin
  if auth.uid() is null then raise exception 'authenticated learner required' using errcode='28000'; end if;
  if p_email_sha256 !~ '^[0-9a-f]{64}$' then raise exception 'valid verified email hash required' using errcode='22023'; end if;
  select coalesce(nullif(raw_user_meta_data->>'full_name',''),nullif(raw_user_meta_data->>'name',''),split_part(email,'@',1),'Learner')
    into v_user_name from auth.users where id=auth.uid();
  update public.creator_course_entitlements
    set learner_user_id=auth.uid(),updated_at=now()
    where learner_email_sha256=p_email_sha256 and status='active'
      and (learner_user_id is null or learner_user_id=auth.uid());
  get diagnostics v_count=row_count;
  for v_entitlement in
    select user_id,course_id from public.creator_course_entitlements
    where learner_user_id=auth.uid() and status='active'
  loop
    insert into public.creator_course_enrollments(user_id,course_id,learner_name,learner_user_id,status)
    values(v_entitlement.user_id,v_entitlement.course_id,left(v_user_name,200),auth.uid(),'active')
    on conflict(user_id,course_id,learner_user_id) where learner_user_id is not null
    do update set status='active',updated_at=now();
  end loop;
  return v_count;
end;
$$;
revoke all on function public.gigo_claim_creator_course_entitlements(text) from public,anon,service_role;
grant execute on function public.gigo_claim_creator_course_entitlements(text) to authenticated;

grant select on public.creator_course_enrollments to authenticated;
