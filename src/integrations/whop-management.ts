export interface WhopManagementEnv {
  WHOP_API_KEY?: string;
  WHOP_ACCOUNT_ID?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SECRET_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}
export interface WhopOwnerContext {
  userId: string;
  accessToken: string;
}

const API_BASE = "https://api.whop.com/api/v1";
const API_VERSION_DATE = "2026-12-04-2";
const QUERY_ALLOWLIST = new Set([
  "first", "last", "after", "before", "status", "statuses", "product_id",
  "product_ids", "variant_id", "variant_ids", "visibilities", "plan_types",
  "direction", "order", "created_after", "created_before", "query"
]);

type ResourceConfig = {
  path: string;
  accountParam: "account_id" | "company_id";
};

const RESOURCES: Record<string, ResourceConfig> = {
  products: { path: "products", accountParam: "account_id" },
  experiences: { path: "experiences", accountParam: "account_id" },
  courses: { path: "courses", accountParam: "account_id" },
  plans: { path: "plans", accountParam: "company_id" },
  memberships: { path: "memberships", accountParam: "account_id" },
  payments: { path: "payments", accountParam: "account_id" },
  transfers: { path: "transfers", accountParam: "account_id" },
  withdrawals: { path: "withdrawals", accountParam: "account_id" }
};

function json(data: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" }
  });
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function safeId(value: string): boolean {
  return /^[A-Za-z0-9_-]{3,128}$/.test(value);
}
function scrub(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrub);
  if (!isRecord(value)) return value;
  const blocked = new Set(["client_secret", "access_token", "refresh_token", "api_key", "webhook_secret", "secret", "account_number", "routing_number", "iban", "swift_code", "tax_id", "ssn", "payout_token"]);
  const clean: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) if (!blocked.has(key.toLowerCase())) clean[key] = scrub(child);
  return clean;
}

/** Project only non-secret webhook registration fields from Whop's detail response. */
export function projectWhopWebhookDetails(payload: unknown, expectedAccountId: string): Record<string, unknown> | null {
  const item = isRecord(payload) && isRecord(payload.data) ? payload.data : payload;
  if (!isRecord(item) || typeof item.id !== "string" || !/^hook_[A-Za-z0-9_-]{6,120}$/.test(item.id)) return null;
  const stringArray = (value: unknown) => Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string" && entry.length <= 160) : [];
  return {
    id: item.id,
    resource_id: typeof item.resource_id === "string" ? item.resource_id : null,
    resource_matches_configured_account: item.resource_id === expectedAccountId,
    url: typeof item.url === "string" ? item.url : null,
    title: typeof item.title === "string" ? item.title : null,
    enabled: typeof item.enabled === "boolean" ? item.enabled : null,
    events: stringArray(item.events),
    api_version: typeof item.api_version === "string" ? item.api_version : null,
    api_version_date: typeof item.api_version_date === "string" ? item.api_version_date : null,
    child_resource_events: typeof item.child_resource_events === "boolean" ? item.child_resource_events : null,
    testable_events: stringArray(item.testable_events),
    consecutive_failures: Number.isSafeInteger(item.consecutive_failures) ? item.consecutive_failures : null,
    disabled_at: typeof item.disabled_at === "string" ? item.disabled_at : null,
    disabled_reason: typeof item.disabled_reason === "string" ? item.disabled_reason : null,
    failing_since: typeof item.failing_since === "string" ? item.failing_since : null,
    last_failure_at: typeof item.last_failure_at === "string" ? item.last_failure_at : null
  };
}
async function callWhop(apiKey: string, path: string, method: string, body?: Record<string, unknown>, key?: string, apiVersionDate = API_VERSION_DATE): Promise<Response> {
  const headers = new Headers({
    authorization: `Bearer ${apiKey}`,
    accept: "application/json",
    "api-version-date": apiVersionDate
  });
  if (body) headers.set("content-type", "application/json");
  if (key) headers.set("idempotency-key", key);
  return fetch(new URL(path, API_BASE + "/"), {
    method, headers, body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000), redirect: "follow"
  });
}
function transportFailure(error: unknown): { code: string; category: string } {
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (name === "TimeoutError" || name === "AbortError" || message.includes("timeout")) return { code: "WHOP_API_TIMEOUT", category: "timeout" };
  if (message.includes("redirect")) return { code: "WHOP_API_REDIRECT", category: "redirect" };
  if (message.includes("certificate") || message.includes("tls") || message.includes("ssl")) return { code: "WHOP_API_TLS_ERROR", category: "tls" };
  return { code: "WHOP_API_NETWORK_ERROR", category: "network" };
}
async function respond(response: Response): Promise<Response> {
  let payload: unknown = null;
  try { payload = await response.json(); } catch { payload = null; }
  if (response.status === 204) return json({ data: { success: true } });
  if (!response.ok) {
    const record = isRecord(payload) ? payload : {};
    const error = isRecord(record.error) ? record.error : {};
    const message = typeof error.message === "string" ? error.message.slice(0, 240) : "Whop rejected the request. Check the API key permissions and request fields.";
    const providerCode = typeof error.code === "string" ? error.code : typeof error.type === "string" ? error.type : undefined;
    return json({ error: { code: response.status === 401 ? "WHOP_API_UNAUTHORIZED" : response.status === 403 ? "WHOP_API_FORBIDDEN" : "WHOP_API_REQUEST_FAILED", message, provider_status: response.status, ...(providerCode ? { provider_code: providerCode } : {}) } }, response.status >= 500 ? 502 : response.status);
  }
  return json({ data: scrub(payload) }, response.status);
}


