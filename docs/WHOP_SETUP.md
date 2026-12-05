# Connect Whop to GiGo — read-only monitoring

GiGo already contains a signature-verified webhook receiver and an owner-only read-only sales report. Your Whop account is **not connected** until you complete the steps below and a signed event is verified.

## 1. Create a webhook in Whop

In your Whop business/developer dashboard, create a webhook that points to the exact endpoint shown in Analytics → Whop sales monitor:

`https://gigo-api.thegreatmind601.workers.dev/api/v1/webhooks/whop`

Subscribe only to:
- `payment.succeeded`
- `payment.failed`
- `refund.created`
- `dispute.created`

Copy the signing secret for this webhook. Never paste it into ChatGPT, GitHub source files or browser code.

## 2. Configure the Cloudflare Worker

In Cloudflare → Workers & Pages → `gigo-api` → Settings → Variables and Secrets, set:

| Name | Type | Value |
|---|---|---|
| `WHOP_WEBHOOK_SECRET` | Secret | Signing secret copied from this Whop webhook |
| `WHOP_OWNER_USER_ID` | Variable | Your GiGo owner UUID from Supabase Auth |
| `WHOP_ACCOUNT_ID` | Variable | Your Whop business ID beginning `biz_` |

Keep existing `SUPABASE_URL` and `SUPABASE_SECRET_KEY` configured. Do not create or add a Whop API key for this webhook-only integration. Save and deploy the Worker after changing settings.

## 3. Verify

Return to GiGo → Analytics. The Whop monitor should report that the webhook is configured. Send a supported signed test event from Whop if the dashboard offers that option, or use a test payment event. Then confirm the verified event appears in the report.

The receiver rejects invalid signatures, stale timestamps and events from a different Whop business. Duplicate event IDs are ignored. Only allow-listed sales facts are stored; raw webhook bodies and customer contact details are not saved.

## Permanent financial boundary

GiGo only observes signed payment, failure, refund and dispute events. It does not create checkout sessions, issue refunds, transfer funds, withdraw money, manage balances or operate Whop payouts. Whop retains payment and payout control. Observed amounts are not reconciled net proceeds, and GiGo does not yet calculate 50/50 partner shares.
