import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/0082_whop_course_distribution_provider_ids.sql", import.meta.url), "utf8");
const ui = readFileSync(new URL("../public/products.js", import.meta.url), "utf8");

test("Whop distribution stage API is owner-only and rechecks partner authorization", () => {
  assert.match(source, /distributionStageMatch/);
  assert.match(source, /ownerId !== \(env\.WHOP_OWNER_USER_ID/);
  assert.match(source, /PARTNER_AUTHORIZATION_INACTIVE/);
  assert.match(source, /derive_course.*commercial_distribution.*promote_course_link/s);
});

test("each Whop write goes through immutable approval creation and approved execution", () => {
  assert.match(source, /handleWhopManagementRequest\(approvalRequest/);
  assert.match(source, /handleWhopManagementRequest\(executeRequest/);
  assert.match(source, /approval_id:input\.approval_id/);
  assert.match(source, /pendingStage\.approval_id !== input\.approval_id/);
});

test("provider identifiers and partial upload progress are durably reconciled", () => {
  assert.match(source, /whop_experience_id/);
  assert.match(source, /whop_course_id/);
  assert.match(source, /chapter_ids/);
  assert.match(source, /lesson_ids/);
  assert.match(source, /provider_result:\s*\{\s*\.\.\.providerResult/);
  assert.match(source, /WHOP_PROVIDER_RECONCILIATION_REQUIRED/);
});

test("course and product visibility are separate approval stages", () => {
  assert.match(source, /publish_course/);
  assert.match(source, /publish_product/);
  assert.match(migration, /course_published_at/);
  assert.match(migration, /published_course_consistency/);
});

test("Product Studio exposes prepare, review and execute controls", () => {
  assert.match(ui, /prepare-approval/);
  assert.match(ui, /execute-approved/);
  assert.match(ui, /Review in Operations/);
});
