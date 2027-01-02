import test from "node:test";
import assert from "node:assert/strict";
import { handleWhopManagementRequest } from "../src/integrations/whop-management.ts";

const env = { WHOP_API_KEY: "whop_test_secret", WHOP_ACCOUNT_ID: "biz_test1234" };
const originalFetch = globalThis.fetch;

test.afterEach(() => { globalThis.fetch = originalFetch; });

test("Whop verify uses the account_id query required by the live Whop API and never returns credentials", async () => {
  let seen;
  globalThis.fetch = async (url, init) => {
    seen = { url: String(url), init };
    return new Response(JSON.stringify({ data: [{ id: "prod_123" }] }), { status: 200 });
  };
  const response = await handleWhopManagementRequest(new Request("https://gigo.test/api/v1/integrations/whop/verify"), env, new URL("https://gigo.test/api/v1/integrations/whop/verify"));
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.data.authenticated, true);
  assert.equal(payload.data.account_id_matches, true);
  const verifyUrl = new URL(seen.url);
  assert.equal(verifyUrl.searchParams.get("account_id"), env.WHOP_ACCOUNT_ID);
  assert.equal(verifyUrl.searchParams.get("company_id"), null);
  assert.equal(verifyUrl.searchParams.get("first"), "1");
  assert.equal(new Headers(seen.init.headers).get("authorization"), "Bearer whop_test_secret");
  assert.equal(JSON.stringify(payload).includes("whop_test_secret"), false);
});

test("Whop verification follows provider redirects and reports safe transport diagnostics", async () => {
  let seen;
  globalThis.fetch = async (url, init) => {
    seen = { url: String(url), init };
    return new Response(JSON.stringify({ data: [] }), { status: 200 });
  };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/verify");
  const response = await handleWhopManagementRequest(request, env, new URL(request.url));
  assert.equal(response.status, 200);
  assert.equal(seen.init.redirect, "follow");

  globalThis.fetch = async () => { throw new DOMException("The operation timed out", "TimeoutError"); };
  const timedOut = await handleWhopManagementRequest(request, env, new URL(request.url));
  const payload = await timedOut.json();
  assert.equal(timedOut.status, 502);
  assert.equal(payload.error.code, "WHOP_API_TIMEOUT");
  assert.equal(payload.error.transport_error, "timeout");
  assert.equal(JSON.stringify(payload).includes("whop_test_secret"), false);
});

test("Whop verification distinguishes invalid credentials from missing permissions", async () => {
  const request = new Request("https://gigo.test/api/v1/integrations/whop/verify");
  for (const [status, expected] of [[401, "WHOP_API_UNAUTHORIZED"], [403, "WHOP_API_FORBIDDEN"]]) {
    globalThis.fetch = async () => new Response(JSON.stringify({ error: { message: "Provider rejected access", type: status === 401 ? "unauthorized" : "forbidden" } }), { status });
    const response = await handleWhopManagementRequest(request, env, new URL(request.url));
    const payload = await response.json();
    assert.equal(response.status, status);
    assert.equal(payload.error.code, expected);
    assert.equal(payload.error.provider_status, status);
  }
});

test("Whop product mutations remain disabled until durable approval and audit are implemented", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; return new Response("{}", { status: 200 }); };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/products", {
    method: "POST",
    headers: { "content-type": "application/json", "x-gigo-confirm-action": "I_CONFIRM_WHOP_CHANGE", "idempotency-key": "create-prod-12345" },
    body: JSON.stringify({ title: "GiGo test product" })
  });
  const response = await handleWhopManagementRequest(request, env, new URL(request.url));
  const payload = await response.json();
  assert.equal(response.status, 423);
  assert.equal(payload.error.code, "WHOP_MUTATIONS_TEMPORARILY_DISABLED");
  assert.equal(called, false);
});

