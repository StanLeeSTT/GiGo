-- Creator-owned video library and guided course product factory.
-- Owner-private metadata and course content; no public learner access is enabled by this migration.

create unique index if not exists products_id_user_id_uidx on public.products(id,user_id);

create table if not exists public.creator_library_videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 240),
  platform text not null check (char_length(platform) between 1 and 80),
  source_url text not null check (char_length(source_url) between 1 and 2048),
  duration_seconds integer check (duration_seconds is null or duration_seconds between 1 and 864000),
  rights_status text not null default 'unknown'
    check (rights_status in ('owner_created','licensed','permission_granted','reference_only','unknown')),
  rights_notes text,
  rights_evidence_url text,
  transcript_status text not null default 'not_provided'
    check (transcript_status in ('not_provided','metadata_only','provided','parsed','reviewed','failed')),
  source_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id,user_id)
);

create table if not exists public.creator_video_caption_cues (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  video_id uuid not null,
  start_seconds numeric(12,3) not null check (start_seconds >= 0),
  end_seconds numeric(12,3) not null check (end_seconds > start_seconds),
  cue_text text not null check (char_length(cue_text) between 1 and 12000),
  created_at timestamptz not null default now(),
  foreign key (video_id,user_id) references public.creator_library_videos(id,user_id) on delete cascade,
  unique (video_id,start_seconds,end_seconds)
);

create table if not exists public.creator_courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid,
  title text not null check (char_length(title) between 1 and 240),
  subtitle text,
  target_audience text not null,
  promised_outcome text not null,
  prerequisites jsonb not null default '[]'::jsonb,
  status text not null default 'draft'
    check (status in ('draft','structuring','writing','editorial_review','commercial_review','ready','archived')),
  version integer not null default 1 check (version > 0),
  quality_report jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id,user_id),
  foreign key (product_id,user_id) references public.products(id,user_id) on delete restrict
);

create table if not exists public.creator_course_modules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null,
  position integer not null check (position > 0),
  title text not null check (char_length(title) between 1 and 240),
  learning_outcome text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (course_id,user_id) references public.creator_courses(id,user_id) on delete cascade,
  unique (course_id,position),
  unique (id,user_id),
  unique (id,course_id,user_id)
);

create table if not exists public.creator_course_lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null,
  module_id uuid not null,
  position integer not null check (position > 0),
  title text not null check (char_length(title) between 1 and 240),
  objective text not null,
  estimated_minutes integer not null default 10 check (estimated_minutes between 1 and 1440),
  teaching_content text not null default '',
  checkpoint text not null default '',
  common_mistakes jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft','review','approved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (course_id,user_id) references public.creator_courses(id,user_id) on delete cascade,
  foreign key (module_id,course_id,user_id) references public.creator_course_modules(id,course_id,user_id) on delete cascade,
  unique (module_id,position),
  unique (id,user_id)
);

create table if not exists public.creator_course_video_refs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null,
  video_id uuid not null,
  position integer not null check (position > 0),
  start_seconds numeric(12,3) not null check (start_seconds >= 0),
  end_seconds numeric(12,3) not null check (end_seconds > start_seconds),
  teaching_purpose text not null,
  created_at timestamptz not null default now(),
  foreign key (lesson_id,user_id) references public.creator_course_lessons(id,user_id) on delete cascade,
  foreign key (video_id,user_id) references public.creator_library_videos(id,user_id) on delete restrict,
  unique (lesson_id,position)
);

create table if not exists public.creator_course_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null,
  position integer not null check (position > 0),
  title text not null check (char_length(title) between 1 and 240),
  instruction text not null,
  expected_output text not null,
  time_minutes integer not null check (time_minutes between 1 and 1440),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (lesson_id,user_id) references public.creator_course_lessons(id,user_id) on delete cascade,
  unique (lesson_id,position)
);

create table if not exists public.creator_course_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null,
  asset_type text not null check (asset_type in ('guide','workbook','checklist','template','worksheet','script','quiz','rubric','glossary','other')),
  title text not null check (char_length(title) between 1 and 240),
  content_markdown text not null default '',
  storage_key text,
  status text not null default 'draft' check (status in ('draft','review','approved','exported')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (course_id,user_id) references public.creator_courses(id,user_id) on delete cascade
);

create index if not exists creator_library_videos_owner_idx on public.creator_library_videos(user_id,updated_at desc);
create index if not exists creator_video_caption_cues_video_time_idx on public.creator_video_caption_cues(user_id,video_id,start_seconds);
create index if not exists creator_courses_owner_idx on public.creator_courses(user_id,updated_at desc);
create index if not exists creator_course_modules_course_idx on public.creator_course_modules(user_id,course_id,position);
create index if not exists creator_course_lessons_course_idx on public.creator_course_lessons(user_id,course_id,module_id,position);
create index if not exists creator_course_video_refs_lesson_idx on public.creator_course_video_refs(user_id,lesson_id,position);
create index if not exists creator_course_steps_lesson_idx on public.creator_course_steps(user_id,lesson_id,position);
create index if not exists creator_course_assets_course_idx on public.creator_course_assets(user_id,course_id,asset_type);

alter table public.creator_library_videos enable row level security;
alter table public.creator_video_caption_cues enable row level security;
alter table public.creator_courses enable row level security;
alter table public.creator_course_modules enable row level security;
alter table public.creator_course_lessons enable row level security;
alter table public.creator_course_video_refs enable row level security;
alter table public.creator_course_steps enable row level security;
alter table public.creator_course_assets enable row level security;

create policy "creator_library_videos_owner_all" on public.creator_library_videos
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "creator_video_caption_cues_owner_all" on public.creator_video_caption_cues
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "creator_courses_owner_all" on public.creator_courses
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "creator_course_modules_owner_all" on public.creator_course_modules
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "creator_course_lessons_owner_all" on public.creator_course_lessons
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "creator_course_video_refs_owner_all" on public.creator_course_video_refs
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "creator_course_steps_owner_all" on public.creator_course_steps
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "creator_course_assets_owner_all" on public.creator_course_assets
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

comment on table public.creator_library_videos is 'Owner-private creator video library metadata and commercial rights state. Does not store or download video footage.';
comment on table public.creator_video_caption_cues is 'Owner-private transcript/caption cues with exact source video timestamps.';
comment on table public.creator_courses is 'Owner-private guided course product linked optionally to a Product Studio product brief.';
comment on table public.creator_course_video_refs is 'Lesson-to-video timecode references; timestamps must come from verified source metadata or supplied captions.';
comment on table public.creator_course_steps is 'Numbered learner actions with expected outputs and estimated completion time.';
