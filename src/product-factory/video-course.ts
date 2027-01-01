export type CreatorVideoRightsStatus = "owner_created" | "licensed" | "permission_granted" | "reference_only" | "unknown";

export interface CreatorLibraryVideo {
  id: string;
  title: string;
  url: string;
  platform: string;
  durationSeconds: number | null;
  rightsStatus: CreatorVideoRightsStatus;
  rightsNotes?: string | null;
  rightsEvidenceUrl?: string | null;
}

export interface TimedCaptionCue {
  startSeconds: number;
  endSeconds: number;
  text: string;
}

export interface CourseVideoCue {
  videoId: string;
  startSeconds: number;
  endSeconds: number;
  teachingPurpose: string;
}

export interface GuidedCourseStep {
  title: string;
  instruction: string;
  expectedOutput: string;
  timeMinutes: number;
}

export interface GuidedCourseLesson {
  id: string;
  title: string;
  objective: string;
  estimatedMinutes: number;
  videoCues: CourseVideoCue[];
  steps: GuidedCourseStep[];
  checkpoint: string;
  commonMistakes: string[];
}

export interface GuidedCourseModule {
  title: string;
  lessons: GuidedCourseLesson[];
}

export interface GuidedCourse {
  title: string;
  subtitle: string;
  targetAudience: string;
  promisedOutcome: string;
  prerequisites: string[];
  modules: GuidedCourseModule[];
}

export interface CourseQualityReport {
  readyForEditorialReview: boolean;
  eligibleForCommercialRelease: boolean;
  errors: string[];
  warnings: string[];
  lessonCount: number;
  referencedVideoCount: number;
}

/** Parse WebVTT or SRT captions while retaining the original cue timecodes. */
export function parseCaptionTrack(input: string): TimedCaptionCue[] {
  const normalized = input.replace(/^\uFEFF/, "").replace(/\r/g, "").trim();
  if (!normalized) return [];
  const lines = normalized.split("\n");
  const cues: TimedCaptionCue[] = [];
  for (let i = 0; i < lines.length; i++) {
    const timing = lines[i].split(/\s+-->\s+/);
    if (timing.length !== 2) continue;
    const start = parseCaptionTimestamp(timing[0]);
    const end = parseCaptionTimestamp(timing[1].split(/\s+/)[0]);
    if (start === null || end === null || end <= start) continue;
    const textLines: string[] = [];
    i++;
    while (i < lines.length && lines[i].trim()) {
      const line = lines[i].trim();
      if (!/^\d+$/.test(line)) textLines.push(line);
      i++;
    }
    const text = decodeCaptionText(textLines.join(" ").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim());
    if (text) cues.push({ startSeconds: start, endSeconds: end, text });
  }
  return cues;
}

function parseCaptionTimestamp(value: string): number | null {
  const match = value.trim().match(/^(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})$/);
  if (!match) return null;
  const hours = Number(match[1] || 0), minutes = Number(match[2]), seconds = Number(match[3]), millis = Number(match[4]);
  if (minutes > 59 || seconds > 59) return null;
  return hours * 3600 + minutes * 60 + seconds + millis / 1000;
}

function isHttpsUrl(value: string): boolean {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}

function decodeCaptionText(value: string): string {
  return value.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
}

export function formatVideoTimestamp(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const remainder = safe % 60;
  return hours > 0
    ? [hours, minutes, remainder].map((part) => String(part).padStart(2, "0")).join(":")
    : [minutes, remainder].map((part) => String(part).padStart(2, "0")).join(":");
}


export interface CourseDraftingSource {
  video: CreatorLibraryVideo;
  captions: TimedCaptionCue[];
}