test("Whop mutations fail closed without the explicit confirmation header", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; return new Response("{}", { status: 200 }); };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/products", {
    method: "POST", headers: { "content-type": "application/json", "idempotency-key": "create-prod-12345" }, body: JSON.stringify({ title: "Nope" })
  });
  const response = await handleWhopManagementRequest(request, env, new URL(request.url));
  assert.equal(response.status, 423);
  assert.equal(called, false);
});

test("Whop payment mutations remain disabled even with confirmation and idempotency headers", async () => {
  let called = false;
  globalThis.fetch = async () => { called = true; return new Response(JSON.stringify({ id: "pay_123", status: "refunded" }), { status: 200 }); };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/payments/pay_123/refund", {
    method: "POST",
    headers: { "content-type": "application/json", "x-gigo-confirm-action": "I_CONFIRM_WHOP_CHANGE", "idempotency-key": "refund-12345678" },
    body: JSON.stringify({ reason: "duplicate" })
  });
  const response = await handleWhopManagementRequest(request, env, new URL(request.url));
  assert.equal(response.status, 423);
  assert.equal(called, false);
});

test("Whop transfer and withdrawal records are read-only and redact payout destination data", async () => {
  const seen = [];
  globalThis.fetch = async (url) => {
    seen.push(String(url));
    return new Response(JSON.stringify({
      id: "wdrl_123456",
      status: "completed",
      payout_token: { id: "potk_123", nickname: "Business bank", account_number: "1234567890" },
      amount: 100,
      currency: "usd"
    }), { status: 200 });
  };
  const transferUrl = new URL("https://gigo.test/api/v1/integrations/whop/manage/transfers/ctt_123456");
  const transfer = await handleWhopManagementRequest(new Request(transferUrl), env, transferUrl);
  assert.equal(transfer.status, 200);
  assert.match(seen[0], /transfers\/ctt_123456$/);

  const withdrawalUrl = new URL("https://gigo.test/api/v1/integrations/whop/manage/withdrawals/wdrl_123456");
  const withdrawal = await handleWhopManagementRequest(new Request(withdrawalUrl), env, withdrawalUrl);
  const payload = await withdrawal.json();
  assert.equal(withdrawal.status, 200);
  assert.match(seen[1], /withdrawals\/wdrl_123456$/);
  assert.equal(payload.data.payout_token, undefined);
  assert.equal(JSON.stringify(payload).includes("1234567890"), false);
});

test("unsupported resources and missing secrets fail closed", async () => {
  const badRoute = new Request("https://gigo.test/api/v1/integrations/whop/manage/arbitrary");
  assert.equal((await handleWhopManagementRequest(badRoute, env, new URL(badRoute.url))).status, 404);
  const missing = new Request("https://gigo.test/api/v1/integrations/whop/verify");
  assert.equal((await handleWhopManagementRequest(missing, { WHOP_ACCOUNT_ID: env.WHOP_ACCOUNT_ID }, new URL(missing.url))).status, 503);
});

const owner = { userId: "11111111-1111-4111-8111-111111111111", accessToken: "owner-session-token" };
const approvalId = "22222222-2222-4222-8222-222222222222";
const executionId = "33333333-3333-4333-8333-333333333333";
const integrationEnv = {
  ...env,
  SUPABASE_URL: "https://supabase.test",
  SUPABASE_ANON_KEY: "anon-test-key",
  SUPABASE_SECRET_KEY: "sb_secret_test_key"
};

