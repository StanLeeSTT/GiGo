export interface WhopManagementEnv {
  WHOP_API_KEY?: string;
  WHOP_ACCOUNT_ID?: string;
}

const API_BASE = "https://api.whop.com/api/v1";
const API_VERSION_DATE = "2026-12-04-2";
const CONFIRM_HEADER = "x-gigo-confirm-action";
const CONFIRM_VALUE = "I_CONFIRM_WHOP_CHANGE";
const QUERY_ALLOWLIST = new Set([
  "first", "last", "after", "before", "status", "statuses", "product_id",
  "product_ids", "variant_id", "variant_ids", "visibilities", "plan_types",
  "direction", "order", "created_after", "created_before", "query"
]);

type ResourceConfig = {
  path: string;
  accountParam: "account_id" | "company_id";
  collectionWrite?: boolean;
  itemWrite?: Array<"PATCH" | "DELETE">;
};

const RESOURCES: Record<string, ResourceConfig> = {
  products: { path: "products", accountParam: "account_id", collectionWrite: true, itemWrite: ["PATCH", "DELETE"] },
  plans: { path: "plans", accountParam: "company_id", collectionWrite: true, itemWrite: ["PATCH", "DELETE"] },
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
async function callWhop(apiKey: string, path: string, method: string, body?: Record<string, unknown>, key?: string): Promise<Response> {
  const headers = new Headers({
    authorization: `Bearer ${apiKey}`,
    accept: "application/json",
    "api-version-date": API_VERSION_DATE
  });
  if (body) headers.set("content-type", "application/json");
  if (key) headers.set("idempotency-key", key);
  return fetch(new URL(path, API_BASE + "/"), {
    method, headers, body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000), redirect: "error"
  });
}
async function respond(response: Response): Promise<Response> {
  let payload: unknown = null;
  try { payload = await response.json(); } catch { payload = null; }
  if (response.status === 204) return json({ data: { success: true } });
  if (!response.ok) {
    const record = isRecord(payload) ? payload : {};
    const error = isRecord(record.error) ? record.error : {};
    const message = typeof error.message === "string" ? error.message.slice(0, 240) : "Whop rejected the request. Check the API key permissions and request fields.";
    return json({ error: { code: "WHOP_API_REQUEST_FAILED", message, provider_status: response.status } }, response.status >= 500 ? 502 : response.status);
  }
  return json({ data: scrub(payload) }, response.status);
}
function confirmed(request: Request): boolean {
  return request.headers.get(CONFIRM_HEADER) === CONFIRM_VALUE;
}
function idempotencyKey(request: Request): string | null {
  const key = request.headers.get("idempotency-key") ?? "";
  return key.length >= 8 && key.length <= 255 && /^[A-Za-z0-9._:-]+$/.test(key) ? key : null;
}
async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 65536) return null;
    const value: unknown = JSON.parse(raw);
    return isRecord(value) ? value : null;
  } catch { return null; }
}