/** Build a bounded, rights-aware context for the central AI router to draft a course. */
export function buildCourseDraftingPrompt(
  courseGoal: string,
  targetAudience: string,
  sources: CourseDraftingSource[]
): string {
  const sourceContext = sources.slice(0, 25).map(({ video, captions }) => ({
    video: {
      id: video.id,
      title: video.title,
      url: video.url,
      platform: video.platform,
      durationSeconds: video.durationSeconds,
      rightsStatus: video.rightsStatus,
      rightsEvidenceUrl: video.rightsEvidenceUrl || null,
      rightsNotes: video.rightsNotes || null
    },
    permittedForDerivativeTeaching: ["owner_created", "licensed", "permission_granted"].includes(video.rightsStatus),
    captionCues: ["owner_created", "licensed", "permission_granted"].includes(video.rightsStatus)
      ? captions.slice(0, 200).map((cue) => ({
          startSeconds: cue.startSeconds,
          endSeconds: cue.endSeconds,
          text: cue.text.slice(0, 2000)
        }))
      : []
  }));
  return [
    "You are drafting an original, practical digital course for a creator.",
    "Use only the supplied source material. Do not invent facts, outcomes, testimonials, video timestamps or creator credentials.",
    "Every lesson must include an objective, one or more exact videoCues, numbered practical steps with expected outputs and time estimates, a learner checkpoint and common mistakes.",
    "Use only caption time ranges supplied below. Never change or guess startSeconds/endSeconds.",
    "Only derive teaching content from videos where permittedForDerivativeTeaching is true. For reference-only or unknown-rights videos, include at most a link as optional further viewing; do not copy or derive their transcript, footage, voice or distinctive expression.",
    "Write original explanations and instructions. Do not reproduce the source transcript verbatim.",
    "Order modules from prerequisites to advanced practice. Make the promised outcome measurable and achievable.",
    "Return JSON only, matching this schema: {title,subtitle,targetAudience,promisedOutcome,prerequisites:string[],modules:[{title,lessons:[{id,title,objective,estimatedMinutes,videoCues:[{videoId,startSeconds,endSeconds,teachingPurpose}],steps:[{title,instruction,expectedOutput,timeMinutes}],checkpoint,commonMistakes:string[]}]}]}.",
    "Course goal: " + courseGoal.slice(0, 4000),
    "Target audience: " + targetAudience.slice(0, 2000),
    "Creator library and timestamped source cues:",
    JSON.stringify(sourceContext)
  ].join("\n\n");
}

/** A release gate: a course is not commercially cleared merely because a guide can be rendered. */
export function evaluateGuidedCourse(
  course: GuidedCourse,
  videos: CreatorLibraryVideo[],
  captionCuesByVideo?: ReadonlyMap<string, TimedCaptionCue[]>
): CourseQualityReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const byId = new Map(videos.map((video) => [video.id, video]));
  const lessons = course.modules.flatMap((module) => module.lessons);
  const referenced = new Set<string>();
  if (!course.title.trim()) errors.push("Course title is required.");
  if (!course.targetAudience.trim()) errors.push("Target audience is required.");
  if (!course.promisedOutcome.trim()) errors.push("A measurable learner outcome is required.");
  if (!course.modules.length) errors.push("At least one course module is required.");
  if (!lessons.length) errors.push("At least one lesson is required.");
  for (const [index, lesson] of lessons.entries()) {
    const label = lesson.title.trim() || `Lesson ${index + 1}`;
    if (!lesson.objective.trim()) errors.push(`${label}: learning objective is missing.`);
    if (!lesson.steps.length) errors.push(`${label}: at least one actionable learner step is required.`);
    if (!lesson.checkpoint.trim()) errors.push(`${label}: learner checkpoint is missing.`);
    if (!lesson.videoCues.length) errors.push(`${label}: link at least one creator video segment.`);
    for (const cue of lesson.videoCues) {
      const video = byId.get(cue.videoId);
      if (!video) {
        errors.push(`${label}: referenced video ${cue.videoId} does not exist in the creator library.`);
        continue;
      }
      referenced.add(video.id);
      if (video.rightsStatus !== "owner_created" && video.rightsStatus !== "licensed" && video.rightsStatus !== "permission_granted") {
        errors.push(`${label}: commercial use is not cleared for “${video.title}”.`);
      } else if (video.rightsStatus !== "owner_created" && (!video.rightsEvidenceUrl || !isHttpsUrl(video.rightsEvidenceUrl))) {
        errors.push(`${label}: “${video.title}” needs an HTTPS licence or permission evidence link before commercial use.`);
      }
      if (!isHttpsUrl(video.url)) errors.push(`${label}: “${video.title}” must have a valid HTTPS source URL.`);
      if (captionCuesByVideo) {
        const suppliedCues = captionCuesByVideo.get(video.id) ?? [];
        if (!suppliedCues.some(sourceCue => cue.startSeconds < sourceCue.endSeconds && cue.endSeconds > sourceCue.startSeconds)) {
          errors.push(`${label}: video segment does not overlap any imported caption cue for “${video.title}”.`);
        }
      }
      if (!cue.teachingPurpose.trim()) warnings.push(`${label}: explain why learners should watch this video segment.`);
      if (!Number.isFinite(cue.startSeconds) || !Number.isFinite(cue.endSeconds) || cue.startSeconds < 0 || cue.endSeconds <= cue.startSeconds) {
        errors.push(`${label}: video segment has invalid timestamps.`);
      } else if (video.durationSeconds !== null && cue.endSeconds > video.durationSeconds) {
        errors.push(`${label}: video segment exceeds “${video.title}” duration.`);
      }
    }
    if (lesson.steps.some((step) => !step.instruction.trim() || !step.expectedOutput.trim() || step.timeMinutes <= 0)) {
      errors.push(`${label}: every learner step needs an instruction, expected output and positive time estimate.`);
    }
  }
  return {
    readyForEditorialReview: errors.length === 0,
    eligibleForCommercialRelease: errors.length === 0 && warnings.length === 0,
    errors,
    warnings,
    lessonCount: lessons.length,
    referencedVideoCount: referenced.size
  };
}