test("Whop approval creation stores the exact normalized request and owner session", async () => {
  let seen;
  globalThis.fetch = async (url, init) => {
    seen = { url: String(url), init };
    return new Response(JSON.stringify({ id: approvalId, status: "pending" }), { status: 200 });
  };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/approvals", {
    method: "POST", headers: { "content-type": "application/json", "idempotency-key": "create-product-0001" },
    body: JSON.stringify({ resource: "products", action: "create", resource_id: null, parameters: { title: "GiGo test" } })
  });
  const response = await handleWhopManagementRequest(request, integrationEnv, new URL(request.url), owner);
  const payload = await response.json();
  const sent = JSON.parse(seen.init.body);
  assert.equal(response.status, 201);
  assert.equal(payload.data.approval.id, approvalId);
  assert.equal(seen.url, "https://supabase.test/rest/v1/rpc/gigo_operations_mutate");
  assert.equal(new Headers(seen.init.headers).get("authorization"), "Bearer owner-session-token");
  assert.equal(sent.p_payload.action_type, "whop.products.create");
  assert.equal(sent.p_payload.action_payload.parameters.company_id, env.WHOP_ACCOUNT_ID);
  assert.equal(sent.p_payload.action_payload.idempotency_key, "create-product-0001");
  assert.match(sent.p_payload.action_payload.parameters_sha256, /^[0-9a-f]{64}$/);
  assert.equal(payload.data.execution_enabled, true);
});

test("Whop approval response does not claim execution is enabled without a service credential", async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ id: approvalId, status: "pending" }), { status: 200 });
  const noServiceCredential = { ...integrationEnv, SUPABASE_SECRET_KEY: undefined, SUPABASE_SERVICE_ROLE_KEY: undefined };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/approvals", {
    method: "POST", headers: { "content-type": "application/json", "idempotency-key": "create-product-no-service" },
    body: JSON.stringify({ resource: "products", action: "create", resource_id: null, parameters: { title: "GiGo test" } })
  });
  const response = await handleWhopManagementRequest(request, noServiceCredential, new URL(request.url), owner);
  const payload = await response.json();
  assert.equal(response.status, 201);
  assert.equal(payload.data.execution_enabled, false);
});

test("Whop execution refuses to contact provider when the owner approval is not consumable", async () => {
  const seen = [];
  globalThis.fetch = async (url) => {
    seen.push(String(url));
    return new Response(JSON.stringify({ consumed: false, reason: "approval_mismatch_expired_or_already_used" }), { status: 200 });
  };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/execute", {
    method: "POST", headers: { "content-type": "application/json", "idempotency-key": "create-product-0002" },
    body: JSON.stringify({ approval_id: approvalId, resource: "products", action: "create", resource_id: null, parameters: { title: "GiGo test" } })
  });
  const response = await handleWhopManagementRequest(request, integrationEnv, new URL(request.url), owner);
  const payload = await response.json();
  assert.equal(response.status, 409);
  assert.equal(payload.error.code, "WHOP_APPROVAL_NOT_CONSUMABLE");
  assert.equal(seen.length, 1);
  assert.match(seen[0], /gigo_consume_whop_action_approval$/);
});

test("Whop approved product mutation consumes once, calls fixed provider path and finalizes audit", async () => {
  const seen = [];
  globalThis.fetch = async (url, init) => {
    const target = String(url); seen.push({ target, init });
    if (target.endsWith("/gigo_consume_whop_action_approval")) return new Response(JSON.stringify({ consumed: true, execution: { id: executionId } }), { status: 200 });
    if (target === "https://api.whop.com/api/v1/products") return new Response(JSON.stringify({ id: "prod_created123", title: "GiGo test" }), { status: 200 });
    if (target.endsWith("/gigo_finish_whop_action_execution")) return new Response(JSON.stringify({ updated: true }), { status: 200 });
    throw new Error("Unexpected outbound request");
  };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/execute", {
    method: "POST", headers: { "content-type": "application/json", "idempotency-key": "create-product-0003" },
    body: JSON.stringify({ approval_id: approvalId, resource: "products", action: "create", resource_id: null, parameters: { title: "GiGo test" } })
  });
  const response = await handleWhopManagementRequest(request, integrationEnv, new URL(request.url), owner);
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.data.id, "prod_created123");
  assert.match(seen[0].target, /gigo_consume_whop_action_approval$/);
  assert.equal(seen[1].target, "https://api.whop.com/api/v1/products");
  assert.equal(new Headers(seen[1].init.headers).get("idempotency-key"), "create-product-0003");
  assert.match(seen[2].target, /gigo_finish_whop_action_execution$/);
  const finished = JSON.parse(seen[2].init.body);
  assert.equal(finished.p_status, "succeeded");
  assert.equal(finished.p_provider_reference, "prod_created123");
});

