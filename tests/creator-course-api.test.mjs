import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const worker = await readFile(new URL("../src/index.ts", import.meta.url), "utf8");
const schema = await readFile(new URL("../supabase/migrations/0069_creator_video_course_factory.sql", import.meta.url), "utf8");
const extension = await readFile(new URL("../supabase/migrations/0074_creator_course_content_and_progress.sql", import.meta.url), "utf8");
const hardening = await readFile(new URL("../supabase/migrations/0075_harden_creator_course_permissions.sql", import.meta.url), "utf8");
const partnerDistribution = await readFile(new URL("../supabase/migrations/0077_partner_course_whop_distribution.sql", import.meta.url), "utf8");
const distributionGrants = await readFile(new URL("../supabase/migrations/0078_restrict_course_distribution_writes.sql", import.meta.url), "utf8");
const ui = await readFile(new URL("../public/products.html", import.meta.url), "utf8");
const partnerUi = await readFile(new URL("../public/partners.html", import.meta.url), "utf8");
const partnerScript = await readFile(new URL("../public/partners.js", import.meta.url), "utf8");
const learningUi = await readFile(new URL("../public/learning.html", import.meta.url), "utf8");
const learningScript = await readFile(new URL("../public/learning.js", import.meta.url), "utf8");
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

test("partner-sourced commercial courses require verified partner rights and are bound to the same authorization", () => {
  assert.match(worker, /creator\/partner-authorizations/);
  assert.match(worker, /PARTNER_PERMISSION_NOT_ACTIVE/);
  assert.match(worker, /PARTNER_VIDEO_RIGHTS_MISMATCH/);
  assert.match(worker, /partner_candidate_id: partnerId/);
  assert.match(partnerDistribution, /creator_partner_authorizations/);
  assert.match(partnerDistribution, /partner_identity_confirmed/);
  assert.match(partnerDistribution, /commercial_distribution/);
  assert.match(partnerDistribution, /promote_course_link/);
  assert.match(partnerDistribution, /gigo_guard_partner_course_distribution/);
  assert.match(partnerDistribution, /explicit owner Whop publishing approval is required/);
  assert.match(partnerDistribution, /enable row level security/);
  assert.match(distributionGrants, /revoke all on table public\.creator_course_distributions from public, anon, authenticated, service_role/);
  assert.match(distributionGrants, /grant select on table public\.creator_course_distributions to authenticated/);
  assert.match(partnerUi, /partner-course-acceptance-form/);
  assert.match(partnerUi, /commercial sale\/distribution through Whop/);
  assert.match(partnerScript, /creator\/partner-authorizations/);
  assert.match(partnerScript, /promote_course_link/);
  assert.doesNotMatch(ui, /creator-partner-authorization-form/);
  assert.match(ui, /creator-course-authorization/);
  assert.match(script, /loadCreatorPartnerPermissions/);
  assert.match(ui, /creator-course-distribution/);
  assert.match(ui, /Save Whop distribution draft/);
  assert.match(script, /creator\/course-distributions/);
  assert.match(script, /No Whop listing or checkout has been created/);
});


test("Whop entitlement and learner portal migrations bind access to verified purchase identity", async () => {
  const entitlements = await readFile(new URL("../supabase/migrations/0079_whop_course_entitlements.sql", import.meta.url), "utf8");
  const learnerPortal = await readFile(new URL("../supabase/migrations/0080_creator_learner_portal_access.sql", import.meta.url), "utf8");
  assert.match(entitlements, /gigo_apply_whop_course_entitlement/);
  assert.match(entitlements, /whop_product_id=v_event\.product_id and whop_variant_id=v_event\.plan_id/);
  assert.match(entitlements, /refund\.created/);
  assert.match(entitlements, /dispute\.created/);
  assert.match(entitlements, /payment_already_refunded/);
  assert.match(entitlements, /payment_already_disputed/);
  assert.match(entitlements, /buyer_email_sha256/);
  assert.match(entitlements, /revoke all on public\.creator_course_entitlements from public,anon,authenticated/);
  assert.match(learnerPortal, /creator_courses_entitled_learner_read/);
  assert.match(learnerPortal, /creator_course_lessons_entitled_learner_read/);
  assert.match(learnerPortal, /gigo_claim_creator_course_entitlements/);
  assert.match(worker, /creator\/learner\/courses/);
  assert.match(worker, /verifiedUserEmail/);
  assert.match(worker, /email_confirmed_at/);
  assert.match(worker, /creator\/learner\/progress/);
  assert.match(worker, /COURSE_ENROLLMENT_NOT_FOUND/);
  assert.match(worker, /creator\/course-distributions/);
  assert.match(worker, /COURSE_NOT_DISTRIBUTABLE/);
  assert.match(worker, /PARTNER_AUTHORIZATION_INACTIVE/);
  assert.match(worker, /WHOP_ACCOUNT_NOT_CONFIGURED/);
  assert.match(worker, /resolution=merge-duplicates,return=representation/);
  assert.match(learningUi, /purchased-course-library/);
  assert.match(learningUi, /purchased-course-list/);
  assert.match(learningScript, /loadPurchasedCourses/);
  assert.match(learningScript, /creator\/learner\/progress/);
  assert.match(learningScript, /Mark complete/);
});
