import { formatVideoTimestamp, type CreatorLibraryVideo, type GuidedCourse } from "./video-course.ts";

export const WHOP_NATIVE_COURSES_APP_ID = "app_0vPZThfBpAwLo";

export type WhopCourseLessonPayload = {
  title: string;
  lesson_type: "text";
  content: string;
};

export type WhopCourseModulePayload = {
  title: string;
  lessons: WhopCourseLessonPayload[];
};

export type WhopCourseContentManifest = {
  experience: {
    resource: "experiences";
    action: "create";
    resource_id: null;
    parameters: {
      app_id: string;
      name: string;
      is_public: false;
      notifications_enabled: false;
    };
  };
  course: {
    resource: "courses";
    action: "create";
    resource_id: null;
    parameters: {
      title: string;
      tagline: string;
      visibility: "hidden";
      require_completing_lessons_in_order: true;
      certificate_after_completion_enabled: false;
    };
  };
  modules: WhopCourseModulePayload[];
};

/**
 * Convert GiGo's reviewed, timestamped course into Whop's native Courses app
 * content payloads. The manifest contains no provider calls or side effects.
 * Original video files are never copied: lessons contain original teaching
 * text plus links/timecodes to the partner-authorized source videos.
 */
export function buildWhopCourseContentManifest(
  course: GuidedCourse,
  videos: CreatorLibraryVideo[]
): WhopCourseContentManifest {
  const byId = new Map(videos.map((video) => [video.id, video]));
  if (!course.title?.trim() || course.title.length > 200) throw new Error("WHOP_COURSE_TITLE_INVALID");
  if (!course.promisedOutcome?.trim() || course.promisedOutcome.length > 1500) throw new Error("WHOP_COURSE_OUTCOME_INVALID");
  if (!course.modules.length || course.modules.length > 100) throw new Error("WHOP_COURSE_MODULES_INVALID");

  const modules = course.modules.map((module, moduleIndex) => {
    const moduleTitle = module.title.trim();
    if (!moduleTitle || moduleTitle.length > 150 || !module.lessons.length || module.lessons.length > 100) {
      throw new Error("WHOP_COURSE_MODULE_INVALID:" + moduleIndex);
    }
    const lessons = module.lessons.map((lesson, lessonIndex) => {
      if (!lesson.title.trim() || lesson.title.length > 120 || !lesson.objective.trim()
        || !lesson.checkpoint.trim() || !lesson.steps.length) {
        throw new Error("WHOP_COURSE_LESSON_INVALID:" + moduleIndex + ":" + lessonIndex);
      }
      const lines = [
        "## Lesson outcome",
        lesson.objective.trim(),
        "",
        "## Source video references"
      ];
      for (const cue of lesson.videoCues) {
        const video = byId.get(cue.videoId);
        if (!video || !/^https:\/\//i.test(video.url)
          || !Number.isFinite(cue.startSeconds) || !Number.isFinite(cue.endSeconds)
          || cue.startSeconds < 0 || cue.endSeconds <= cue.startSeconds
          || (video.durationSeconds !== null && cue.endSeconds > video.durationSeconds)) {
          throw new Error("WHOP_COURSE_SOURCE_REFERENCE_INVALID:" + lesson.id);
        }
        lines.push("- [" + video.title.replace(/[\[\]]/g, "") + "](" + video.url + ") — "
          + formatVideoTimestamp(cue.startSeconds) + "–" + formatVideoTimestamp(cue.endSeconds)
          + (cue.teachingPurpose.trim() ? ": " + cue.teachingPurpose.trim() : ""));
      }
      lines.push("", "## Practical steps");
      for (const [stepIndex, step] of lesson.steps.entries()) {
        if (!step.title.trim() || !step.instruction.trim() || !step.expectedOutput.trim()
          || !Number.isFinite(step.timeMinutes) || step.timeMinutes <= 0) {
          throw new Error("WHOP_COURSE_STEP_INVALID:" + lesson.id + ":" + stepIndex);
        }
        lines.push((stepIndex + 1) + ". **" + step.title.trim() + "** (" + step.timeMinutes
          + " min): " + step.instruction.trim(), "   - **Expected output:** " + step.expectedOutput.trim());
      }
      lines.push("", "## Checkpoint", lesson.checkpoint.trim());
      if (lesson.commonMistakes.length) lines.push("", "## Common mistakes", ...lesson.commonMistakes.map((item) => "- " + item.trim()));
      const content = lines.join("\n");
      if (content.length > 30000) throw new Error("WHOP_COURSE_LESSON_CONTENT_TOO_LONG:" + lesson.id);
      return { title: lesson.title.trim(), lesson_type: "text" as const, content };
    });
    return { title: moduleTitle, lessons };
  });

  return {
    experience: {
      resource: "experiences",
      action: "create",
      resource_id: null,
      parameters: {
        app_id: WHOP_NATIVE_COURSES_APP_ID,
        name: course.title.trim(),
        is_public: false,
        notifications_enabled: false
      }
    },
    course: {
      resource: "courses",
      action: "create",
      resource_id: null,
      parameters: {
        title: course.title.trim(),
        tagline: course.subtitle.trim().slice(0, 255),
        visibility: "hidden",
        require_completing_lessons_in_order: true,
        certificate_after_completion_enabled: false
      }
    },
    modules
  };
}
