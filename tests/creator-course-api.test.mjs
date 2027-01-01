import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../src/index.ts", import.meta.url), "utf8");
const schema = await readFile(new URL("../supabase/migrations/0069_creator_video_course_factory.sql", import.meta.url), "utf8");
const extension = await readFile(new URL("../supabase/migrations/0074_creator_course_content_and_progress.sql", import.meta.url), "utf8");
const hardening = await readFile(new URL("../supabase/migrations/0075_harden_creator_course_permissions.sql", import.meta.url), "utf8");
const ui = await readFile(new URL("../public/products.html", import.meta.url), "utf8");
const script = await readFile(new URL("../public/products.js", import.meta.url), "utf8");

test("creator video metadata is owner-scoped and requires evidence for licensed third-party sources", () => {
  assert.match(worker, /creator_library_videos/);
  assert.match(worker, /RIGHTS_EVIDENCE_REQUIRED/);
  assert.match(worker, /INVALID_RIGHTS_EVIDENCE_URL/);
  assert.match(worker, /body\.user_id = ownerId/);
  assert.match(schema, /creator_library_videos/);
  assert.match(schema, /enable row level security/);
});

test("caption import parses and atomically replaces owner-owned timestamped cues", () => {
  assert.match(worker, /parseCaptionTrack/);
  assert.match(worker, /gigo_replace_creator_caption_cues/);
  assert.match(extension, /auth\.uid\(\)/);
  assert.match(extension, /delete from public\.creator_video_caption_cues/);
  assert.match(extension, /cue_end <= cue_start/);
  assert.match(extension, /transcript_status = 'parsed'/);
});

test("course generation uses supplied captions and enforces the rights and lesson quality gate", () => {
  assert.match(worker, /buildCourseDraftingPrompt/);
  assert.match(worker, /evaluateGuidedCourse\(course,videos,captionMap\)/);
  assert.match(worker, /AUTHORIZED_CAPTIONS_REQUIRED/);
  assert.match(worker, /course_content: course/);
  assert.match(worker, /status = quality\.readyForEditorialReview \? "editorial_review" : "draft"/);
});

test("course editor, Markdown export and learner progress endpoints are present", () => {
  assert.match(worker, /courseMatch = path\.match/);
  assert.match(worker, /buildGuidedCourseMarkdown/);
  assert.match(worker, /buildGuidedCourseDocx/);
  assert.ok(worker.includes("export/docx"));
  assert.match(worker, /creator_course_enrollments/);
  assert.match(worker, /creator_course_progress/);
  assert.match(extension, /creator_course_progress_owner_all/);
  assert.match(extension, /creator_course_progress_learner_update/);
  assert.match(hardening, /security invoker/);
  assert.match(hardening, /from anon/);
  assert.match(hardening, /to authenticated/);
  assert.match(ui, /creator-course-factory/);
  assert.match(ui, /creator-learner-progress/);
  assert.match(script, /save-creator-course/);
  assert.match(script, /downloadCourseMarkdown/);
  assert.match(script, /downloadCourseDocx/);
  assert.match(ui, /export-creator-course-docx/);
});
