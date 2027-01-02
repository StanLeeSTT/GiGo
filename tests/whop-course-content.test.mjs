import test from "node:test";
import assert from "node:assert/strict";
import { buildWhopCourseContentManifest, WHOP_NATIVE_COURSES_APP_ID } from "../src/product-factory/whop-course-content.ts";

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
