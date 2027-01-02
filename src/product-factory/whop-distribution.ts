export type WhopDistributionRecord = {
  id: string;
  status: string;
  whop_account_id: string;
  whop_experience_id?: string | null;
  whop_course_id?: string | null;
  whop_product_id?: string | null;
  whop_variant_id?: string | null;
  checkout_url?: string | null;
  price_amount: number;
  price_currency: string;
  course_published_at?: string | null;
  published_at?: string | null;
};

export type WhopCourseSummary = {
  title: string;
  subtitle?: string | null;
  promised_outcome?: string | null;
};

export type WhopDistributionStage =
  | { stage: "create_product"; resource: "products"; action: "create"; resource_id: null; parameters: Record<string, unknown>; idempotency_key: string }
  | { stage: "create_variant"; resource: "plans"; action: "create"; resource_id: null; parameters: Record<string, unknown>; idempotency_key: string }
  | { stage: "create_checkout"; resource: "plans"; action: "create_checkout"; resource_id: string; parameters: Record<string, unknown>; idempotency_key: string }
  | { stage: "publish_course"; resource: "courses"; action: "update"; resource_id: string; parameters: Record<string, unknown>; idempotency_key: string }
  | { stage: "publish_product"; resource: "products"; action: "update"; resource_id: string; parameters: Record<string, unknown>; idempotency_key: string };

const safeWhopId = (value: unknown, prefix: string): value is string =>
  typeof value === "string" && new RegExp("^" + prefix + "_[A-Za-z0-9_-]{4,120}$").test(value);

/**
 * Return exactly one next action. Each action must be separately approved and
 * executed through the durable Whop approval ledger; this helper never calls Whop.
 */
export function buildNextWhopDistributionStage(
  distribution: WhopDistributionRecord,
  course: WhopCourseSummary
): WhopDistributionStage | { stage: "complete" } {
  if (!safeWhopId(distribution.whop_account_id, "biz")) throw new Error("WHOP_ACCOUNT_INVALID");
  if (!distribution.id || !/^[0-9a-f-]{36}$/i.test(distribution.id)) throw new Error("DISTRIBUTION_ID_INVALID");
  if (!course.title?.trim() || course.title.length > 200) throw new Error("COURSE_TITLE_INVALID");
  if (!Number.isFinite(distribution.price_amount) || distribution.price_amount <= 0 || distribution.price_amount > 1000000) throw new Error("COURSE_PRICE_INVALID");
  if (!/^[A-Z]{3}$/.test(distribution.price_currency)) throw new Error("COURSE_CURRENCY_INVALID");
  if (!safeWhopId(distribution.whop_experience_id, "exp")) throw new Error("WHOP_EXPERIENCE_ID_INVALID");
  if (!safeWhopId(distribution.whop_course_id, "cors")) throw new Error("WHOP_COURSE_ID_INVALID");

  const key = (stage: string) => "course-dist:" + distribution.id + ":" + stage;
  if (!distribution.whop_product_id) {
    return {
      stage: "create_product", resource: "products", action: "create", resource_id: null,
      parameters: {
        title: course.title.trim(),
        description: (course.promised_outcome || course.subtitle || "A guided creator course").slice(0, 1000),
        visibility: "hidden",
        experience_ids: [distribution.whop_experience_id]
      },
      idempotency_key: key("product")
    };
  }
  if (!safeWhopId(distribution.whop_product_id, "prod")) throw new Error("WHOP_PRODUCT_ID_INVALID");
  if (!distribution.whop_variant_id) {
    return {
      stage: "create_variant", resource: "plans", action: "create", resource_id: null,
      parameters: {
        product_id: distribution.whop_product_id,
        title: "One-time course access",
        initial_price: distribution.price_amount,
        currency: distribution.price_currency.toLowerCase(),
        billing_type: "one_time",
        visibility: "hidden"
      },
      idempotency_key: key("variant")
    };
  }
  if (!safeWhopId(distribution.whop_variant_id, "plan")) throw new Error("WHOP_VARIANT_ID_INVALID");
  if (!distribution.checkout_url) {
    return {
      stage: "create_checkout", resource: "plans", action: "create_checkout", resource_id: distribution.whop_variant_id,
      parameters: {},
      idempotency_key: key("checkout")
    };
  }
  if (!distribution.course_published_at) {
    return {
      stage: "publish_course", resource: "courses", action: "update", resource_id: distribution.whop_course_id,
      parameters: { visibility: "visible" },
      idempotency_key: key("publish-course")
    };
  }
  if (!distribution.published_at) {
    return {
      stage: "publish_product", resource: "products", action: "update", resource_id: distribution.whop_product_id,
      parameters: { visibility: "visible" },
      idempotency_key: key("publish-product")
    };
  }
  return { stage: "complete" };
}

export function extractWhopProductId(payload: unknown): string | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const row = payload as Record<string, unknown>;
  const data = row.data && typeof row.data === "object" && !Array.isArray(row.data)
    ? row.data as Record<string, unknown> : row;
  return safeWhopId(data.id, "prod") ? data.id : null;
}

export function extractWhopVariantId(payload: unknown): string | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const row = payload as Record<string, unknown>;
  const data = row.data && typeof row.data === "object" && !Array.isArray(row.data)
    ? row.data as Record<string, unknown> : row;
  return safeWhopId(data.id, "plan") ? data.id : null;
}

export function extractWhopCheckoutUrl(payload: unknown): string | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const row = payload as Record<string, unknown>;
  const data = row.data && typeof row.data === "object" && !Array.isArray(row.data)
    ? row.data as Record<string, unknown> : row;
  const candidate = data.purchase_url ?? data.url;
  if (typeof candidate !== "string") return null;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" && (url.hostname === "whop.com" || url.hostname.endsWith(".whop.com")) ? url.toString() : null;
  } catch { return null; }
}


/**
 * Determine whether a saved approval pointer can be safely cleared so the
 * owner can request a fresh approval. Approved actions must execute; pending
 * approvals remain untouched until rejected, cancelled or expired.
 */
export function getWhopApprovalRecoveryState(
  status: unknown,
  expiresAt: unknown,
  now = Date.now()
): "recoverable" | "pending" | "approved" | "unrecoverable" {
  if (status === "approved") return "approved";
  if (status === "rejected" || status === "expired" || status === "cancelled") return "recoverable";
  if (status === "pending") {
    if (typeof expiresAt === "string") {
      const expiry = Date.parse(expiresAt);
      if (Number.isFinite(expiry) && expiry <= now) return "recoverable";
    }
    return "pending";
  }
  return "unrecoverable";
}
