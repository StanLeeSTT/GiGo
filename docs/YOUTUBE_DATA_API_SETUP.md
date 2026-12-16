# Configure the free YouTube Data API for GiGo

GiGo uses the **YouTube Data API v3** for public channel discovery and public channel statistics. It does not need access to your personal YouTube account for this use case, so create an **API key**, not an OAuth client.

## 1. Create a Google Cloud project

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Sign in with your Google account.
3. Open the project selector at the top of the page.
4. Select **New Project**.
5. Name it `GiGo Creator Discovery` and create it.
6. Select the new project before continuing.

## 2. Enable YouTube Data API v3

1. Open the [YouTube Data API v3 page in API Library](https://console.cloud.google.com/apis/library/youtube.googleapis.com).
2. Confirm the selected project is **GiGo Creator Discovery**.
3. Click **Enable**.
4. Wait until the API is enabled.

Official guide: [YouTube Data API getting started](https://developers.google.com/youtube/data/getting-started).

## 3. Create a restricted API key

1. Open [Google Cloud Credentials](https://console.cloud.google.com/apis/credentials).
2. Click **Create Credentials → API key**.
3. Copy the key once and keep it private.
4. Open the key's edit/details page.
5. Under **API restrictions**, choose **Restrict key**.
6. Select only **YouTube Data API v3**.
7. Save.

Do not paste the key into Telegram, a GiGo chat, source code, a browser page, or a public GitHub issue. Do not commit it to the repository.

**Application restriction:** the discovery worker runs on GitHub-hosted runners whose outbound IP ranges can change. Do not apply a fixed IP restriction that would break the worker. The API restriction to YouTube Data API v3 is essential; keep the key only in GitHub Actions secrets. If the runner later moves to a stable egress IP, add an IP restriction then.

Google's current key guidance: [Create and restrict API keys](https://cloud.google.com/docs/authentication/api-keys).

## 4. Save the key in GitHub Actions

1. Open [GiGo repository secrets](https://github.com/StanLeeSTT/GiGo/settings/secrets/actions).
2. Under **Repository secrets**, choose **New repository secret**.
3. Name it exactly:
   `YOUTUBE_DATA_API_KEY`
4. Paste the API key as the secret value and save.

The collection workflow reads this secret on the server-side runner. The key is not sent to the website or Telegram. Do not add it as a normal repository variable.

## 5. Configure GiGo's YouTube provider

After the discovery branch is reviewed, merged, and its database migration is applied:

1. Sign in to GiGo as the owner.
2. Open **Research / Collection Providers** (the collection provider management screen).
3. Add provider key `youtube_data_api`.
4. Grant the listed capabilities: `social_discovery`, `social_metrics`, `video_metadata`, and `lead_discovery`.
5. Save it in **configured** state. Do not manually mark it healthy.
6. Run the **Collection Provider Health Check** GitHub Actions workflow on `main`. It performs one small `channels.list` request to verify the key and only then promotes the provider to healthy.

If the current website does not expose the provider onboarding action, do not insert a guessed database row. The API route and UI wiring must be finished first.

## 6. Understand the free quota

Google currently documents a default daily allocation of:
- `search.list`: 100 calls per day in its own bucket; each call costs 100 quota units.
- Most other list calls, including `channels.list` and `videos.list`: 1 quota unit per call.
- The general daily quota bucket is 10,000 units.

GiGo's current actor is capped at ten channels per run. It performs at most one `search.list` request (100 units), one `channels.list` request (1 unit), up to ten `playlistItems.list` requests (1 unit each, one per channel), and one aggregated `videos.list` request (1 unit for up to 50 sampled videos). The worst-case bounded run is therefore 112 quota units, with the expensive search call using its separate 100-unit bucket. It does not automatically paginate. The health check uses one `channels.list` request. Avoid repeated manual health checks and broad searches. Quotas reset daily (Pacific Time) and Google can change allocations or require a quota review.

See [official quota limits](https://developers.google.com/youtube/v3/determine_quota_cost) and [quota calculator](https://developers.google.com/youtube/v3/determine_quota_cost).

## 7. First safe test

After PR review/merge, migration, provider registration and health check:
1. Run one query such as `no-code automation` with `max_results=5`.
2. Confirm the collection run completes and its dataset contains channel IDs, channel URLs, channel titles, official channel statistics, and (where public) a sample of up to five recent uploads per channel with view/like/comment counts and observation timestamps.
3. Confirm every metric has the source URL and observation timestamp.
4. Confirm missing/hidden subscriber counts remain unknown, not zero.
5. Do not treat channel subscriber count as recent average views, engagement, or proof of commercial fit. Those require separate recent-video evidence and review.

## Troubleshooting

- **403 `keyInvalid` / API key not valid:** check the key was copied correctly and belongs to the project where YouTube Data API v3 is enabled.
- **403 `accessNotConfigured`:** enable YouTube Data API v3 in the selected project.
- **403 `quotaExceeded`:** stop requests and wait for the quota reset; do not rotate keys to evade limits.
- **403 `forbidden`:** check API restriction includes YouTube Data API v3.
- **Provider remains configured:** the provider record, GitHub secret, and health check must all exist; a saved key alone does not activate the provider.

The API key is not an OAuth token and cannot read private channel analytics, private videos, or account-only data. Those would require OAuth and explicit owner consent; they are not part of this public creator-discovery setup.