/** Render a mobile-readable guided course document with source video timecodes and learner actions. */
export function buildGuidedCourseMarkdown(
  course: GuidedCourse,
  videos: CreatorLibraryVideo[]
): string {
  const byId = new Map(videos.map((video) => [video.id, video]));
  const lines = [
    `# ${course.title}`,
    "",
    course.subtitle,
    "",
    `**For:** ${course.targetAudience}`,
    "",
    `**Outcome:** ${course.promisedOutcome}`,
    "",
    "## Before you begin",
    ...(course.prerequisites.length ? course.prerequisites.map((item) => `- ${item}`) : ["- No prerequisites specified."]),
    "",
    "## Course roadmap"
  ];
  for (const [moduleIndex, module] of course.modules.entries()) {
    lines.push("", `### Module ${moduleIndex + 1}: ${module.title}`);
    for (const [lessonIndex, lesson] of module.lessons.entries()) {
      lines.push("", `#### Lesson ${moduleIndex + 1}.${lessonIndex + 1}: ${lesson.title}`, "", `**Goal:** ${lesson.objective}`, "", `**Estimated time:** ${lesson.estimatedMinutes} minutes`, "", " **Watch and learn**");
      for (const cue of lesson.videoCues) {
        const video = byId.get(cue.videoId);
        if (!video) {
          lines.push(`- [Unresolved creator video: ${cue.videoId}] (source needs review)`);
          continue;
        }
        lines.push(`- [${video.title}](${video.url}) — ${formatVideoTimestamp(cue.startSeconds)}–${formatVideoTimestamp(cue.endSeconds)}. ${cue.teachingPurpose}`);
      }
      lines.push("", "**Do this now**");
      for (const [stepIndex, step] of lesson.steps.entries()) {
        lines.push(`${stepIndex + 1}. **${step.title}** (${step.timeMinutes} min): ${step.instruction}`, `   - **Your output:** ${step.expectedOutput}`);
      }
      lines.push("", `**Checkpoint:** ${lesson.checkpoint}`);
      if (lesson.commonMistakes.length) lines.push("", "**Avoid these mistakes**", ...lesson.commonMistakes.map((mistake) => `- ${mistake}`));
      lines.push("", "**Move on when:** you can show the checkpoint result and explain what you did.");
    }
  }
  lines.push("", "## Completion review", "", "- Check each lesson output against the promised course outcome.", "- Confirm every linked video and quoted source is owned, licensed or permission-cleared for the intended commercial use.", "- Review the guide for accuracy, accessibility and completeness before sale.", "");
  return lines.join("\n");
}
