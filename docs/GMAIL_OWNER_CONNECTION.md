# GiGo Gmail owner connection — staged setup

## Current implementation boundary

This integration is owner-only and requests exactly:

`https://www.googleapis.com/auth/gmail.send`

It does not request inbox-reading, message-listing, contacts, profile or full-mailbox access. The only send endpoint currently implemented is an explicit connection test addressed to `thegreatmind601@gmail.com`. Campaign/outreach delivery remains disabled.

The refresh token is encrypted with AES-256-GCM in the Worker before it is stored in a service-role-only Supabase table. OAuth state is random, hashed at rest, expires after ten minutes, is consumed once, and uses PKCE S256. The daily reservation function is atomic and hard-caps all test/send attempts at ten per Africa/Lagos calendar day. Reserved attempts are not automatically refunded.

## Exact Google OAuth redirect URI

Google policy requires OAuth redirect URIs to use domains the app owner owns or is authorized to use. Do **not** use the shared `workers.dev` hostname as GiGo's production OAuth callback. The intended callback is on the DNSExit-assigned GiGo subdomain; control of that hostname must be verified before use:

`https://gigo.jo3.org/api/v1/integrations/gmail/callback`

This callback must not be registered or used until `gigo.jo3.org` is verified as a domain you control, its HTTPS site is live, and the separate Cloudflare Pages/API proxy has passed its security review. The current domain PR is still draft and has not been deployed. The Worker code now rejects any callback host other than `gigo.jo3.org`.

The URI must match `GMAIL_REDIRECT_URI` exactly, including path and scheme. Do not create the client or add secrets until the reviewed code, domain and migration are ready.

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

- Apply migration `0060_gmail_owner_oauth.sql` only after reviewing and testing this branch.
- Configure the secrets only after the Worker deployment contains the callback.
- No OAuth client has been created by this change.
- No Gmail authorization has been performed by this change.
- No refresh token, client secret or encryption key is stored in GitHub.
- The test message can only be sent to the configured owner address; there is no arbitrary-recipient endpoint.
- The daily cap is ten attempts per Nigeria local calendar day and includes test messages.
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
