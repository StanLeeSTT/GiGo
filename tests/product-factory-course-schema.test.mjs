import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/0069_creator_video_course_factory.sql", import.meta.url), "utf8");

test("creator video and course schema is owner-scoped with row-level security", () => {
  for (const table of ["creator_library_videos","creator_video_caption_cues","creator_courses","creator_course_modules","creator_course_lessons","creator_course_video_refs","creator_course_steps","creator_course_assets"]) {
    assert.match(migration, new RegExp("alter table public\\."+table+" enable row level security"));
    assert.match(migration, new RegExp('create policy "'+table+'_owner_all"'));
  }
});

test("course child records use composite owner-scoped foreign keys", () => {
  assert.match(migration, /foreign key \(video_id,user_id\) references public\.creator_library_videos\(id,user_id\)/);
  assert.match(migration, /foreign key \(course_id,user_id\) references public\.creator_courses\(id,user_id\)/);
  assert.match(migration, /foreign key \(module_id,course_id,user_id\) references public\.creator_course_modules\(id,course_id,user_id\)/);
  assert.match(migration, /foreign key \(lesson_id,user_id\) references public\.creator_course_lessons\(id,user_id\)/);
  assert.match(migration, /products_id_user_id_uidx/);
});

test("commercial rights and exact time ranges are represented explicitly", () => {
  for (const status of ["owner_created","licensed","permission_granted","reference_only","unknown"]) assert.ok(migration.includes("'"+status+"'"));
  assert.match(migration, /start_seconds numeric\(12,3\) not null check \(start_seconds >= 0\)/);
  assert.match(migration, /end_seconds numeric\(12,3\) not null check \(end_seconds > start_seconds\)/);
  assert.match(migration, /expected_output text not null/);
  assert.match(migration, /checkpoint text not null/);
});
