# GiGo shared outbound quota

## Policy

GiGo uses one provider-neutral daily budget for every outbound provider: Gmail, Brevo and Resend all consume the same owner budget.

- Default: 10 attempts per Africa/Lagos calendar day.
- Deliberate increases: 10 -> 15 -> 20 -> 30.
- Hard application ceiling: 30 attempts per Africa/Lagos day.
- New policy rows default to globally paused. A sender cannot reserve an attempt until the owner explicitly unpauses the global policy.
- A reduction may be made at any time. An increase must advance exactly one stage.
- Each provider attempt counts, including confirmed rejection and uncertain network/server outcomes. No automatic refund is made.

## Reservation boundary

The outbox claim/lease RPC only claims work. It must not reserve quota. The durable worker must:

1. Claim an eligible outbox row using the existing service-only claim RPC.
2. Re-check owner/global pause, campaign pause and approval, recipient eligibility and lawful basis, suppressions, unsubscribe/bounce/complaint state, sender/reply-to, content/signature and schedule immediately before provider I/O.
3. Call `gigo_reserve_outbound_attempt(owner_id, provider)` immediately before the external provider request.
4. Only after reservation succeeds, make exactly one provider request.
5. Record the provider result using `gigo_record_outbound_attempt_result`: `accepted`, `rejected` or `unknown`.
6. Never retry an `unknown` result automatically. A later deliberate retry is a new provider attempt and consumes another quota unit.

A process crash after reservation still consumes the attempt. This is intentional: the provider may have received the request even if GiGo did not receive a response.

## Security boundary

- Reservation and finalization RPCs are service-role-only.
- Owner policy changes require an authenticated owner session and accept only the staged values.
- The quota is shared across providers, not 30 per provider.
- The migration does not activate a sender, register an adapter, create an API key, send an email or change production configuration.
- Draft PR #80 currently uses a separate Gmail-only 10/day reservation and its migration also uses version 0060. Before that PR can merge, its Gmail migration must be renumbered to 0061 and its sender/test-send code must call this shared reservation instead of the Gmail-only RPC. Do not allow a sender to bypass the global budget.
- The Brevo transactional adapter merged in PR #81 remains unregistered. Partnership outreach must use a separately reviewed Marketing API path, not the transactional endpoint.

## Activation blockers

This migration is a quota primitive, not a complete sending system. Before activation, implement the durable worker, provider-specific marketing/transactional separation, consent and contact eligibility, suppression lifecycle, signed webhooks, event deduplication, reconciliation, campaign approval rechecks, global and campaign pause, audit UI, dry-run and owner-approved sender configuration.

## Database security model

The public owner-policy RPC is a `SECURITY INVOKER` wrapper. It delegates writes to a narrowly scoped, owner-checked `SECURITY DEFINER` helper in the non-exposed `private` schema; authenticated users have read-only table access and cannot bypass the staged ramp with direct table writes. Reservation and result RPCs also use `SECURITY INVOKER`; only `service_role` can execute them, with narrowly granted table privileges. No public `SECURITY DEFINER` RPC is introduced.
