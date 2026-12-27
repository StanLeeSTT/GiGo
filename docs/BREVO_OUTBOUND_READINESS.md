# Brevo integration readiness

## Current state

- GiGo has an inactive Brevo adapter for the Brevo transactional SMTP endpoint `POST /v3/smtp/email`.
- The adapter is intentionally not registered in `OUTBOUND_PROVIDER_ADAPTERS`; the configured `BREVO_API_KEY` cannot activate it.
- The current Brevo key was deliberately restricted to Transactional email. It is suitable only for the adapter's narrow transactional API use, not for GiGo partnership campaigns.
- No Brevo request or email has been sent by GiGo. No production Worker deployment, database migration or sender activation has occurred.
- A Cloudflare PR preview may be created automatically by repository integration; it is not the production Worker.
- Proposed Reply-To destination: `thegreatmind601@gmail.com`. This is a proposal only; it is not configured in Brevo or the Worker and must not be used until the owner reviews the implementation and explicitly approves activation.

## Important distinction: transactional mail vs partnership outreach

Brevo defines transactional email as automated, non-promotional mail triggered by a user action (for example, account or order notifications). GiGo's cold or prospective partnership messages are marketing/relationship outreach, not transactional notifications. They must not be routed through `/v3/smtp/email` by changing their purpose label.

Brevo's Marketing API uses separate campaign and contact operations, including:

- `POST /v3/emailCampaigns` to create an email campaign (created as a draft by default).
- `POST /v3/contacts` to create a contact or add it to a list.

A future GiGo campaign integration must use the appropriate Marketing API workflow and enforce contact eligibility, consent/lawful basis, suppression, unsubscribe, bounce/complaint handling and owner approval. A public email address alone is not evidence of consent. No contact should be silently imported merely to bypass a marketing-contact requirement.

## API key boundary

Keep the existing `BREVO_API_KEY` unchanged and restricted to Transactional email only.

If the owner later approves building the Marketing API integration, create a separate key with only the minimum Marketing/Email Campaign and Contacts resources required by the reviewed implementation. Do not grant account administration, SMTP/transactional, SMS, CRM, automation or unrelated permissions unless a documented feature specifically requires them. Store the new key only as a Cloudflare Worker secret (for example, `BREVO_MARKETING_API_KEY`); never paste it into chat, GitHub, source code or browser storage.

Do not create this second key yet. The marketing workflow, permissions, contact eligibility rules and worker must be reviewed first.

## Shared GiGo send quota

The agreed policy is one global GiGo outbound-attempt budget across providers, not 30 per provider:

- Initial rollout: 10 attempts per Africa/Lagos calendar day.
- Then increase deliberately to 15, then 20, then 30 only after reviewing bounce, complaint, unsubscribe and delivery outcomes.
- Absolute application hard ceiling: 30 attempts per Africa/Lagos day.
- Every actual provider attempt counts, including confirmed failures and uncertain outcomes. An uncertain request must not be automatically retried.
- The same budget must be shared by all enabled providers. Gmail test sends must also consume the shared budget if Gmail is ever activated.

PR #80 currently contains a Gmail-only 10/day reservation table and RPC. It is not a shared provider quota and is not active because the PR is unmerged and its migration is unapplied. Do not treat it as the final quota design.

The existing outreach claim RPC only leases eligible messages; it does not call a provider or reserve a global daily send attempt. A future durable worker must reserve the shared attempt immediately before each external provider request, after rechecking campaign approval, recipient eligibility and suppressions. A claim/lease alone must never consume the send budget.

## Activation blockers

1. Implement and test the durable provider worker and global shared quota reservation; keep the default rollout at 10 and hard ceiling at 30.
2. Implement the correct Brevo Marketing API adapter separately from the transactional adapter.
3. Add verified sender/reply destination handling. The DNSExit subdomain sender does not itself provide an inbox. The proposed Reply-To is `thegreatmind601@gmail.com`, but it must remain unconfigured until owner review and explicit activation approval.
4. Implement signed webhook verification, event deduplication, suppression updates and reconciliation for ambiguous delivery outcomes.
5. Add owner global pause, campaign pause, dry-run, audit and explicit per-campaign approval rechecks.
6. Run exact-head CI and security review before merge. No sender activation merely because an API key exists.

## Official Brevo API references

- Transactional email definition and endpoint: https://developers.brevo.com/docs/send-a-transactional-email
- Create a marketing email campaign: https://developers.brevo.com/reference/create-email-campaign
- Manage contacts: https://developers.brevo.com/docs/synchronise-contact-lists
- Create a contact: https://developers.brevo.com/reference/create-contact
- API key authentication and secret handling: https://developers.brevo.com/docs/api-key-authentication
