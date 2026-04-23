# Reddit Setup

## Required environment

- `REDDIT_CLIENT_ID`
- `REDDIT_CLIENT_SECRET`
- `REDDIT_REDIRECT_URI`
- `REDDIT_USER_AGENT`
- `REDDIT_POSTING_ENABLED`
- `REDDIT_DRY_RUN`

## OAuth redirect

For local development, set:

```text
http://localhost:5173/auth/reddit/callback
```

For production, set the deployed app URL:

```text
https://your-domain.com/auth/reddit/callback
```

The value in the Reddit app config and `REDDIT_REDIRECT_URI` must match exactly.

## Account and app requirements

This app uses Reddit OAuth and the official Data API. It does not scrape HTML.

1. Create or use a Reddit account that will authorize the app.
2. Create or register the Reddit OAuth app that will back this tool.
3. Add the redirect URI shown above.
4. Copy the client ID and secret into `.env`.
5. Set a clear `REDDIT_USER_AGENT`.

As of April 22, 2026, Reddit’s official App Registration page at `https://developers.reddit.com/app-registration` says existing Data API apps can be registered there, and apps registered before June 30, 2026 may be eligible for the porting bounty program. You still need valid OAuth credentials for this app to connect.

## App-side connection flow

1. Start the app and sign in.
2. Open `/app/settings`.
3. Click `Connect Reddit`.
4. Approve the Reddit OAuth prompt.
5. After redirect, the app stores the refresh token in the server-only `settings` row `reddit_oauth_secret`.
6. The visible status is written to the `reddit_oauth` setting for the UI.

## What the app uses Reddit for

- Read subreddit listings
- Read thread details and top comments
- Refresh metrics for logged Reddit things
- Optionally submit comments or text posts

## Posting safeguards

Reddit writes are gated in three places:

1. Environment:
   `REDDIT_POSTING_ENABLED` must be `true`.
2. Environment:
   `REDDIT_DRY_RUN` should be switched to `false` only when you are ready to post for real.
3. App settings:
   manual-only mode and publish toggles must allow the specific write path.

Recommended defaults:

```text
REDDIT_POSTING_ENABLED=false
REDDIT_DRY_RUN=true
```

Then in the UI:

- keep `Manual only` enabled
- keep `Publishing enabled` off
- keep comment/text-post publishing off until you have validated the workflow

## Rate limiting

The Reddit service tracks rate-limit response headers and stores the latest snapshot in the `reddit_oauth` setting so it is visible on `/app/settings`.

The service also applies internal throttling between requests and waits when remaining budget is critically low.
