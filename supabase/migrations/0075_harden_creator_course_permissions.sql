-- Restrict creator-course tables to authenticated owners/learners and keep the
-- caption replacement RPC inside the caller's RLS context.
alter function public.gigo_replace_creator_caption_cues(uuid,jsonb) security invoker;

revoke all on table
  public.creator_library_videos,
  public.creator_video_caption_cues,
  public.creator_courses,
  public.creator_course_modules,
  public.creator_course_lessons,
  public.creator_course_video_refs,
  public.creator_course_steps,
  public.creator_course_assets,
  public.creator_course_enrollments,
  public.creator_course_progress
from anon;

grant select,insert,update,delete on table
  public.creator_library_videos,
  public.creator_video_caption_cues,
  public.creator_courses,
  public.creator_course_modules,
  public.creator_course_lessons,
  public.creator_course_video_refs,
  public.creator_course_steps,
  public.creator_course_assets,
  public.creator_course_enrollments,
  public.creator_course_progress
to authenticated;

grant all on table
  public.creator_library_videos,
  public.creator_video_caption_cues,
  public.creator_courses,
  public.creator_course_modules,
  public.creator_course_lessons,
  public.creator_course_video_refs,
  public.creator_course_steps,
  public.creator_course_assets,
  public.creator_course_enrollments,
  public.creator_course_progress
to service_role;

revoke all on function public.gigo_replace_creator_caption_cues(uuid,jsonb) from public, anon, service_role;
grant execute on function public.gigo_replace_creator_caption_cues(uuid,jsonb) to authenticated;
