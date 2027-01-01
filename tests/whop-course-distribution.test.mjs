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
  price_amount: 49,
  price_currency: "USD"
};
const course = { title: "Creator course", subtitle: "Learn the workflow", promised_outcome: "Build a working system." };

test("distribution orchestration emits one hidden product action first", () => {
  const stage = buildNextWhopDistributionStage(base, course);
  assert.equal(stage.stage, "create_product");
  assert.equal(stage.parameters.visibility, "hidden");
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

test("publishing is a separate final action after a verified checkout URL", () => {
  const stage = buildNextWhopDistributionStage({
    ...base, whop_product_id: "prod_course1234", whop_variant_id: "plan_course1234",
    checkout_url: "https://whop.com/checkout/plan_course1234"
  }, course);
  assert.equal(stage.stage, "publish_product");
  assert.deepEqual(stage.parameters, { visibility: "visible" });
});

test("complete distribution emits no further action", () => {
  const stage = buildNextWhopDistributionStage({
    ...base, whop_product_id: "prod_course1234", whop_variant_id: "plan_course1234",
    checkout_url: "https://whop.com/checkout/plan_course1234", published_at: "2027-01-01T00:00:00Z"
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
  assert.throws(() => buildNextWhopDistributionStage(base, { title: "" }), /COURSE_TITLE_INVALID/);
  assert.throws(() => buildNextWhopDistributionStage({ ...base, whop_product_id: "bad" }, course), /WHOP_PRODUCT_ID_INVALID/);
});