test("Whop provider timeout is marked unknown and never blindly retried", async () => {
  const seen = [];
  globalThis.fetch = async (url) => {
    const target = String(url); seen.push(target);
    if (target.endsWith("/gigo_consume_whop_action_approval")) return new Response(JSON.stringify({ consumed: true, execution: { id: executionId } }), { status: 200 });
    if (target === "https://api.whop.com/api/v1/products") throw new Error("network timeout");
    if (target.endsWith("/gigo_finish_whop_action_execution")) return new Response(JSON.stringify({ updated: true }), { status: 200 });
    throw new Error("Unexpected outbound request");
  };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/execute", {
    method: "POST", headers: { "content-type": "application/json", "idempotency-key": "create-product-0004" },
    body: JSON.stringify({ approval_id: approvalId, resource: "products", action: "create", resource_id: null, parameters: { title: "GiGo test" } })
  });
  const response = await handleWhopManagementRequest(request, integrationEnv, new URL(request.url), owner);
  const payload = await response.json();
  assert.equal(response.status, 202);
  assert.equal(payload.error.code, "WHOP_OUTCOME_UNKNOWN");
  assert.equal(seen.length, 3);
  assert.match(seen[2], /gigo_finish_whop_action_execution$/);
});


test("Whop webhook diagnostics list account webhooks without exposing secrets", async () => {
  let seenUrl = "";
  globalThis.fetch = async (url) => {
    seenUrl = String(url);
    return new Response(JSON.stringify({ data: [{
      id: "hook_test123",
      resource_id: "biz_test1234",
      url: "https://gigo.test/api/v1/webhooks/whop",
      enabled: true,
      events: ["payment.succeeded"],
      webhook_secret: "must_not_escape"
    }] }), { status: 200 });
  };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/webhooks");
  const response = await handleWhopManagementRequest(request, env, new URL(request.url));
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(new URL(seenUrl).searchParams.get("account_id"), env.WHOP_ACCOUNT_ID);
  assert.equal(payload.data.webhooks[0].resource_matches_configured_account, true);
  assert.equal(JSON.stringify(payload).includes("must_not_escape"), false);
});

test("Whop webhook delivery diagnostics expose only account identity fields and response metadata", async () => {
  let seenUrl = "";
  globalThis.fetch = async (url) => {
    seenUrl = String(url);
    return new Response(JSON.stringify({ data: [{
      event: "payment.succeeded",
      sent_at: "2026-12-10T10:00:00.000Z",
      response_code: 403,
      status: "error",
      resource_id: "pay_123",
      request_body: {
        id: "msg_123",
        type: "payment.succeeded",
        account_id: "biz_test1234",
        data: { id: "pay_123", customer: { email: "private@example.com" } }
      }
    }] }), { status: 200 });
  };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/webhooks/hook_test123/deliveries");
  const response = await handleWhopManagementRequest(request, env, new URL(request.url));
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(new URL(seenUrl).pathname.endsWith("/webhooks/hook_test123/deliveries"), true);
  assert.equal(new URL(seenUrl).searchParams.get("events"), "payment.succeeded");
  assert.equal(payload.data.deliveries[0].account_id_matches_configured_account, true);
  assert.equal(JSON.stringify(payload).includes("private@example.com"), false);
});

