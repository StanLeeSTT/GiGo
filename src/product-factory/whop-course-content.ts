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


export type WhopCourseUploadProgress = {
  experience_id?: string | null;
  course_id?: string | null;
  chapter_ids?: Record<string, string>;
  lesson_ids?: Record<string, string>;
};

export type WhopCourseUploadStage = {
  stage: "create_experience" | "create_course" | "create_chapter" | "create_lesson";
  resource: "experiences" | "courses" | "course_chapters" | "course_lessons";
  action: "create";
  resource_id: null;
  parameters: Record<string, unknown>;
  idempotency_key: string;
  module_index?: number;
  lesson_index?: number;
} | { stage: "complete" };

const validProviderId = (value: unknown, prefix: string): value is string =>
  typeof value === "string" && new RegExp("^" + prefix + "_[A-Za-z0-9_-]{4,120}$").test(value);

/**
 * Produce one resumable, idempotent Whop Courses authoring action at a time.
 * The caller must persist provider IDs in provider_result after each success,
 * and route every returned action through the owner's immutable approval flow.
 */
export function buildNextWhopCourseUploadStage(
  manifest: WhopCourseContentManifest,
  distributionId: string,
  progress: WhopCourseUploadProgress = {}
): WhopCourseUploadStage {
  if (!/^[0-9a-f-]{36}$/i.test(distributionId)) throw new Error("WHOP_DISTRIBUTION_ID_INVALID");
  const key = (part: string) => "course-upload:" + distributionId + ":" + part;
  if (!progress.experience_id) {
    return { stage: "create_experience", resource: "experiences", action: "create", resource_id: null,
      parameters: manifest.experience.parameters, idempotency_key: key("experience") };
  }
  if (!validProviderId(progress.experience_id, "exp")) throw new Error("WHOP_EXPERIENCE_ID_INVALID");
  if (!progress.course_id) {
    return { stage: "create_course", resource: "courses", action: "create", resource_id: null,
      parameters: { ...manifest.course.parameters, experience_id: progress.experience_id },
      idempotency_key: key("course") };
  }
  if (!validProviderId(progress.course_id, "cors")) throw new Error("WHOP_COURSE_ID_INVALID");
  const chapters = progress.chapter_ids ?? {};
  const lessons = progress.lesson_ids ?? {};
  for (const [moduleIndex, module] of manifest.modules.entries()) {
    const moduleKey = String(moduleIndex);
    const chapterId = chapters[moduleKey];
    if (!chapterId) {
      return { stage: "create_chapter", resource: "course_chapters", action: "create", resource_id: null,
        parameters: { course_id: progress.course_id, title: module.title },
        idempotency_key: key("chapter-" + moduleIndex), module_index: moduleIndex };
    }
    if (!validProviderId(chapterId, "chap")) throw new Error("WHOP_CHAPTER_ID_INVALID:" + moduleIndex);
    for (const [lessonIndex, lesson] of module.lessons.entries()) {
      const lessonKey = moduleIndex + ":" + lessonIndex;
      if (!lessons[lessonKey]) {
        return { stage: "create_lesson", resource: "course_lessons", action: "create", resource_id: null,
          parameters: { chapter_id: chapterId, title: lesson.title, lesson_type: lesson.lesson_type, content: lesson.content },
          idempotency_key: key("lesson-" + moduleIndex + "-" + lessonIndex),
          module_index: moduleIndex, lesson_index: lessonIndex };
      }
      if (!validProviderId(lessons[lessonKey], "less")) throw new Error("WHOP_LESSON_ID_INVALID:" + lessonKey);
    }
  }
  return { stage: "complete" };
}
