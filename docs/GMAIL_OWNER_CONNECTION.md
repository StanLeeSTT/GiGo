# GiGo Gmail owner connection — staged setup

## Current implementation boundary

This integration is owner-only and requests exactly:

`https://www.googleapis.com/auth/gmail.send`

It does not request inbox-reading, message-listing, contacts, profile or full-mailbox access. The only send endpoint currently implemented is an explicit connection test addressed to `thegreatmind601@gmail.com`. Campaign/outreach delivery remains disabled.

The refresh token is encrypted with AES-256-GCM in the Worker before it is stored in a service-role-only Supabase table. OAuth state is random, hashed at rest, expires after ten minutes, is consumed once, and uses PKCE S256. Gmail test sends reserve and finalize attempts through GiGo's shared provider-neutral quota (migration 0060), so they consume the same Africa/Lagos daily budget as every other provider. The rollout starts at 10 attempts/day, increases only through 15 and 20, and has a hard ceiling of 30. Rejected and uncertain attempts are not refunded.

## Production OAuth domain blocker — do not register a callback yet

The proposed `gigo.jo3.org` hostname came from DNSExit's free second-level-domain offer. It is a subdomain of `jo3.org`, not a separately registered top-private domain. Google's current OAuth brand-verification rules require verification of the top private domain (for a URL such as `sub.example.com`, Google requires ownership verification of `example.com`). Therefore, proving control of only `gigo.jo3.org` with a TXT record would not establish control of `jo3.org` and is not sufficient for production OAuth verification.

Do not create a Google OAuth client, register this callback, add Worker secrets, or attempt production verification using this hostname unless the owner can also demonstrate authorization to verify the top-private domain `jo3.org`. A DNSExit-issued subdomain must not be described as a domain the owner owns.

The current code temporarily pins the callback host to `gigo.jo3.org`; that pin must be changed to a newly selected and verified domain before production use. Do not substitute the shared `workers.dev` hostname: Google requires domains the app owner owns or is authorized to use.

The next prerequisite is a domain for which the owner can verify the top-private domain in Google Search Console. After that, update the app origin/callback configuration and the Pages proxy plan, then complete the public HTTPS homepage, privacy policy and terms requirements. The Pages domain PR remains draft and no DNS or Cloudflare changes have been made.

Official Google guidance:
- [Authorized domains and top-private-domain verification](https://developers.google.com/identity/verification/authentication-verification)
- [OAuth policy: only use domains you own](https://developers.google.com/identity/verification/authentication-policy-compliance)
- [Google Search Console domain verification](https://support.google.com/webmasters/answer/9008080)

Once an eligible domain is chosen, the redirect URI must match `GMAIL_REDIRECT_URI` exactly, including path and scheme. Do not create the client or add secrets until the domain, reviewed code and migration are ready.

## Required Cloudflare Worker secrets

Set these only in the Cloudflare Worker secret manager. Never commit them or paste them into chat:

- `GMAIL_CLIENT_ID` — Google OAuth Web client ID.
- `GMAIL_CLIENT_SECRET` — Google OAuth Web client secret.
- `GMAIL_REDIRECT_URI` — `https://gigo.jo3.org/api/v1/integrations/gmail/callback`.
- `GMAIL_APP_ORIGIN` — `https://gigo.jo3.org` once the app is live there.
- `GMAIL_TOKEN_ENCRYPTION_KEY` — a fresh random 32-byte key encoded as Base64.


Generate the encryption key locally with Node.js:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Do not use a password, reuse an AI key, or send the generated value to anyone. If the encryption key is lost, GiGo cannot decrypt the saved refresh token; reconnect Gmail after setting a new key.

## Google Cloud setup — only after deployment approval

1. Enable the Gmail API in the same Google Cloud project as the OAuth client.
2. In Google Auth Platform, keep the app External and add only `thegreatmind601@gmail.com` as a test user for the first test.
3. Keep Data Access limited to the Gmail send scope above. Do not add Gmail read, modify, compose, contacts, profile or openid scopes.
4. Create an OAuth client with application type **Web application**.
5. Add the exact redirect URI above to Authorized redirect URIs.
6. Save the Client ID and Client Secret as Cloudflare Worker secrets, not in GitHub or the browser.
7. Return to GiGo Settings and connect the account by selecting `thegreatmind601@gmail.com` in Google's account chooser.
8. Use GiGo's one-time test-send button. Inspect the received message and confirm the actual **From** address before using the manual identity-confirm button.

## Important Google Testing-mode limitation

Google states that an External OAuth app left in **Testing** issues refresh tokens that expire after seven days when it requests Gmail scopes such as `gmail.send`. The profile-only exception does not apply to this scope. Therefore, Testing mode is suitable for a short integration test, not a dependable long-running sender. Google also classifies `gmail.send` as a sensitive scope and may require OAuth verification for production distribution. Do not publish the app or submit verification until the privacy, support, homepage and consent details are complete.

Official references:
- [Google OAuth web-server flow and offline access](https://developers.google.com/identity/protocols/oauth2/web-server)
- [Google OAuth policy: use only domains you own or are authorized to use](https://developers.google.com/identity/protocols/oauth2/policies)
- [Google OAuth refresh-token expiration and Testing-mode limit](https://developers.google.com/identity/protocols/oauth2)
- [Gmail API send method and required scopes](https://developers.google.com/workspace/gmail/api/guides/sending)
- [Gmail API scope classifications](https://developers.google.com/workspace/gmail/api/auth/scopes)

## Safety and rollout gates

- Apply shared quota migration `0060_shared_outbound_quota.sql` first, then Gmail OAuth migration `0061_gmail_owner_oauth.sql`, only after reviewing and testing both migrations.
- Configure the secrets only after the Worker deployment contains the callback.
- No OAuth client has been created by this change.
- No Gmail authorization has been performed by this change.
- No refresh token, client secret or encryption key is stored in GitHub.
- The test message can only be sent to the configured owner address; there is no arbitrary-recipient endpoint.
- Each Gmail test consumes the global shared attempt budget. Initial rollout is 10 attempts per Africa/Lagos day; staged increases are 15 and 20, with an absolute hard ceiling of 30 across all providers.
- A successful Gmail API response means Gmail accepted the message; it does not prove inbox placement.
- The sender identity is not automatically read from Gmail because the integration deliberately does not request extra profile or metadata scopes. The owner must inspect the received test's actual From header and confirm it manually.
- Campaign sending remains disabled. A separate campaign worker, owner approval rechecks, consent/suppression checks, pause controls and exact-head CI are still required before any outreach send is enabled.
- Disconnect calls Google's token-revocation endpoint before deleting the encrypted connection.

## API routes added

- `POST /api/v1/integrations/gmail/connect` — owner-authenticated; creates one-time OAuth state and returns Google's authorization URL.
- `GET /api/v1/integrations/gmail/callback` — public OAuth callback; validates and consumes state before exchanging the authorization code.
- `GET /api/v1/integrations/gmail/status` — owner-authenticated; returns connection status without token material.
- `POST /api/v1/integrations/gmail/test-send` — owner-authenticated; sends one test only to the intended sender address.
- `POST /api/v1/integrations/gmail/identity-confirm` — records the owner's manual confirmation after the test message.
- `POST /api/v1/integrations/gmail/disconnect` — revokes Google's refresh token, then removes the encrypted connection.

This change does not deploy, apply migrations, create the Google OAuth client, or authorize the Gmail account.