test("Whop course variant creation is approval-gated and forced hidden with a one-time price", async () => {
  let seen;
  globalThis.fetch = async (url, init) => {
    seen = { url: String(url), init };
    return new Response(JSON.stringify({ id: approvalId, status: "pending" }), { status: 200 });
  };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/approvals", {
    method: "POST", headers: { "content-type": "application/json", "idempotency-key": "course-price-approve-01" },
    body: JSON.stringify({ resource: "plans", action: "create", resource_id: null, parameters: {
      product_id: "prod_course1234", title: "Creator course access", billing_type: "one_time",
      initial_price: 49, currency: "usd", visibility: "visible"
    } })
  });
  const response = await handleWhopManagementRequest(request, integrationEnv, new URL(request.url), owner);
  const payload = await response.json();
  const sent = JSON.parse(seen.init.body).p_payload.action_payload;
  assert.equal(response.status, 201);
  assert.equal(payload.data.action, "create");
  assert.equal(sent.action, "create");
  assert.equal(sent.parameters.account_id, env.WHOP_ACCOUNT_ID);
  assert.equal(sent.parameters.visibility, "hidden");
  assert.equal(sent.parameters.billing_type, "one_time");
  assert.equal(sent.parameters.initial_price, 49);
});

test("Whop approved course variant creation calls only the variants endpoint", async () => {
  const seen = [];
  globalThis.fetch = async (url, init) => {
    const target = String(url); seen.push({ target, init });
    if (target.endsWith("/gigo_consume_whop_action_approval")) return new Response(JSON.stringify({ consumed: true, execution: { id: executionId } }), { status: 200 });
    if (target === "https://api.whop.com/api/v1/variants") return new Response(JSON.stringify({ id: "plan_course1234", purchase_url: "https://whop.com/checkout/plan_course1234" }), { status: 200 });
    if (target.endsWith("/gigo_finish_whop_action_execution")) return new Response(JSON.stringify({ updated: true }), { status: 200 });
    throw new Error("Unexpected outbound request");
  };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/execute", {
    method: "POST", headers: { "content-type": "application/json", "idempotency-key": "course-price-execute-01" },
    body: JSON.stringify({ approval_id: approvalId, resource: "plans", action: "create", resource_id: null, parameters: {
      product_id: "prod_course1234", title: "Creator course access", billing_type: "one_time",
      initial_price: 49, currency: "usd"
    } })
  });
  const response = await handleWhopManagementRequest(request, integrationEnv, new URL(request.url), owner);
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.data.id, "plan_course1234");
  assert.equal(seen[1].target, "https://api.whop.com/api/v1/variants");
  assert.equal(JSON.parse(seen[1].init.body).visibility, "hidden");
});

test("Whop checkout creation is a separate approval-gated action bound to the exact variant", async () => {
  let seen;
  globalThis.fetch = async (url, init) => {
    seen = { url: String(url), init };
    return new Response(JSON.stringify({ id: approvalId, status: "pending" }), { status: 200 });
  };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/approvals", {
    method: "POST", headers: { "content-type": "application/json", "idempotency-key": "course-checkout-approve-01" },
    body: JSON.stringify({ resource: "plans", action: "create_checkout", resource_id: "plan_course1234", parameters: {
      metadata: { gigo_course_id: "course-uuid", distribution_id: "distribution-uuid" }
    } })
  });
  const response = await handleWhopManagementRequest(request, integrationEnv, new URL(request.url), owner);
  const payload = await response.json();
  const sent = JSON.parse(seen.init.body).p_payload.action_payload;
  assert.equal(response.status, 201);
  assert.equal(sent.action, "create_checkout");
  assert.equal(sent.resource_id, "plan_course1234");
  assert.equal(sent.parameters.account_id, env.WHOP_ACCOUNT_ID);
  assert.equal(sent.parameters.variant_id, "plan_course1234");
  assert.equal(sent.parameters.mode, "payment");
});


