# GiGo shared outbound quota

## Policy

GiGo uses one provider-neutral daily budget for every outbound provider: Gmail, Brevo and Resend all consume the same owner budget.

- Default: 10 recipient delivery attempts per Africa/Lagos calendar day.
- Deliberate increases: 10 -> 15 -> 20 -> 30.
- Hard application ceiling: 30 recipient delivery attempts per Africa/Lagos day.
- New policy rows default to globally paused. A sender cannot reserve an attempt until the owner explicitly unpauses the global policy.
- A reduction may be made at any time. An increase must advance exactly one stage.
- Each recipient delivery attempt counts, including confirmed rejection and uncertain network/server outcomes. No automatic refund is made.

## Recipient-aware reservation boundary

Quota is measured in recipients, not provider HTTP requests. This distinction is essential for batch campaign APIs: one Brevo `sendNow` call can dispatch to many contacts.

1. Claim eligible outbox rows. Claiming or leasing an outbox message does not consume the quota.
2. Re-check owner/global pause, campaign pause and approval, recipient eligibility and documented lawful basis/consent, suppressions, unsubscribe/bounce/complaint state, sender/reply-to, content/signature and schedule immediately before provider I/O.
3. Freeze the exact recipient set for the send. Do not use a mutable or unbounded list whose membership could change between quota reservation and provider dispatch.
4. Call `gigo_reserve_outbound_attempt(owner_id, provider, recipient_count)` immediately before the provider send request to reserve the exact number of eligible recipients in that frozen batch. Gmail's existing two-argument call remains a one-recipient wrapper.
5. The reservation is all-or-nothing. A batch that exceeds the remaining budget is rejected in full; no partial reservation is made.
6. Only after reservation succeeds, make exactly one provider request.
7. Record the provider result using `gigo_record_outbound_attempt_result`: `accepted`, `rejected` or `unknown`.
8. Never retry an `unknown` result automatically. A later deliberate retry is a new provider attempt and consumes quota for every recipient again.

A process crash after reservation still consumes the reserved recipient count. This is intentional: the provider may have received the request even if GiGo did not receive a response.

## Marketing-provider requirements

- Partnership/marketing messages must use the provider's Marketing API, never a transactional endpoint disguised by changing the purpose label.
- Brevo campaigns target registered contact lists/segments. GiGo must create a frozen, approved recipient batch and count only eligible, non-blacklisted, non-unsubscribed contacts before reserving. The recipient list must not be mutable between reservation and dispatch.
- A public email address or presence in a provider contact list is not proof of consent or another lawful basis. Persist the evidence and eligibility decision in GiGo before adding/sending a contact.
- If the provider cannot guarantee the exact frozen recipient set at send time, do not dispatch the batch. Use a provider workflow that supports a stable recipient snapshot or send one recipient per operation with an individually verified eligibility record.

## Security boundary

- Reservation and finalization RPCs are service-role-only.
- Owner policy changes require an authenticated owner session and accept only the staged values.
- The quota is shared across providers, not 30 per provider.
- The migration does not activate a sender, register an adapter, create an API key, send an email or change production configuration.
- Gmail PR #80 uses the backward-compatible two-argument single-recipient reservation. Any batch marketing sender must use the three-argument form with the exact recipient count.
- The Brevo transactional adapter merged in PR #81 remains unregistered. Partnership outreach requires a separate compliant Marketing API path, not the transactional endpoint.

## Activation blockers

This migration is a quota primitive, not a complete sending system. Before activation, implement the durable worker, provider-specific marketing/transactional separation, consent and contact eligibility, suppression lifecycle, signed webhooks, event deduplication, reconciliation, campaign approval rechecks, global and campaign pause, audit UI, dry-run and owner-approved sender configuration.


## Brevo contact-source restriction

Brevo's anti-spam guidance requires expected, authorized recipients and explicit opt-in for marketing communications. Brevo explicitly prohibits importing contacts scraped from websites or social networks, guessed email addresses, and purchased/rented/shared lists. A publicly visible email address or a Brevo contact record is not enough to make a prospect eligible.

For GiGo's creator/partner discovery workflow, do not import publicly researched or scraped prospect addresses into Brevo and do not send campaigns to them. Only use Brevo Marketing for contacts with a source and permission basis that Brevo accepts, with verifiable evidence recorded in GiGo. If the intended workflow remains cold outreach to publicly discovered prospects, keep the Brevo marketing sender disabled and choose a compliant channel/provider before implementation.

Official references:
- [Brevo anti-spam policy](https://help.brevo.com/hc/en-us/articles/209405205-What-is-the-anti-spam-policy-of-Brevo)
- [Brevo guidance on legitimate contact databases and prohibited scraped contacts](https://help.brevo.com/hc/en-us/articles/213405965-Build-a-legitimate-contacts-database-for-optimal-deliverability-and-compliance)
- [Brevo marketing vs transactional email](https://help.brevo.com/hc/en-us/articles/360021196220-What-are-the-differences-between-marketing-transactional-and-automation-emails)
