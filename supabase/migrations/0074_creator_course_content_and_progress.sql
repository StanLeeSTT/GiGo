-- Extend the private creator course factory with structured content and learner progress.
alter table public.creator_courses
  add column if not exists course_content jsonb not null default '{}'::jsonb check (jsonb_typeof(course_content) = 'object');

create table if not exists public.creator_course_enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null,
  learner_name text not null check (char_length(learner_name) between 1 and 200),
  learner_email text,
  learner_user_id uuid references auth.users(id) on delete set null,
  status text not null default 'active' check (status in ('active','paused','completed','withdrawn')),
  enrolled_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (course_id,user_id) references public.creator_courses(id,user_id) on delete cascade,
  unique (id,user_id),
  unique (id,course_id,user_id)
);

create table if not exists public.creator_course_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null,
  enrollment_id uuid not null,
  lesson_key text not null check (char_length(lesson_key) between 1 and 120),
  status text not null default 'not_started' check (status in ('not_started','in_progress','completed','blocked')),
  percent_complete integer not null default 0 check (percent_complete between 0 and 100),
  checkpoint_response text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (course_id,user_id) references public.creator_courses(id,user_id) on delete cascade,
  foreign key (enrollment_id,course_id,user_id) references public.creator_course_enrollments(id,course_id,user_id) on delete cascade,
  unique (enrollment_id,lesson_key)
);

create index if not exists creator_course_enrollments_course_idx
  on public.creator_course_enrollments(user_id,course_id,status,created_at desc);
create index if not exists creator_course_progress_enrollment_idx
  on public.creator_course_progress(user_id,enrollment_id,updated_at desc);

alter table public.creator_course_enrollments enable row level security;
alter table public.creator_course_progress enable row level security;

create policy "creator_course_enrollments_owner_all" on public.creator_course_enrollments
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "creator_course_enrollments_learner_read" on public.creator_course_enrollments
  for select to authenticated using (auth.uid() = learner_user_id);

create policy "creator_course_progress_owner_all" on public.creator_course_progress
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "creator_course_progress_learner_read" on public.creator_course_progress
  for select to authenticated using (
    exists (
      select 1 from public.creator_course_enrollments e
      where e.id = creator_course_progress.enrollment_id
        and e.user_id = creator_course_progress.user_id
        and e.learner_user_id = auth.uid()
    )
  );
create policy "creator_course_progress_learner_insert" on public.creator_course_progress
  for insert to authenticated with check (
    exists (
      select 1 from public.creator_course_enrollments e
      where e.id = creator_course_progress.enrollment_id
        and e.user_id = creator_course_progress.user_id
        and e.course_id = creator_course_progress.course_id
        and e.learner_user_id = auth.uid()
    )
  );
create policy "creator_course_progress_learner_update" on public.creator_course_progress
  for update to authenticated using (
    exists (
      select 1 from public.creator_course_enrollments e
      where e.id = creator_course_progress.enrollment_id
        and e.user_id = creator_course_progress.user_id
        and e.course_id = creator_course_progress.course_id
        and e.learner_user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.creator_course_enrollments e
      where e.id = creator_course_progress.enrollment_id
        and e.user_id = creator_course_progress.user_id
        and e.course_id = creator_course_progress.course_id
        and e.learner_user_id = auth.uid()
    )
  );

create or replace function public.gigo_replace_creator_caption_cues(
  p_video_id uuid,
  p_cues jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  video_duration integer;
  cue_value jsonb;
  cue_start numeric(12,3);
  cue_end numeric(12,3);
  cue_text text;
  cue_count integer := 0;
begin
  if owner_id is null then
    raise exception 'authenticated owner session required' using errcode = '28000';
  end if;
  if p_video_id is null or jsonb_typeof(p_cues) is distinct from 'array' then
    raise exception 'caption cues must be an array containing 1 to 2000 cues' using errcode = '22023';
  end if;
  if jsonb_array_length(p_cues) < 1 or jsonb_array_length(p_cues) > 2000 then
    raise exception 'caption cues must be an array containing 1 to 2000 cues' using errcode = '22023';
  end if;
  select duration_seconds into video_duration
  from public.creator_library_videos
  where id = p_video_id and user_id = owner_id
  for update;
  if not found then
    raise exception 'creator video not found in owner workspace' using errcode = 'P0002';
  end if;

  for cue_value in select value from jsonb_array_elements(p_cues) as item(value)
  loop
    if jsonb_typeof(cue_value) is distinct from 'object' then
      raise exception 'caption cue has an invalid shape' using errcode = '22023';
    end if;
    if (select count(*) from jsonb_object_keys(cue_value)) <> 3
      or not (cue_value ? 'start_seconds')
      or not (cue_value ? 'end_seconds')
      or not (cue_value ? 'text')
      or jsonb_typeof(cue_value->'start_seconds') is distinct from 'number'
      or jsonb_typeof(cue_value->'end_seconds') is distinct from 'number'
      or jsonb_typeof(cue_value->'text') is distinct from 'string' then
      raise exception 'caption cue has an invalid shape' using errcode = '22023';
    end if;
    cue_start := (cue_value->>'start_seconds')::numeric;
    cue_end := (cue_value->>'end_seconds')::numeric;
    cue_text := btrim(cue_value->>'text');
    if cue_start < 0 or cue_end <= cue_start
      or (video_duration is not null and cue_end > video_duration)
      or char_length(cue_text) not between 1 and 12000 then
      raise exception 'caption cue timestamps or text are invalid' using errcode = '22023';
    end if;
  end loop;

  delete from public.creator_video_caption_cues
  where video_id = p_video_id and user_id = owner_id;

  for cue_value in select value from jsonb_array_elements(p_cues) as item(value)
  loop
    insert into public.creator_video_caption_cues(user_id,video_id,start_seconds,end_seconds,cue_text)
    values (
      owner_id,
      p_video_id,
      (cue_value->>'start_seconds')::numeric,
      (cue_value->>'end_seconds')::numeric,
      btrim(cue_value->>'text')
    );
    cue_count := cue_count + 1;
  end loop;

  update public.creator_library_videos
    set transcript_status = 'parsed', updated_at = now()
    where id = p_video_id and user_id = owner_id;

  return jsonb_build_object('video_id',p_video_id,'cue_count',cue_count,'transcript_status','parsed');
end;
$$;

revoke all on function public.gigo_replace_creator_caption_cues(uuid,jsonb) from public, anon, service_role;
grant execute on function public.gigo_replace_creator_caption_cues(uuid,jsonb) to authenticated;

comment on column public.creator_courses.course_content is 'Structured, owner-editable guided course JSON used by the editor and export renderer.';
comment on table public.creator_course_enrollments is 'Private owner-managed learner enrollment records for creator courses.';
comment on table public.creator_course_progress is 'Private learner lesson progress and checkpoint responses; visible to the owner and the enrolled learner.';
