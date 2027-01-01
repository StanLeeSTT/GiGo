import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCourseDraftingPrompt,
  buildGuidedCourseMarkdown,
  evaluateGuidedCourse,
  formatVideoTimestamp,
  parseCaptionTrack
} from "../src/product-factory/video-course.ts";

const videos = [{
  id: "video-1",
  title: "Creator's practical workshop",
  url: "https://video.example/watch/1",
  platform: "YouTube",
  durationSeconds: 600,
  rightsStatus: "owner_created"
}];

const course = {
  title: "Build your first client workflow",
  subtitle: "A practical implementation course",
  targetAudience: "New freelance video editors",
  promisedOutcome: "Create and test a repeatable client delivery workflow.",
  prerequisites: ["A computer and a sample project"],
  modules: [{
    title: "Set up the workflow",
    lessons: [{
      id: "lesson-1",
      title: "Map the delivery process",
      objective: "Create a repeatable sequence from brief to final handoff.",
      estimatedMinutes: 25,
      videoCues: [{ videoId: "video-1", startSeconds: 62, endSeconds: 145, teachingPurpose: "Watch how the creator maps the handoff." }],
      steps: [{ title: "Draft your stages", instruction: "Write each stage from receiving the brief to delivery.", expectedOutput: "A six-stage workflow map.", timeMinutes: 10 }],
      checkpoint: "A peer can follow your workflow map without extra explanation.",
      commonMistakes: ["Skipping client approval before final export."]
    }]
  }]
};

test("caption parser preserves WebVTT time ranges and cleans markup", () => {
  const cues = parseCaptionTrack("WEBVTT\n\n00:00:01.200 --> 00:00:03.500\n<v Creator>Start with the brief &amp; goals.</v>\n\n00:00:04.000 --> 00:00:06.000\nThen map the work.");
  assert.deepEqual(cues, [
    { startSeconds: 1.2, endSeconds: 3.5, text: "Start with the brief & goals." },
    { startSeconds: 4, endSeconds: 6, text: "Then map the work." }
  ]);
});

test("caption parser supports SRT comma timestamps and ignores malformed cues", () => {
  const cues = parseCaptionTrack("1\n00:00:02,000 --> 00:00:04,250\nDo the first action.\n\n2\n00:00:05,000 --> 00:00:04,000\nInvalid range.");
  assert.deepEqual(cues, [{ startSeconds: 2, endSeconds: 4.25, text: "Do the first action." }]);
});

test("video timestamps render as readable timecodes", () => {
  assert.equal(formatVideoTimestamp(62.8), "01:02");
  assert.equal(formatVideoTimestamp(3661), "01:01:01");
});

test("guided course quality gate requires outcomes, actionable steps, checkpoints and cleared video rights", () => {
  const report = evaluateGuidedCourse(course, videos);
  assert.equal(report.readyForEditorialReview, true);
  assert.equal(report.eligibleForCommercialRelease, true);
  assert.equal(report.lessonCount, 1);
  assert.equal(report.referencedVideoCount, 1);
  const blocked = evaluateGuidedCourse({
    ...course,
    modules: [{ ...course.modules[0], lessons: [{ ...course.modules[0].lessons[0], videoCues: [{ ...course.modules[0].lessons[0].videoCues[0], videoId: "unknown" }] }] }]
  }, [{ ...videos[0], rightsStatus: "unknown" }]);
  assert.equal(blocked.eligibleForCommercialRelease, false);
  assert.ok(blocked.errors.some((error) => error.includes("does not exist")));
});

test("guided course export includes exact creator video timecodes and practical learner outputs", () => {
  const markdown = buildGuidedCourseMarkdown(course, videos);
  assert.match(markdown, /Creator's practical workshop/);
  assert.match(markdown, /01:02–02:25/);
  assert.match(markdown, /A six-stage workflow map/);
  assert.match(markdown, /Checkpoint:/);
  assert.match(markdown, /Completion review/);
});


test("unreferenced library videos with unknown rights do not block a course", () => {
  const report = evaluateGuidedCourse(course, [...videos, { id: "unused", title: "Unrelated video", url: "https://video.example/watch/unused", platform: "YouTube", durationSeconds: 90, rightsStatus: "unknown" }]);
  assert.equal(report.eligibleForCommercialRelease, true);
});


test("AI drafting context is bounded, rights-aware and preserves supplied timestamps", () => {
  const prompt = buildCourseDraftingPrompt("Teach the workflow", "New freelancers", [
    { video: videos[0], captions: [{ startSeconds: 15, endSeconds: 24, text: "Create the client brief." }] },
    { video: { ...videos[0], id: "external", title: "Reference only", rightsStatus: "reference_only" }, captions: [{ startSeconds: 30, endSeconds: 40, text: "Do not derive from this." }] }
  ]);
  assert.match(prompt, /Never change or guess startSeconds\/endSeconds/);
  assert.match(prompt, /15/);
  assert.match(prompt, /permittedForDerivativeTeaching/);
  assert.match(prompt, /Reference only/);
  assert.doesNotMatch(prompt, /Do not derive from this/);
});


test("licensed or permission-granted video references require documentary evidence", () => {
  const licensed = { ...videos[0], rightsStatus: "licensed", rightsEvidenceUrl: null };
  const blocked = evaluateGuidedCourse(course, [licensed]);
  assert.equal(blocked.eligibleForCommercialRelease, false);
  assert.ok(blocked.errors.some((error) => error.includes("licence or permission evidence")));
  const cleared = evaluateGuidedCourse(course, [{ ...licensed, rightsEvidenceUrl: "https://creator.example/licence" }]);
  assert.equal(cleared.eligibleForCommercialRelease, true);
});

test("course quality gate rejects lesson timecodes that do not overlap imported caption cues", () => {
  const aligned = new Map([["video-1",[{startSeconds:60,endSeconds:90,text:"Relevant lesson content."}]]]);
  assert.equal(evaluateGuidedCourse(course,videos,aligned).readyForEditorialReview,true);
  const missing = new Map([["video-1",[{startSeconds:300,endSeconds:330,text:"Unrelated later content."}]]]);
  const blocked = evaluateGuidedCourse(course,videos,missing);
  assert.equal(blocked.readyForEditorialReview,false);
  assert.ok(blocked.errors.some(error=>error.includes("does not overlap any imported caption cue")));
});
