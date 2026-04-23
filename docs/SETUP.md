# Setup

## 1. Install and configure

1. Copy `.env.example` to `.env`.
2. Fill every required variable.
3. Install dependencies with `bun install`.

## 2. Create the Supabase project

1. Create a Supabase project.
2. Copy the project URL into `PUBLIC_SUPABASE_URL` and `SUPABASE_URL`.
3. Copy the anon key into `PUBLIC_SUPABASE_ANON_KEY`.
4. Copy the service role key into `SUPABASE_SERVICE_ROLE_KEY`.

## 3. Apply migrations

Apply the SQL files in this order:

1. [`202604220001_init.sql`](/Users/hoangvu/Desktop/Reddit Automation Marketing System/rams/supabase/migrations/202604220001_init.sql)
2. [`202604220002_seed.sql`](/Users/hoangvu/Desktop/Reddit Automation Marketing System/rams/supabase/migrations/202604220002_seed.sql)

You can apply them through the Supabase SQL editor or the Supabase CLI if you already use it. No app code depends on the CLI.

## 4. Create the operator account

This app expects a real Supabase Auth user.

1. Open Supabase Auth.
2. Create the founder/operator user you will sign in with.
3. Set a password.
4. If email confirmation is enabled in your project, confirm the account before signing in.

## 5. Start the app

Run the web app:

```bash
bun run dev
```

Run the worker in a second terminal:

```bash
bun run worker
```

Run the worker one cycle only:

```bash
bun run jobs:once
```

Build a production bundle:

```bash
bun run build
```

Preview the production server:

```bash
bun run preview
```

## 6. First-use operator flow

1. Sign in on `/`.
2. Open `/app/settings` and fill the product profile and generation settings.
3. Open `/app/subreddits` and add the subreddits you actually want to monitor.
4. Open `/app/keywords` and add the demand signals that match your product.
5. Connect Reddit from `/app/settings`.
6. Queue `discover_threads`.
7. Review `/app/opportunities`.
8. Queue or trigger `generate_drafts`.
9. Review and edit on `/app/drafts`.
10. Log outcomes in `/app/analytics`.

## Database tables

The schema includes:

- `subreddits`
- `keywords`
- `threads`
- `thread_comments`
- `drafts`
- `posts`
- `metrics`
- `settings`
- `jobs`
- `prompt_templates`
- `playbook_notes`

## Notes on persistence

- All UI mutations write to Supabase immediately through server actions.
- Drafts, subreddit rules, keywords, prompt templates, settings, notes, jobs, and metrics are persistent.
- The worker also stores results and errors in `jobs`, so background activity remains inspectable from the UI.