export async function handleWhopManagementRequest(request: Request, env: WhopManagementEnv, url: URL): Promise<Response> {
  const apiKey = env.WHOP_API_KEY ?? "";
  const accountId = env.WHOP_ACCOUNT_ID ?? "";
  if (!apiKey) return json({ error: { code: "WHOP_API_KEY_NOT_CONFIGURED", message: "Add WHOP_API_KEY as a Cloudflare Worker secret." } }, 503);
  if (!/^biz_[A-Za-z0-9_-]{4,120}$/.test(accountId)) return json({ error: { code: "WHOP_ACCOUNT_ID_INVALID", message: "Configure the expected Whop business ID." } }, 503);

  if (url.pathname === "/api/v1/integrations/whop/verify") {
    if (request.method !== "GET") return json({ error: { code: "METHOD_NOT_ALLOWED", message: "Use GET for connection verification." } }, 405);
    try {
      const response = await callWhop(apiKey, `products?account_id=${encodeURIComponent(accountId)}&first=1`, "GET");
      if (!response.ok) return respond(response);
      return json({ data: { authenticated: true, account_id_matches: true, api_version_date: API_VERSION_DATE, capabilities: ["products", "plans", "memberships", "payments", "transfers_read", "withdrawals_read"], mutations_enabled: false, financial_actions_require_operations_approval: true } });
    } catch {
      return json({ error: { code: "WHOP_API_UNAVAILABLE", message: "Could not reach Whop. Check connectivity and retry." } }, 502);
    }
  }

  const prefix = "/api/v1/integrations/whop/manage/";
  if (!url.pathname.startsWith(prefix)) return json({ error: { code: "NOT_FOUND", message: "Unknown Whop management route." } }, 404);
  const segments = url.pathname.slice(prefix.length).split("/").filter(Boolean);
  if (segments.length < 1 || segments.length > 3) return json({ error: { code: "INVALID_WHOP_ROUTE", message: "The requested Whop resource route is not supported." } }, 404);
  const resource = segments[0];
  const config = RESOURCES[resource];
  if (!config) return json({ error: { code: "WHOP_RESOURCE_NOT_SUPPORTED", message: "This resource is not enabled in GiGo's Whop connector." } }, 404);

  const itemId = segments[1];
  const action = segments[2];
  if (itemId && !safeId(itemId)) return json({ error: { code: "INVALID_WHOP_RESOURCE_ID", message: "The Whop resource ID is invalid." } }, 400);

  const method = request.method.toUpperCase();
  if (method !== "GET") return json({ error: { code: "WHOP_MUTATIONS_TEMPORARILY_DISABLED", message: "Whop changes are temporarily disabled until GiGo durable approval, audit and reconciliation controls are implemented. Read-only account access remains available." } }, 423);
  const financialActions = new Set(["refund", "capture", "void", "retry"]);
  if (resource === "payments" && method !== "GET") {
    if (!itemId || !action || !financialActions.has(action) || method !== "POST") {
      return json({ error: { code: "WHOP_PAYMENT_ACTION_NOT_SUPPORTED", message: "Only documented payment actions can be requested." } }, 405);
    }
  }
  if (action && resource !== "memberships" && !(resource === "payments" && financialActions.has(action))) {
    return json({ error: { code: "WHOP_ACTION_NOT_SUPPORTED", message: "This action is not supported for this resource." } }, 404);
  }

  let providerPath = config.path;
  if (itemId) providerPath += "/" + encodeURIComponent(itemId);
  if (action) {
    const allowedMembershipActions = new Set(["cancel", "extend", "pause", "reactivate", "resume", "resync-access", "apply-promo-code", "assign-affiliate", "transfer"]);
    if (resource === "memberships" && !allowedMembershipActions.has(action)) return json({ error: { code: "WHOP_ACTION_NOT_SUPPORTED", message: "This membership action is not supported." } }, 404);
    providerPath += "/" + action;
  }

  const isRead = method === "GET";
  const isCreate = method === "POST" && !itemId && Boolean(config.collectionWrite);
  const isItemWrite = Boolean(itemId && !action && config.itemWrite?.includes(method as "PATCH" | "DELETE"));
  const isMembershipAction = resource === "memberships" && Boolean(itemId && action && method === "POST");
  const isPaymentAction = resource === "payments" && Boolean(itemId && action && method === "POST" && financialActions.has(action));
  if (!isRead) {
    return json({ error: { code: "WHOP_METHOD_NOT_SUPPORTED", message: "This HTTP method is not enabled for the selected Whop resource." } }, 405);
  }

  let body: Record<string, unknown> | undefined;
  if (method !== "GET" && method !== "DELETE") {
    const parsed = await readBody(request);
    if (!parsed) return json({ error: { code: "INVALID_WHOP_BODY", message: "Send a JSON object no larger than 64 KB." } }, 400);
    body = { ...parsed };
    delete body.confirm;
    if (isCreate && (resource === "products" || resource === "plans")) body[config.accountParam] = accountId;
  }

  if (!isRead) {
    if (!confirmed(request)) return json({ error: { code: "WHOP_CHANGE_CONFIRMATION_REQUIRED", message: `Repeat the action with ${CONFIRM_HEADER}: ${CONFIRM_VALUE} after reviewing the change.` } }, 428);
    const key = idempotencyKey(request);
    if (!key) return json({ error: { code: "IDEMPOTENCY_KEY_REQUIRED", message: "Supply an Idempotency-Key header (8–255 safe characters) before changing Whop data." } }, 400);
  }

  const query = new URLSearchParams();
  if (isRead && !itemId) {
    url.searchParams.forEach((value, key) => {
      if (QUERY_ALLOWLIST.has(key) && value.length <= 300) query.append(key, value);
    });
    query.set(config.accountParam, accountId);
    if (!query.has("first")) query.set("first", "25");
    providerPath += "?" + query.toString();
  }

  try {
    const response = await callWhop(apiKey, providerPath, method, body, isRead ? undefined : idempotencyKey(request) ?? undefined);
    return await respond(response);
  } catch {
    return json({ error: { code: "WHOP_API_UNAVAILABLE", message: "Whop did not respond. Retry using the same idempotency key." } }, 502);
  }
}
