export interface IntegrationReadinessEnv {
  SUPABASE_SECRET_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  ALLOWED_ORIGINS?: string;
  GITHUB_COLLECTION_DISPATCH_TOKEN?: string;
  MAXUN_BASE_URL?: string;
  MAXUN_API_KEY?: string;
  WHOP_API_KEY?: string;
  WHOP_WEBHOOK_SECRET?: string;
  WHOP_OWNER_USER_ID?: string;
  WHOP_ACCOUNT_ID?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  BREVO_API_KEY?: string;
  BREVO_SENDER_EMAIL?: string;
}

/**
 * Reports safe configuration presence only. It never reads or returns secret
 * values and deliberately does not equate configured credentials with a
 * successful provider, webhook, scheduler or delivery verification.
 */
export function buildIntegrationReadiness(env: IntegrationReadinessEnv, aiProviderPoolConfigured: boolean) {
  const hasServerDatabaseCredential = Boolean(env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY);
  const ownerIdValid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test((env.WHOP_OWNER_USER_ID ?? "").trim());
  const accountIdValid = /^biz_[A-Za-z0-9_-]{4,120}$/.test((env.WHOP_ACCOUNT_ID ?? "").trim());
  const trustedOriginConfigured = (env.ALLOWED_ORIGINS ?? "").split(",").some(value => {
    try { const url = new URL(value.trim()); return url.protocol === "https:" && !url.username && !url.password; }
    catch { return false; }
  });
  const whopManagementConfigured = Boolean((env.WHOP_API_KEY ?? "").trim()) && ownerIdValid && accountIdValid;
  const whopWebhookConfigured = Boolean((env.WHOP_WEBHOOK_SECRET ?? "").trim()) && ownerIdValid && accountIdValid;
  const telegramConfigured = Boolean((env.TELEGRAM_BOT_TOKEN ?? "").trim()) && Boolean((env.TELEGRAM_WEBHOOK_SECRET ?? "").trim()) && hasServerDatabaseCredential && trustedOriginConfigured;
  const brevoConfigured = Boolean((env.BREVO_API_KEY ?? "").trim());
  const brevoSenderConfigured = Boolean((env.BREVO_SENDER_EMAIL ?? "").trim());

  return {
    generated_at: new Date().toISOString(),
    configuration_only: true,
    integrations: [
      { id: "ai_provider_pool", label: "AI provider pool", status: aiProviderPoolConfigured ? "configured" : "not_configured", verification: "not_checked", detail: "Provider credentials/model configuration are present; successful model and tool-call health still require runtime verification." },
      { id: "scheduler", label: "Durable scheduler", status: hasServerDatabaseCredential ? "credentials_present" : "not_configured", verification: "runtime_unverified", detail: "A server-side database credential is only a prerequisite. Verify Cron, heartbeat and persisted job outcomes in Operations Centre." },
      { id: "whop_management", label: "Whop management API", status: whopManagementConfigured ? "configured" : "incomplete", verification: "not_checked", detail: "Configuration presence only. Run the owner-scoped Whop API verification before treating management operations as ready." },
      { id: "whop_webhooks", label: "Whop webhook receiver", status: whopWebhookConfigured ? "configured" : "incomplete", verification: "delivery_unverified", detail: "Signing secret and account binding presence only. A successful signed delivery from Whop is still required." },
      { id: "telegram", label: "Private Telegram assistant", status: telegramConfigured ? "configured" : "incomplete", verification: "pairing_and_delivery_unverified", detail: "Bot credentials, server database access and trusted HTTPS origin are present; pairing and webhook delivery must be checked in Settings." },
      { id: "brevo_account", label: "Brevo transactional account", status: brevoConfigured ? "credentials_present" : "not_configured", verification: "not_checked", detail: brevoSenderConfigured ? "Read-only account and sender verification is available; email sending remains disabled." : "Add BREVO_API_KEY and BREVO_SENDER_EMAIL as Worker secrets/variables, then run the read-only verification. No messages are sent." },
      { id: "maxun", label: "Maxun collection", status: env.MAXUN_API_KEY && env.MAXUN_BASE_URL ? "credentials_present" : "not_configured", verification: "not_checked", detail: "Credential presence only; provider health, permissions and quota still require verification." },
      { id: "collection_dispatch", label: "Collection batch runner", status: env.GITHUB_COLLECTION_DISPATCH_TOKEN ? "credentials_present" : "not_configured", verification: "workflow_unverified", detail: "Dispatch credential presence only; the trusted GitHub workflow and registered adapters must be verified separately." },
      { id: "browser_voice", label: "Browser voice", status: "browser_dependent", verification: "client_capability", detail: "Uses browser speech recognition and synthesis while the Assistant page is open; no background calling." },
      { id: "outbound_delivery", label: "Outbound messages and publishing", status: "disabled", verification: "not_available", detail: "No active outbound sender or public publishing capability is enabled." },
      { id: "financial_execution", label: "Financial execution", status: "hard_denied", verification: "permanent_policy", detail: "Payments, transfers, refunds, purchases and investment execution remain prohibited." }
    ]
  };
}