test("Whop native Courses experience and course creation are approval-gated and forced private", async () => {
  const requests = [
    {
      resource: "experiences", action: "create", resource_id: null,
      parameters: { app_id: "app_0vPZThfBpAwLo", name: "Creator Course", is_public: true }
    },
    {
      resource: "courses", action: "create", resource_id: null,
      parameters: { experience_id: "exp_course1234", title: "Creator Course", visibility: "visible" }
    },
    {
      resource: "course_chapters", action: "create", resource_id: null,
      parameters: { course_id: "cors_course1234", title: "Module 1" }
    },
    {
      resource: "course_lessons", action: "create", resource_id: null,
      parameters: { chapter_id: "chap_course1234", title: "Lesson 1", lesson_type: "text", content: "Original teaching content." }
    }
  ];
  for (const [index, action] of requests.entries()) {
    let sent;
    globalThis.fetch = async (url, init) => {
      sent = JSON.parse(init.body);
      return new Response(JSON.stringify({ id: approvalId, status: "pending" }), { status: 200 });
    };
    const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/approvals", {
      method: "POST",
      headers: { "content-type": "application/json", "idempotency-key": "course-content-approve-" + index + "1" },
      body: JSON.stringify(action)
    });
    const response = await handleWhopManagementRequest(request, integrationEnv, new URL(request.url), owner);
    assert.equal(response.status, 201);
    const normalized = sent.p_payload.action_payload.parameters;
    if (action.resource === "experiences") {
      assert.equal(normalized.account_id, env.WHOP_ACCOUNT_ID);
      assert.equal(normalized.is_public, false);
    }
    if (action.resource === "courses") assert.equal(normalized.visibility, "hidden");
    assert.equal(sent.p_payload.action_type, "whop." + action.resource + "." + action.action);
  }
});

test("Whop native course lesson execution uses the approved text lesson payload", async () => {
  const seen = [];
  globalThis.fetch = async (url, init) => {
    const target = String(url); seen.push({ target, init });
    if (target.endsWith("/gigo_consume_whop_action_approval")) return new Response(JSON.stringify({ consumed: true, execution: { id: executionId } }), { status: 200 });
    if (target === "https://api.whop.com/api/v1/course_lessons") return new Response(JSON.stringify({ id: "lesn_course1234" }), { status: 200 });
    if (target.endsWith("/gigo_finish_whop_action_execution")) return new Response(JSON.stringify({ updated: true }), { status: 200 });
    throw new Error("Unexpected outbound request");
  };
  const request = new Request("https://gigo.test/api/v1/integrations/whop/manage/execute", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": "course-lesson-execute-01" },
    body: JSON.stringify({
      approval_id: approvalId, resource: "course_lessons", action: "create", resource_id: null,
      parameters: { chapter_id: "chap_course1234", title: "Lesson 1", lesson_type: "text", content: "Original teaching content." }
    })
  });
  const response = await handleWhopManagementRequest(request, integrationEnv, new URL(request.url), owner);
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.data.id, "lesn_course1234");
  assert.equal(seen[1].target, "https://api.whop.com/api/v1/course_lessons");
  assert.equal(JSON.parse(seen[1].init.body).content, "Original teaching content.");
});

test("Whop course publishing accepts only a visibility change and valid experience binding", async () => {
  let called = false;
  globalThis.fetch = async (url, init) => {
    called = true;
    return new Response(JSON.stringify({ id: approvalId, status: "pending" }), { status: 200 });
  };
  const invalid = new Request("https://gigo.test/api/v1/integrations/whop/manage/approvals", {
    method: "POST", headers: { "content-type": "application/json", "idempotency-key": "course-publish-bad-01" },
    body: JSON.stringify({ resource: "courses", action: "update", resource_id: "cors_course1234", parameters: { title: "Change title" } })
  });
  assert.equal((await handleWhopManagementRequest(invalid, integrationEnv, new URL(invalid.url), owner)).status, 422);
  const invalidProduct = new Request("https://gigo.test/api/v1/integrations/whop/manage/approvals", {
    method: "POST", headers: { "content-type": "application/json", "idempotency-key": "course-product-bad-01" },
    body: JSON.stringify({ resource: "products", action: "create", resource_id: null, parameters: { title: "Course", experience_ids: ["bad"] } })
  });
  assert.equal((await handleWhopManagementRequest(invalidProduct, integrationEnv, new URL(invalidProduct.url), owner)).status, 422);
  assert.equal(called, false);
});
