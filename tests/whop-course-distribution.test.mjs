import test from "node:test";
import assert from "node:assert/strict";
import {
  buildNextWhopDistributionStage,
  extractWhopCheckoutUrl,
  extractWhopProductId,
  extractWhopVariantId
} from "../src/product-factory/whop-distribution.ts";

const base = {
  id: "11111111-1111-4111-8111-111111111111",
  status: "draft",
  whop_account_id: "biz_test1234",
  whop_experience_id: "exp_course1234",
  whop_course_id: "cors_course1234",
  price_amount: 49,
  price_currency: "USD"
};
const course = { title: "Creator course", subtitle: "Learn the workflow", promised_outcome: "Build a working system." };

test("distribution orchestration emits a hidden product linked to the native course experience", () => {
  const stage = buildNextWhopDistributionStage(base, course);
  assert.equal(stage.stage, "create_product");
  assert.equal(stage.parameters.visibility, "hidden");
  assert.deepEqual(stage.parameters.experience_ids, ["exp_course1234"]);
  assert.equal(stage.idempotency_key, "course-dist:" + base.id + ":product");
});

test("variant stage is one-time and hidden after a verified product id", () => {
  const stage = buildNextWhopDistributionStage({ ...base, whop_product_id: "prod_course1234" }, course);
  assert.equal(stage.stage, "create_variant");
  assert.equal(stage.parameters.product_id, "prod_course1234");
  assert.equal(stage.parameters.billing_type, "one_time");
  assert.equal(stage.parameters.visibility, "hidden");
});

test("checkout stage uses only the saved variant id", () => {
  const stage = buildNextWhopDistributionStage({ ...base, whop_product_id: "prod_course1234", whop_variant_id: "plan_course1234" }, course);
  assert.equal(stage.stage, "create_checkout");
  assert.equal(stage.resource_id, "plan_course1234");
  assert.deepEqual(stage.parameters, {});
});

test("course visibility has its own approval stage after checkout", () => {
  const stage = buildNextWhopDistributionStage({
    ...base, whop_product_id: "prod_course1234", whop_variant_id: "plan_course1234",
    checkout_url: "https://whop.com/checkout/plan_course1234"
  }, course);
  assert.equal(stage.stage, "publish_course");
  assert.equal(stage.resource, "courses");
  assert.equal(stage.resource_id, "cors_course1234");
  assert.deepEqual(stage.parameters, { visibility: "visible" });
});

test("product visibility is a separate final approval after course visibility", () => {
  const stage = buildNextWhopDistributionStage({
    ...base, whop_product_id: "prod_course1234", whop_variant_id: "plan_course1234",
    checkout_url: "https://whop.com/checkout/plan_course1234",
    course_published_at: "2027-01-01T00:00:00Z"
  }, course);
  assert.equal(stage.stage, "publish_product");
  assert.equal(stage.resource, "products");
  assert.deepEqual(stage.parameters, { visibility: "visible" });
});

test("complete distribution emits no further action", () => {
  const stage = buildNextWhopDistributionStage({
    ...base, whop_product_id: "prod_course1234", whop_variant_id: "plan_course1234",
    checkout_url: "https://whop.com/checkout/plan_course1234",
    course_published_at: "2027-01-01T00:00:00Z", published_at: "2027-01-01T00:01:00Z"
  }, course);
  assert.deepEqual(stage, { stage: "complete" });
});

test("provider result parsers accept only correctly typed Whop ids and checkout URLs", () => {
  assert.equal(extractWhopProductId({ data: { id: "prod_course1234" } }), "prod_course1234");
  assert.equal(extractWhopProductId({ data: { id: "plan_course1234" } }), null);
  assert.equal(extractWhopVariantId({ id: "plan_course1234" }), "plan_course1234");
  assert.equal(extractWhopCheckoutUrl({ purchase_url: "https://whop.com/checkout/abc" }), "https://whop.com/checkout/abc");
  assert.equal(extractWhopCheckoutUrl({ purchase_url: "https://evil.example/checkout" }), null);
});

test("unsafe or incomplete distribution details are rejected before action creation", () => {
  assert.throws(() => buildNextWhopDistributionStage({ ...base, whop_account_id: "biz_x" }, course), /WHOP_ACCOUNT_INVALID/);
  assert.throws(() => buildNextWhopDistributionStage({ ...base, price_amount: 0 }, course), /COURSE_PRICE_INVALID/);
  assert.throws(() => buildNextWhopDistributionStage({ ...base, whop_experience_id: null }, course), /WHOP_EXPERIENCE_ID_INVALID/);
  assert.throws(() => buildNextWhopDistributionStage(base, { title: "" }), /COURSE_TITLE_INVALID/);
  assert.throws(() => buildNextWhopDistributionStage({ ...base, whop_product_id: "bad" }, course), /WHOP_PRODUCT_ID_INVALID/);
});


test("approval recovery only clears rejected, cancelled or expired pending approvals", async () => {
  const { getWhopApprovalRecoveryState } = await import("../src/product-factory/whop-distribution.ts");
  const now = Date.parse("2027-01-02T09:00:00.000Z");
  assert.equal(getWhopApprovalRecoveryState("rejected", null, now), "recoverable");
  assert.equal(getWhopApprovalRecoveryState("cancelled", null, now), "recoverable");
  assert.equal(getWhopApprovalRecoveryState("expired", null, now), "recoverable");
  assert.equal(getWhopApprovalRecoveryState("pending", "2027-01-02T08:59:00.000Z", now), "recoverable");
  assert.equal(getWhopApprovalRecoveryState("pending", "2027-01-02T09:01:00.000Z", now), "pending");
  assert.equal(getWhopApprovalRecoveryState("pending", null, now), "pending");
  assert.equal(getWhopApprovalRecoveryState("approved", null, now), "approved");
  assert.equal(getWhopApprovalRecoveryState("unknown", null, now), "unrecoverable");
});
