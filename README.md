# Reddit Growth Engine

`Reddit Growth Engine` is a standalone SvelteKit 5 + Bun + Supabase application for founder-operated Reddit marketing. It discovers threads through Reddit OAuth, scores opportunities deterministically, generates AI-assisted drafts with review gates, stores playbook memory, and logs downstream post performance.

## Architecture

- Frontend: SvelteKit 5 routes with a fixed premium app shell, data-dense tables, side-panel review flows, and server actions for persistence.
- Persistence: Supabase Postgres with real SQL migrations in [`supabase/migrations`](/Users/hoangvu/Desktop/Reddit Automation Marketing System/rams/supabase/migrations).
- Auth: Supabase Auth for operator login on `/`, with server-side session handling through `@supabase/ssr`.
- Reddit integration: official OAuth/Data API only, implemented in [`src/lib/server/services/reddit.ts`](/Users/hoangvu/Desktop/Reddit Automation Marketing System/rams/src/lib/server/services/reddit.ts).
- AI generation: DeepSeek-backed multi-pass generation, critique, and rewrite pipeline in [`src/lib/server/services/ai.ts`](/Users/hoangvu/Desktop/Reddit Automation Marketing System/rams/src/lib/server/services/ai.ts).
- Jobs: DB-backed worker queue with recurring scheduling and handlers in [`src/lib/server/jobs/worker.ts`](/Users/hoangvu/Desktop/Reddit Automation Marketing System/rams/src/lib/server/jobs/worker.ts).

## Routes

- `/` marketing/login shell
- `/app` overview dashboard
- `/app/opportunities` scored thread table with detail panel
- `/app/drafts` review queue for generated content
- `/app/subreddits` subreddit operating controls
- `/app/keywords` keyword weighting and intent mapping
- `/app/playbook` founder memory, notes, and prompt templates
- `/app/analytics` scans, approvals, posts, and manual metric logs
- `/app/settings` Reddit auth, provider, safeguards, cadence, limits, and job controls

Internal support routes:

- `/auth/signout`
- `/auth/reddit/connect`
- `/auth/reddit/callback`

## Background Jobs

- `discover_threads`
- `refresh_thread_scores`
- `generate_drafts`
- `sync_post_metrics`
- `thread_comment_sync`
- `audit_to_content`

## Environment Variables

- `PUBLIC_SUPABASE_URL`
- `PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `AI_PROVIDER`
- `DEEPSEEK_API_KEY`
- `REDDIT_CLIENT_ID`
- `REDDIT_CLIENT_SECRET`
- `REDDIT_REDIRECT_URI`
- `REDDIT_USER_AGENT`
- `REDDIT_POSTING_ENABLED`
- `REDDIT_DRY_RUN`

## Run Instructions

1. Copy `.env.example` to `.env` and fill the values.
2. Apply the SQL migrations in `supabase/migrations`.
3. Create the founder auth user in Supabase Auth.
4. Start the app with `bun run dev`.
5. Start the worker in another terminal with `bun run worker`.
6. Sign in on `/`, configure subreddits and keywords, then queue discovery from `/app/settings` or `/app`.

## Verification

- `bun run check`
- `bun run build`

## Safety Safeguards

- Publishing is off by default and additionally gated by `REDDIT_POSTING_ENABLED`.
- `REDDIT_DRY_RUN=true` keeps write actions non-destructive until explicitly changed.
- App-level manual-only mode blocks API publishing even when credentials exist.
- Comment and text-post publishing have separate toggles.
- Link usage and product mentions are checked against subreddit-level rules.
- Deterministic risk scoring and self-promo penalties surface risky threads before drafting.
- Human review remains the default path for comments and posts.

## Setup Docs

- [General setup](./docs/SETUP.md)
- [Reddit OAuth setup](./docs/REDDIT.md)
