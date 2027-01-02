import test from "node:test";
import assert from "node:assert/strict";
import { buildWhopCourseContentManifest, buildNextWhopCourseUploadStage, WHOP_NATIVE_COURSES_APP_ID } from "../src/product-factory/whop-course-content.ts";

const videos = [{
  id: "video-1", title: "Partner lesson", url: "https://youtube.com/watch?v=abc123",
  platform: "youtube", durationSeconds: 300, rightsStatus: "permission_granted",
  rightsEvidenceUrl: "https://example.com/permission"
}];
const course = {
  title: "A practical creator course",
  subtitle: "Build the workflow",
  targetAudience: "New creators",
  promisedOutcome: "Publish a working content workflow.",
  prerequisites: [],
  modules: [{
    title: "Foundation",
    lessons: [{
      id: "lesson-1", title: "Plan the workflow", objective: "Create a simple repeatable plan.",
      estimatedMinutes: 15,
      videoCues: [{ videoId: "video-1", startSeconds: 12, endSeconds: 42, teachingPurpose: "See the planning example." }],
      steps: [{ title: "Write the plan", instruction: "List the three core stages.", expectedOutput: "A one-page plan.", timeMinutes: 10 }],
      checkpoint: "Can you explain each stage?", commonMistakes: ["Skipping the audience."]
    }]
  }]
};

test("manifest targets Whop native Courses app and creates private experience/course drafts", () => {
  const manifest = buildWhopCourseContentManifest(course, videos);
  assert.equal(WHOP_NATIVE_COURSES_APP_ID, "app_0vPZThfBpAwLo");
  assert.equal(manifest.experience.resource, "experiences");
  assert.equal(manifest.experience.parameters.app_id, WHOP_NATIVE_COURSES_APP_ID);
  assert.equal(manifest.experience.parameters.is_public, false);
  assert.equal(manifest.course.parameters.visibility, "hidden");
  assert.equal(manifest.modules.length, 1);
});

test("lessons become original text content with exact source links and timestamps", () => {
  const manifest = buildWhopCourseContentManifest(course, videos);
  const lesson = manifest.modules[0].lessons[0];
  assert.equal(lesson.lesson_type, "text");
  assert.match(lesson.content, /https:\/\/youtube\.com\/watch\?v=abc123/);
  assert.match(lesson.content, /00:12–00:42/);
  assert.match(lesson.content, /Expected output/);
  assert.match(lesson.content, /Checkpoint/);
  assert.equal("video" in lesson, false);
});

test("manifest rejects unknown source IDs, invalid URLs and time ranges", () => {
  const unknown = structuredClone(course);
  unknown.modules[0].lessons[0].videoCues[0].videoId = "missing";
  assert.throws(() => buildWhopCourseContentManifest(unknown, videos), /WHOP_COURSE_SOURCE_REFERENCE_INVALID/);
  const unsafe = structuredClone(videos);
  unsafe[0].url = "http://example.com/video";
  assert.throws(() => buildWhopCourseContentManifest(course, unsafe), /WHOP_COURSE_SOURCE_REFERENCE_INVALID/);
  const outOfRange = structuredClone(course);
  outOfRange.modules[0].lessons[0].videoCues[0].endSeconds = 301;
  assert.throws(() => buildWhopCourseContentManifest(outOfRange, videos), /WHOP_COURSE_SOURCE_REFERENCE_INVALID/);
});

test("manifest rejects malformed lesson content and overlong lesson text", () => {
  const invalid = structuredClone(course);
  invalid.modules[0].lessons[0].steps = [];
  assert.throws(() => buildWhopCourseContentManifest(invalid, videos), /WHOP_COURSE_LESSON_INVALID/);
  const tooLong = structuredClone(course);
  tooLong.modules[0].lessons[0].steps[0].instruction = "x".repeat(31000);
  assert.throws(() => buildWhopCourseContentManifest(tooLong, videos), /WHOP_COURSE_LESSON_CONTENT_TOO_LONG/);
});

test("course upload planner emits one ordered resumable action at a time", () => {
  const manifest = buildWhopCourseContentManifest(course, videos);
  const distributionId = "12345678-1234-4234-8234-123456789abc";
  let progress = {};
  let stage = buildNextWhopCourseUploadStage(manifest, distributionId, progress);
  assert.equal(stage.stage, "create_experience");
  assert.equal(stage.parameters.app_id, WHOP_NATIVE_COURSES_APP_ID);
  assert.equal(stage.idempotency_key, "course-upload:" + distributionId + ":experience");

  progress = { experience_id: "exp_12345678" };
  stage = buildNextWhopCourseUploadStage(manifest, distributionId, progress);
  assert.equal(stage.stage, "create_course");
  assert.equal(stage.parameters.experience_id, "exp_12345678");

  progress = { experience_id: "exp_12345678", course_id: "cors_12345678" };
  stage = buildNextWhopCourseUploadStage(manifest, distributionId, progress);
  assert.equal(stage.stage, "create_chapter");
  assert.equal(stage.parameters.course_id, "cors_12345678");

  progress.chapter_ids = { "0": "chap_12345678" };
  stage = buildNextWhopCourseUploadStage(manifest, distributionId, progress);
  assert.equal(stage.stage, "create_lesson");
  assert.equal(stage.parameters.chapter_id, "chap_12345678");
  assert.equal(stage.parameters.lesson_type, "text");

  progress.lesson_ids = { "0:0": "less_12345678" };
  assert.equal(buildNextWhopCourseUploadStage(manifest, distributionId, progress).stage, "complete");
});

test("course upload planner rejects invalid provider IDs and distribution identity", () => {
  const manifest = buildWhopCourseContentManifest(course, videos);
  assert.throws(() => buildNextWhopCourseUploadStage(manifest, "not-a-uuid", {}), /WHOP_DISTRIBUTION_ID_INVALID/);
  assert.throws(() => buildNextWhopCourseUploadStage(manifest, "12345678-1234-4234-8234-123456789abc", { experience_id: "bad" }), /WHOP_EXPERIENCE_ID_INVALID/);
});
