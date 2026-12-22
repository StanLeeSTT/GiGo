# Connect GiGo to gigo.jo3.org with Cloudflare Pages

This setup keeps the existing Cloudflare Worker API and Supabase project. Cloudflare Pages serves the existing `public/` directory; a narrowly scoped Pages Function forwards only `/api/*` requests to the fixed production Worker origin.

## Architecture

- Frontend: this repository's `public/` directory.
- Pages build output directory: `public`.
- Pages build command: `exit 0`.
- Pages Functions source: repository-root `functions/` directory.
- API origin: `https://gigo-api.thegreatmind601.workers.dev`.
- Public app origin after activation: `https://gigo.jo3.org`.
- Existing Supabase project and Gmail sender remain unchanged.

The `public/_routes.json` file limits Function invocation to `/api/*`; ordinary static assets continue to be served directly by Pages.

Cloudflare Pages static asset requests are free and unlimited, but Pages Function requests count against the Workers Free shared daily request allowance (100,000 requests/day). The API bridge therefore uses metered Function requests in addition to the existing Worker API traffic; keep an eye on the shared Workers usage dashboard. The route filter is important because it keeps images, CSS, JavaScript, and HTML out of the Function path.


## GitHub / Cloudflare Pages project setup

After this branch is reviewed, merged, and the Pages code is ready:

1. In Cloudflare, open **Workers & Pages** and create a Pages project connected to `StanLeeSTT/GiGo`.
2. Set production branch to `main`.
3. Set build command to `exit 0`.
4. Set build output directory to `public`.
5. Do not add environment secrets or a second copy of the frontend.
6. Wait for the first successful production deployment and record the exact `*.pages.dev` hostname Cloudflare assigns.

Do not change DNS until the Pages deployment and API bridge have been tested on the Pages preview/production hostname.

## Worker settings before attaching the custom domain

In Cloudflare Workers & Pages → `gigo-api` → Settings → Variables and Secrets, update the Production text variables:

- `ALLOWED_ORIGINS`: include both the existing `https://gigo-api.thegreatmind601.workers.dev` origin and `https://gigo.jo3.org`, separated by a comma. Do not use a wildcard.
- `PUBLIC_APP_ORIGIN`: set to `https://gigo.jo3.org` only when the Pages custom domain is ready to activate.

Keep all existing Supabase, AI, Telegram, Whop, and other secrets unchanged. Do not add credentials to Pages or browser code. Save and deploy the Worker settings only as a separately approved activation step.

`PUBLIC_APP_ORIGIN` controls Supabase signup/resend confirmation links and the Telegram webhook URL. The Worker validates that it is a bare HTTPS origin. When it is unset, existing Worker-origin behavior is retained.

## DNSExit change — do this last

The current DNSExit record for `gigo.jo3.org` is an A record pointing to `102.90.100.64`, and `www.gigo.jo3.org` is a CNAME to `gigo.jo3.org`.

After Pages has accepted `gigo.jo3.org` under **Custom domains** and the target hostname is known:

1. In Pages → Custom domains, add `gigo.jo3.org` and complete the verification workflow.
2. In DNSExit, replace the existing A record for host `gigo.jo3.org` with a CNAME whose target is the exact Pages hostname, for example `<project>.pages.dev`. Do not keep an A record and CNAME on the same hostname.
3. Leave the existing `www.gigo.jo3.org` CNAME in place; it follows the root hostname.
4. Before cutover, make sure no DNSExit Dynamic DNS client, router, or scheduled updater is still sending IP updates for `gigo.jo3.org`; Dynamic DNS is designed to update host records to follow a changing public IP. Stop updates for this hostname only, without disrupting other hostnames.
5. Keep DNSExit's assigned nameservers unchanged.
6. Wait for DNS and certificate activation, then test HTTPS before announcing the domain.

Never point the hostname at the old A-record IP unless it has been independently confirmed as the intended GiGo origin. Do not stop the hostname's Dynamic DNS updates or delete/replace records before the Pages target is ready.

## Required smoke tests

- `https://gigo.jo3.org/` serves the GiGo landing page and static CSS/JS.
- `/login` loads and `/api/v1/status` reports API status through the Pages bridge.
- Signup confirmation and resend links return to `https://gigo.jo3.org/login`.
- Owner login, session refresh, `/api/v1/me`, workspace navigation and logout work.
- A disallowed Origin is still rejected by the Worker.
- Telegram webhook setup, if reconfigured after activation, registers the public app URL and remains reachable through the Pages API bridge.
- Existing `workers.dev` API health remains healthy.

No DNS change, Worker production deployment, Pages production deployment, Supabase migration, or Gmail change is authorized by this code preparation alone.

## Free-tier usage and failure behavior

Cloudflare states that Pages Function requests count toward the Workers Free daily request quota (100,000/day shared across Workers and Pages Functions); static asset requests do not count. The bridge is restricted to `/api/*` to conserve that allowance. Review Pages → Settings → Runtime → Fail open / closed and choose **Fail closed** for this API bridge so exhausted Function quota does not return a static fallback for an API request. Recheck current Cloudflare usage and plan limits before launch.