function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  const record = value as Record<string, unknown>;
  return "{" + Object.keys(record).sort().map(key => JSON.stringify(key) + ":" + canonicalJson(record[key])).join(",") + "}";
}
async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2,"0")).join("");
}
async function readObject(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const raw = await request.text();
    if (raw.length > 16000) return null;
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return isRecord(parsed) ? parsed : null;
  } catch { return null; }
}
function allowedKeys(value: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(value).every(key => keys.includes(key));
}
type WhopAction = { method: string; path: string; body?: Record<string, unknown>; resource: string; action: string; resourceId: string | null };
function resolveApprovedAction(accountId: string, resource: unknown, action: unknown, resourceId: unknown, parameters: unknown): WhopAction | null {
  if (typeof resource !== "string" || typeof action !== "string" || !isRecord(parameters)) return null;
  const id = resourceId === null || resourceId === undefined || resourceId === "" ? null : typeof resourceId === "string" && safeId(resourceId) ? resourceId : undefined;
  if (id === undefined) return null;
  if (resource === "products" && action === "create" && id === null) {
    const keys = ["title","description","headline","route","redirect_purchase_url","custom_cta_url","collect_shipping_address","send_welcome_message","global_affiliate_percentage","member_affiliate_percentage","plan_options","experience_ids","metadata","visibility"];
    if (!allowedKeys(parameters,keys) || typeof parameters.title !== "string" || !parameters.title.trim() || parameters.title.length > 200
      || parameters.experience_ids !== undefined && (!Array.isArray(parameters.experience_ids) || parameters.experience_ids.length < 1 || parameters.experience_ids.length > 10 || !parameters.experience_ids.every(value => typeof value === "string" && /^exp_[A-Za-z0-9_-]{4,120}$/.test(value)))) return null;
    return { method:"POST",path:"products",body:{...parameters,visibility:"hidden",company_id:accountId},resource,action,resourceId:null };
  }
  if (resource === "products" && action === "update" && id) {
    const keys = ["title","description","headline","route","redirect_purchase_url","custom_cta_url","collect_shipping_address","send_welcome_message","global_affiliate_percentage","member_affiliate_percentage","metadata","store_page_config","gallery_images","product_tax_code_id","visibility"];
    if (!allowedKeys(parameters,keys) || Object.keys(parameters).length === 0) return null;
    return { method:"PATCH",path:"products/"+encodeURIComponent(id),body:parameters,resource,action,resourceId:id };
  }
  if (resource === "products" && action === "delete" && id && Object.keys(parameters).length === 0) {
    return { method:"DELETE",path:"products/"+encodeURIComponent(id),resource,action,resourceId:id };
  }
  if (resource === "plans" && action === "create" && id === null) {
    const keys = ["product_id","title","description","initial_price","currency","billing_type","visibility","expiration_days","unlimited_stock","stock","release_method","metadata"];
    if (!allowedKeys(parameters,keys)
      || typeof parameters.product_id !== "string" || !/^prod_[A-Za-z0-9_-]{4,120}$/.test(parameters.product_id)
      || typeof parameters.initial_price !== "number" || !Number.isFinite(parameters.initial_price) || parameters.initial_price < 0
      || parameters.billing_type !== "one_time"
      || typeof parameters.currency !== "string" || !/^[A-Za-z]{3}$/.test(parameters.currency)
      || parameters.title !== undefined && (typeof parameters.title !== "string" || parameters.title.length > 80)
      || parameters.description !== undefined && (typeof parameters.description !== "string" || parameters.description.length > 1000)
      || parameters.stock !== undefined && (!Number.isInteger(parameters.stock) || (parameters.stock as number) < 0)) return null;
    return { method:"POST",path:"variants",body:{...parameters,account_id:accountId,billing_type:"one_time",visibility:"hidden"},resource,action,resourceId:null };
  }
  if (resource === "plans" && action === "create_checkout" && id && /^plan_[A-Za-z0-9_-]{4,120}$/.test(id)) {
    const keys = ["metadata","redirect_url"];
    if (!allowedKeys(parameters,keys)
      || parameters.redirect_url !== undefined && (typeof parameters.redirect_url !== "string" || !/^https:\/\//i.test(parameters.redirect_url))
      || parameters.metadata !== undefined && !isRecord(parameters.metadata)) return null;
    return { method:"POST",path:"checkout_configurations",body:{...parameters,account_id:accountId,variant_id:id,mode:"payment"},resource,action,resourceId:id };
  }
  // Whop's native Courses app still exposes course authoring through its
  // documented legacy REST resources. All writes remain immutable-approval gated.
  if (resource === "experiences" && action === "create" && id === null) {
    const keys = ["app_id","name","is_public","notifications_enabled","logo","section_id"];
    if (!allowedKeys(parameters,keys)
      || typeof parameters.app_id !== "string" || !/^app_[A-Za-z0-9_-]{4,120}$/.test(parameters.app_id)
      || typeof parameters.name !== "string" || !parameters.name.trim() || parameters.name.length > 255
      || parameters.is_public !== undefined && typeof parameters.is_public !== "boolean"
      || parameters.notifications_enabled !== undefined && typeof parameters.notifications_enabled !== "boolean") return null;
    return { method:"POST",path:"experiences",body:{...parameters,account_id:accountId,is_public:false,notifications_enabled:false},resource,action,resourceId:null };
  }
  if (resource === "courses" && action === "create" && id === null) {
    const keys = ["experience_id","title","tagline","visibility","require_completing_lessons_in_order","certificate_after_completion_enabled","order","thumbnail"];
    if (!allowedKeys(parameters,keys)
      || typeof parameters.experience_id !== "string" || !/^exp_[A-Za-z0-9_-]{4,120}$/.test(parameters.experience_id)
      || typeof parameters.title !== "string" || !parameters.title.trim() || parameters.title.length > 200
      || parameters.tagline !== undefined && (typeof parameters.tagline !== "string" || parameters.tagline.length > 255)
      || parameters.order !== undefined && (typeof parameters.order !== "string" || !/^\\d+(?:\\.\\d+)?$/.test(parameters.order))) return null;
    return { method:"POST",path:"courses",body:{...parameters,visibility:"hidden",require_completing_lessons_in_order:true},resource,action,resourceId:null };
  }
  if (resource === "courses" && action === "update" && id && /^cors_[A-Za-z0-9_-]{4,120}$/.test(id)) {
    if (!allowedKeys(parameters,["visibility"]) || !["visible","hidden"].includes(String(parameters.visibility))) return null;
    return { method:"PATCH",path:"courses/"+encodeURIComponent(id),body:parameters,resource,action,resourceId:id };
  }
  if (resource === "course_chapters" && action === "create" && id === null) {
    if (!allowedKeys(parameters,["course_id","title"])
      || typeof parameters.course_id !== "string" || !/^cors_[A-Za-z0-9_-]{4,120}$/.test(parameters.course_id)
      || typeof parameters.title !== "string" || !parameters.title.trim() || parameters.title.length > 150) return null;
    return { method:"POST",path:"course_chapters",body:parameters,resource,action,resourceId:null };
  }
  if (resource === "course_lessons" && action === "create" && id === null) {
    if (!allowedKeys(parameters,["chapter_id","title","lesson_type","content"])
      || typeof parameters.chapter_id !== "string" || !/^chap_[A-Za-z0-9_-]{4,120}$/.test(parameters.chapter_id)
      || typeof parameters.title !== "string" || !parameters.title.trim() || parameters.title.length > 120
      || parameters.lesson_type !== "text"
      || typeof parameters.content !== "string" || !parameters.content.trim() || parameters.content.length > 30000) return null;
    return { method:"POST",path:"course_lessons",body:parameters,resource,action,resourceId:null };
  }
  if (resource === "memberships" && id && ["cancel","pause","resume","uncancel"].includes(action)) {
    const keys = action === "pause" ? ["resumes_at","void_payments"] : action === "cancel" ? ["cancel_at_period_end","cancellation_reason"] : [];
    if (!allowedKeys(parameters,keys)) return null;
    if (action === "pause" && parameters.void_payments === true) return null;
    if (action === "pause" && parameters.resumes_at !== undefined && (typeof parameters.resumes_at !== "string" || !Number.isFinite(Date.parse(parameters.resumes_at)))) return null;
    if (action === "cancel" && parameters.cancel_at_period_end !== undefined && typeof parameters.cancel_at_period_end !== "boolean") return null;
    if (action === "cancel" && parameters.cancellation_reason !== undefined && (typeof parameters.cancellation_reason !== "string" || parameters.cancellation_reason.length > 500)) return null;
    return { method:"POST",path:"memberships/"+encodeURIComponent(id)+"/"+action,body:parameters,resource,action,resourceId:id };
  }
  return null;
}
async function callOwnerRpc(env: WhopManagementEnv, owner: WhopOwnerContext, payload: Record<string, unknown>): Promise<{ok:boolean;status:number;data:unknown}> {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return {ok:false,status:503,data:null};
  const response = await fetch(new URL("/rest/v1/rpc/gigo_operations_mutate",env.SUPABASE_URL),{
    method:"POST",
    headers:{apikey:env.SUPABASE_ANON_KEY,authorization:"Bearer "+owner.accessToken,"content-type":"application/json",accept:"application/json"},
    body:JSON.stringify({p_resource:"approval_requests",p_action:"create",p_id:null,p_payload:payload}),
    signal:AbortSignal.timeout(10000)
  });
  const raw=await response.text(); let data:unknown=null; try{data=raw?JSON.parse(raw):null;}catch{}
  return {ok:response.ok,status:response.status,data};
}
async function callServiceRpc(env: WhopManagementEnv, name: string, body: Record<string, unknown>): Promise<{ok:boolean;status:number;data:unknown}> {
  const key=env.SUPABASE_SECRET_KEY||env.SUPABASE_SERVICE_ROLE_KEY;
  if(!env.SUPABASE_URL||!key)return {ok:false,status:503,data:null};
  const headers:Record<string,string>={apikey:key,"content-type":"application/json",accept:"application/json"};
  if(!key.startsWith("sb_secret_"))headers.authorization="Bearer "+key;
  const response=await fetch(new URL("/rest/v1/rpc/"+name,env.SUPABASE_URL),{method:"POST",headers,body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  const raw=await response.text();let data:unknown=null;try{data=raw?JSON.parse(raw):null;}catch{}
  return {ok:response.ok,status:response.status,data};
}
async function createWhopApproval(request: Request, env: WhopManagementEnv, accountId: string, owner: WhopOwnerContext): Promise<Response> {
  const input=await readObject(request);
  if(!input)return json({error:{code:"INVALID_BODY",message:"Send a JSON object no larger than 16 KB."}},400);
  const resolved=resolveApprovedAction(accountId,input.resource,input.action,input.resource_id,input.parameters??{});
  if(!resolved)return json({error:{code:"WHOP_ACTION_NOT_SUPPORTED",message:"This action or its parameters are not enabled for approval."}},422);
  const idempotencyKey=request.headers.get("idempotency-key")||"";
  if(!/^[A-Za-z0-9._:-]{8,200}$/.test(idempotencyKey))return json({error:{code:"IDEMPOTENCY_KEY_REQUIRED",message:"Provide an Idempotency-Key containing 8–200 safe characters."}},400);
  const canonical=canonicalJson(resolved.body??{});
  const parametersSha=await sha256(canonical);
  const payload={integration:"whop",resource:resolved.resource,resource_id:resolved.resourceId,action:resolved.action,parameters:resolved.body??{},parameters_sha256:parametersSha,idempotency_key:idempotencyKey,amount_minor:null,currency:null};
  const rpc=await callOwnerRpc(env,owner,{
    action_type:"whop."+resolved.resource+"."+resolved.action,
    title:"Review Whop "+resolved.action+" "+resolved.resource,
    summary:"Approve or reject this exact Whop request. The approved parameters are immutable and will be checked again before execution.",
    action_payload:payload,risk_level:"high",requested_channels:["in_app"],
    expires_at:new Date(Date.now()+30*60*1000).toISOString()
  });
  if(!rpc.ok)return json({error:{code:"WHOP_APPROVAL_CREATE_FAILED",message:"Could not create the owner approval. Check the Operations Centre database migration and try again.",provider_status:rpc.status}},rpc.status>=500?502:rpc.status);
  return json({data:{approval:rpc.data,resource:resolved.resource,action:resolved.action,resource_id:resolved.resourceId,parameters_sha256:parametersSha,expires_in_seconds:1800,execution_enabled:Boolean(env.SUPABASE_URL&&(env.SUPABASE_SECRET_KEY||env.SUPABASE_SERVICE_ROLE_KEY))}},201);
}
async function executeApprovedWhopAction(request: Request, env: WhopManagementEnv, accountId: string, owner: WhopOwnerContext): Promise<Response> {
  const input=await readObject(request);
  if(!input||typeof input.approval_id!=="string"||!/^[0-9a-f-]{36}$/i.test(input.approval_id))return json({error:{code:"INVALID_APPROVAL",message:"A valid approval_id and exact approved request are required."}},400);
  const resolved=resolveApprovedAction(accountId,input.resource,input.action,input.resource_id,input.parameters??{});
  if(!resolved)return json({error:{code:"WHOP_ACTION_NOT_SUPPORTED",message:"This action or its parameters are not enabled for execution."}},422);
  const idempotencyKey=request.headers.get("idempotency-key")||"";
  if(!/^[A-Za-z0-9._:-]{8,200}$/.test(idempotencyKey))return json({error:{code:"IDEMPOTENCY_KEY_REQUIRED",message:"Use the same Idempotency-Key that was included when requesting approval."}},400);
  const parametersSha=await sha256(canonicalJson(resolved.body??{}));
  const consumed=await callServiceRpc(env,"gigo_consume_whop_action_approval",{
    p_owner_id:owner.userId,p_approval_id:input.approval_id,p_resource:resolved.resource,p_resource_id:resolved.resourceId,
    p_action:resolved.action,p_parameters_sha256:parametersSha,p_idempotency_key:idempotencyKey,p_amount_minor:null,p_currency:null
  });
  if(!consumed.ok)return json({error:{code:"WHOP_APPROVAL_SERVICE_UNAVAILABLE",message:"GiGo could not verify and consume the approval. No Whop request was sent.",provider_status:consumed.status}},502);
  const consumedData=isRecord(consumed.data)?consumed.data:{};
  if(consumedData.consumed!==true)return json({error:{code:"WHOP_APPROVAL_NOT_CONSUMABLE",message:"The approval is missing, rejected, expired, mismatched or already used. Create a new approval.",reason:consumedData.reason??"not_consumable"}},409);
  const execution=isRecord(consumedData.execution)?consumedData.execution:{};
  const executionId=typeof execution.id==="string"?execution.id:"";
  if(!executionId)return json({error:{code:"WHOP_EXECUTION_LEDGER_INVALID",message:"Approval was consumed but the execution record was not returned. Do not retry; reconcile the Operations Centre record."}},202);
  let provider:Response;
  try {
    provider=await callWhop(env.WHOP_API_KEY!,resolved.path,resolved.method,resolved.body,idempotencyKey);
  } catch {
    await callServiceRpc(env,"gigo_finish_whop_action_execution",{p_owner_id:owner.userId,p_execution_id:executionId,p_status:"unknown",p_result_summary:"Provider request outcome is ambiguous after a network timeout. Reconcile in Whop before any retry.",p_failure_code:"PROVIDER_OUTCOME_UNKNOWN"}).catch(()=>undefined);
    return json({error:{code:"WHOP_OUTCOME_UNKNOWN",message:"Whop may have received this request. GiGo recorded an unknown outcome; do not retry until the Whop account is reconciled.",execution_id:executionId}},202);
  }
  const providerPayload=await provider.clone().json().catch(()=>null) as unknown;
  const providerRecord=isRecord(providerPayload)?providerPayload:{};
  const providerId=typeof providerRecord.id==="string"?providerRecord.id:typeof (providerRecord.data as Record<string,unknown>|undefined)?.id==="string"?(providerRecord.data as Record<string,unknown>).id as string:null;
  const finalStatus=provider.ok?"succeeded":provider.status>=500?"unknown":"failed";
  const finish=await callServiceRpc(env,"gigo_finish_whop_action_execution",{
    p_owner_id:owner.userId,p_execution_id:executionId,p_status:finalStatus,
    p_provider_reference:providerId,p_result_summary:provider.ok?"Whop accepted the approved action.":finalStatus==="unknown"?"Whop returned a server error; reconcile before retrying.":"Whop rejected the approved action.",
    p_failure_code:provider.ok?null:finalStatus==="unknown"?"PROVIDER_SERVER_ERROR":"PROVIDER_REJECTED"
  });
  if(!finish.ok)return json({error:{code:"WHOP_RECONCILIATION_REQUIRED",message:"The Whop response was received, but GiGo could not finalize its audit record. Do not retry; reconcile the provider and execution record.",execution_id:executionId,provider_status:provider.status}},202);
  if(finalStatus==="unknown")return json({error:{code:"WHOP_OUTCOME_UNKNOWN",message:"Whop returned a server error. The action is marked for reconciliation; do not retry blindly.",execution_id:executionId}},202);
  const safeResponse=await respond(provider);
  return new Response(safeResponse.body,{status:safeResponse.status,headers:safeResponse.headers});
}

export async function handleWhopManagementRequest(request: Request, env: WhopManagementEnv, url: URL, owner?: WhopOwnerContext): Promise<Response> {
  const apiKey = (env.WHOP_API_KEY ?? "").trim();
  const accountId = (env.WHOP_ACCOUNT_ID ?? "").trim();
  if (!apiKey) return json({ error: { code: "WHOP_API_KEY_NOT_CONFIGURED", message: "Add WHOP_API_KEY as a Cloudflare Worker secret." } }, 503);
  if (!/^biz_[A-Za-z0-9_-]{4,120}$/.test(accountId)) return json({ error: { code: "WHOP_ACCOUNT_ID_INVALID", message: "Configure the expected Whop business ID." } }, 503);

  if (url.pathname === "/api/v1/integrations/whop/verify") {
    if (request.method !== "GET") return json({ error: { code: "METHOD_NOT_ALLOWED", message: "Use GET for connection verification." } }, 405);
    try {
      const response = await callWhop(apiKey, `products?account_id=${encodeURIComponent(accountId)}&first=1`, "GET");
      if (!response.ok) return respond(response);
      return json({ data: { authenticated: true, account_id_matches: true, api_version_date: API_VERSION_DATE, capabilities: ["products", "plans", "memberships", "payments", "transfers_read", "withdrawals_read"], mutations_enabled: false, financial_actions_require_operations_approval: true } });
    } catch (error) {
      const failure = transportFailure(error);
      return json({ error: { code: failure.code, message: failure.category === "timeout" ? "Whop did not respond before the 12-second timeout." : failure.category === "redirect" ? "Whop redirected the API request unexpectedly." : failure.category === "tls" ? "A secure connection to Whop could not be established." : "The Worker could not establish a connection to Whop.", transport_error: failure.category, retryable: true } }, 502);
    }
  }

  const prefix = "/api/v1/integrations/whop/manage/";
  if (!url.pathname.startsWith(prefix)) return json({ error: { code: "NOT_FOUND", message: "Unknown Whop management route." } }, 404);
  const segments = url.pathname.slice(prefix.length).split("/").filter(Boolean);
  if (segments.length < 1 || segments.length > 3) return json({ error: { code: "INVALID_WHOP_ROUTE", message: "The requested Whop resource route is not supported." } }, 404);
  if (segments.length === 1 && segments[0] === "approvals" && request.method === "POST") {
    if (!owner) return json({error:{code:"WHOP_OWNER_CONTEXT_REQUIRED",message:"A verified owner session is required."}},401);
    return createWhopApproval(request,env,accountId,owner);
  }
  if (segments.length === 1 && segments[0] === "execute" && request.method === "POST") {
    if (!owner) return json({error:{code:"WHOP_OWNER_CONTEXT_REQUIRED",message:"A verified owner session is required."}},401);
    return executeApprovedWhopAction(request,env,accountId,owner);
  }
  // Read-only webhook diagnostics. Never return full event payloads or customer data.
  if (segments[0] === "webhooks" && request.method === "GET") {
    try {
      if (segments.length === 1) {
        const provider = await callWhop(apiKey, `webhooks?account_id=${encodeURIComponent(accountId)}&first=25`, "GET");
        if (!provider.ok) return respond(provider);
        const body: unknown = await provider.json();
        const rows = isRecord(body) && Array.isArray(body.data) ? body.data : [];
        const webhooks = rows.filter(isRecord).map((item) => ({
          id: typeof item.id === "string" ? item.id : null,
          resource_id: typeof item.resource_id === "string" ? item.resource_id : null,
          resource_matches_configured_account: item.resource_id === accountId,
          url: typeof item.url === "string" ? item.url : null,
          enabled: typeof item.enabled === "boolean" ? item.enabled : null,
          events: Array.isArray(item.events) ? item.events.filter((v): v is string => typeof v === "string") : [],
          api_version: typeof item.api_version === "string" ? item.api_version : null,
          api_version_date: typeof item.api_version_date === "string" ? item.api_version_date : null,
          failing_since: typeof item.failing_since === "string" ? item.failing_since : null,
          last_failure_at: typeof item.last_failure_at === "string" ? item.last_failure_at : null
        }));
        const pageInfo = isRecord(body) && isRecord(body.page_info) ? body.page_info : null;
        return json({ data: { webhooks, page_info: pageInfo } });
      }
      if (segments.length === 2 && /^hook_[A-Za-z0-9_-]{6,120}$/.test(segments[1])) {
        // The newer read version exposes webhook delivery-health and child-resource metadata.
        const provider = await callWhop(apiKey, `webhooks/${encodeURIComponent(segments[1])}`, "GET", undefined, undefined, "2026-12-08-3");
        if (!provider.ok) return respond(provider);
        const details = projectWhopWebhookDetails(await provider.json(), accountId);
        if (!details) return json({ error: { code: "WHOP_WEBHOOK_DETAILS_INVALID", message: "Whop returned an unexpected webhook detail response." } }, 502);
        return json({ data: { webhook: details } });
      }
      if (segments.length === 3 && segments[2] === "deliveries" && /^hook_[A-Za-z0-9_-]{6,120}$/.test(segments[1])) {
        const query = new URLSearchParams({ first: "25", events: "payment.succeeded" });
        const provider = await callWhop(apiKey, `webhooks/${encodeURIComponent(segments[1])}/deliveries?${query.toString()}`, "GET");
        if (!provider.ok) return respond(provider);
        const body: unknown = await provider.json();
        const rows = isRecord(body) && Array.isArray(body.data) ? body.data : [];
        const deliveries = rows.filter(isRecord).map((item) => {
          const payload = isRecord(item.request_body) ? item.request_body : {};
          const data = isRecord(payload.data) ? payload.data : {};
          const company = isRecord(data.company) ? data.company : {};
          const ids = [
            payload.account_id, payload.company_id, data.account_id, data.company_id, company.id
          ].filter((v): v is string => typeof v === "string" && v.length <= 200);
          const uniqueIds = Array.from(new Set(ids));
          return {
            event: typeof item.event === "string" ? item.event : null,
            sent_at: typeof item.sent_at === "string" ? item.sent_at : null,
            status: typeof item.status === "string" ? item.status : null,
            response_code: typeof item.response_code === "number" ? item.response_code : null,
            resource_id: typeof item.resource_id === "string" ? item.resource_id : null,
            payload_top_level_keys: Object.keys(payload).sort(),
            data_top_level_keys: Object.keys(data).sort(),
            account_id_candidates: uniqueIds,
            account_id_matches_configured_account: uniqueIds.length === 1 && uniqueIds[0] === accountId
          };
        });
        return json({ data: { webhook_id: segments[1], deliveries, page_info: isRecord(body) && isRecord(body.page_info) ? body.page_info : null } });
      }
      return json({ error: { code: "INVALID_WHOP_WEBHOOK_DIAGNOSTIC_ROUTE", message: "Use /webhooks, /webhooks/{id}, or /webhooks/{id}/deliveries." } }, 404);
    } catch {
      return json({ error: { code: "WHOP_WEBHOOK_DIAGNOSTICS_FAILED", message: "Could not retrieve Whop webhook diagnostics." } }, 502);
    }
  }

  const resource = segments[0];
  const config = RESOURCES[resource];
  if (!config) return json({ error: { code: "WHOP_RESOURCE_NOT_SUPPORTED", message: "This resource is not enabled in GiGo's Whop connector." } }, 404);

  const itemId = segments[1];
  const action = segments[2];
  if (itemId && !safeId(itemId)) return json({ error: { code: "INVALID_WHOP_RESOURCE_ID", message: "The Whop resource ID is invalid." } }, 400);

  const method = request.method.toUpperCase();
  if (method !== "GET") return json({ error: { code: "WHOP_MUTATIONS_TEMPORARILY_DISABLED", message: "Whop changes are temporarily disabled until GiGo durable approval, audit and reconciliation controls are implemented. Read-only account access remains available." } }, 423);
  let providerPath = config.path;
  if (itemId) providerPath += "/" + encodeURIComponent(itemId);
  if (action) {
    return json({ error: { code: "WHOP_ACTIONS_DISABLED", message: "Whop resource actions are disabled until durable approval, audit and reconciliation controls are implemented." } }, 423);
  }

  const query = new URLSearchParams();
  if (!itemId) {
    url.searchParams.forEach((value, key) => {
      if (QUERY_ALLOWLIST.has(key) && value.length <= 300) query.append(key, value);
    });
    query.set(config.accountParam, accountId);
    if (!query.has("first")) query.set("first", "25");
    providerPath += "?" + query.toString();
  }

  try {
    const response = await callWhop(apiKey, providerPath, "GET");
    return await respond(response);
  } catch {
    return json({ error: { code: "WHOP_API_UNAVAILABLE", message: "Whop did not respond. Retry using the same idempotency key." } }, 502);
  }
}
