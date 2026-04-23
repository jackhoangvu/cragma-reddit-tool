create extension if not exists pgcrypto;

create type intent_label as enum (
	'advice_request',
	'pricing_feedback',
	'landing_page_feedback',
	'growth_discussion',
	'build_in_public',
	'tool_request',
	'low_fit'
);

create type risk_label as enum ('low', 'medium', 'high');
create type thread_status as enum ('discovered', 'qualified', 'drafted', 'approved', 'posted', 'ignored', 'archived');
create type draft_type as enum ('comment_reply', 'text_post', 'founder_post', 'teardown_post');
create type draft_status as enum ('generated', 'editing', 'approved', 'rejected', 'posted');
create type post_kind as enum ('comment', 'text_post', 'manual_log');
create type execution_mode as enum ('manual', 'api', 'dry_run');
create type post_status as enum ('logged', 'queued', 'posted', 'failed');
create type job_type as enum (
	'discover_threads',
	'refresh_thread_scores',
	'generate_drafts',
	'sync_post_metrics',
	'thread_comment_sync',
	'audit_to_content'
);
create type job_status as enum ('queued', 'running', 'completed', 'failed', 'cancelled');
create type prompt_category as enum (
	'opportunity_reply',
	'founder_reply',
	'soft_mention',
	'audit_to_content',
	'critique',
	'rewrite'
);
create type playbook_category as enum (
	'winning_hook',
	'banned_phrase',
	'cta_style',
	'subreddit_note',
	'good_example',
	'bad_example',
	'prompt_note',
	'insight'
);

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
	new.updated_at = timezone('utc', now());
	return new;
end;
$$;

create table if not exists subreddits (
	id uuid primary key default gen_random_uuid(),
	name text not null unique,
	active boolean not null default true,
	priority integer not null default 50 check (priority between 1 and 100),
	allow_links boolean not null default false,
	allow_product_mentions boolean not null default false,
	text_post_only boolean not null default false,
	cadence_days integer not null default 3 check (cadence_days between 1 and 90),
	rules_summary text,
	notes text,
	last_synced_at timestamptz,
	created_at timestamptz not null default timezone('utc', now()),
	updated_at timestamptz not null default timezone('utc', now())
);

create trigger set_subreddits_updated_at
before update on subreddits
for each row execute function set_updated_at();

create table if not exists keywords (
	id uuid primary key default gen_random_uuid(),
	phrase text not null unique,
	active boolean not null default true,
	weight integer not null default 50 check (weight between 1 and 100),
	intent_category intent_label not null,
	created_at timestamptz not null default timezone('utc', now())
);

create table if not exists threads (
	id uuid primary key default gen_random_uuid(),
	reddit_fullname text not null unique,
	reddit_post_id text not null unique,
	subreddit_name text not null,
	title text not null,
	body text,
	author_name text,
	permalink text not null,
	external_url text,
	thread_created_at timestamptz not null,
	fetched_at timestamptz not null default timezone('utc', now()),
	upvote_score integer not null default 0,
	comment_count integer not null default 0,
	matched_keywords jsonb not null default '[]'::jsonb,
	intent_label intent_label not null default 'low_fit',
	opportunity_score integer not null default 0 check (opportunity_score between 0 and 100),
	risk_score integer not null default 0 check (risk_score between 0 and 100),
	risk_label risk_label not null default 'medium',
	fit_score integer not null default 0 check (fit_score between 0 and 100),
	freshness_score integer not null default 0 check (freshness_score between 0 and 100),
	engagement_score integer not null default 0 check (engagement_score between 0 and 100),
	rule_penalty integer not null default 0 check (rule_penalty between 0 and 100),
	status thread_status not null default 'discovered',
	ignored_reason text,
	thread_snapshot jsonb not null default '{}'::jsonb,
	score_explanation jsonb not null default '{}'::jsonb
);

create table if not exists thread_comments (
	id uuid primary key default gen_random_uuid(),
	thread_id uuid not null references threads(id) on delete cascade,
	reddit_comment_id text not null unique,
	author_name text,
	body text not null,
	score integer not null default 0,
	created_at_remote timestamptz not null,
	snapshot jsonb not null default '{}'::jsonb,
	created_at timestamptz not null default timezone('utc', now())
);

create table if not exists drafts (
	id uuid primary key default gen_random_uuid(),
	thread_id uuid references threads(id) on delete set null,
	draft_type draft_type not null,
	variant_index integer not null check (variant_index between 1 and 12),
	status draft_status not null default 'generated',
	title text,
	body text not null,
	mention_product boolean not null default false,
	include_link boolean not null default false,
	cta_type text,
	quality_score integer not null default 0 check (quality_score between 0 and 100),
	confidence_score integer not null default 0 check (confidence_score between 0 and 100),
	safety_score integer not null default 0 check (safety_score between 0 and 100),
	hook_score integer not null default 0 check (hook_score between 0 and 100),
	specificity_score integer not null default 0 check (specificity_score between 0 and 100),
	salesiness_score integer not null default 0 check (salesiness_score between 0 and 100),
	reasoning_summary text,
	generation_payload jsonb not null default '{}'::jsonb,
	edited_by_user boolean not null default false,
	approved_at timestamptz,
	rejected_at timestamptz,
	posted_at timestamptz,
	created_at timestamptz not null default timezone('utc', now()),
	updated_at timestamptz not null default timezone('utc', now())
);

create trigger set_drafts_updated_at
before update on drafts
for each row execute function set_updated_at();

create table if not exists posts (
	id uuid primary key default gen_random_uuid(),
	draft_id uuid references drafts(id) on delete set null,
	thread_id uuid references threads(id) on delete set null,
	subreddit_name text not null,
	reddit_thing_id text,
	reddit_url text,
	post_kind post_kind not null,
	execution_mode execution_mode not null,
	status post_status not null default 'logged',
	posted_title text,
	posted_body text not null,
	posted_at timestamptz,
	response_snapshot jsonb not null default '{}'::jsonb,
	created_at timestamptz not null default timezone('utc', now())
);

create table if not exists metrics (
	id uuid primary key default gen_random_uuid(),
	post_id uuid not null references posts(id) on delete cascade,
	captured_at timestamptz not null default timezone('utc', now()),
	upvotes integer not null default 0,
	comments integer not null default 0,
	clicks integer not null default 0,
	signups integer not null default 0,
	notes text
);

create table if not exists settings (
	key text primary key,
	value jsonb not null default '{}'::jsonb,
	updated_at timestamptz not null default timezone('utc', now())
);

create trigger set_settings_updated_at
before update on settings
for each row execute function set_updated_at();

create table if not exists jobs (
	id uuid primary key default gen_random_uuid(),
	job_type job_type not null,
	status job_status not null default 'queued',
	payload jsonb not null default '{}'::jsonb,
	result jsonb not null default '{}'::jsonb,
	error_message text,
	started_at timestamptz,
	finished_at timestamptz,
	created_at timestamptz not null default timezone('utc', now()),
	updated_at timestamptz not null default timezone('utc', now()),
	available_at timestamptz not null default timezone('utc', now()),
	attempt_count integer not null default 0,
	worker_name text
);

create trigger set_jobs_updated_at
before update on jobs
for each row execute function set_updated_at();

create table if not exists prompt_templates (
	id uuid primary key default gen_random_uuid(),
	name text not null unique,
	category prompt_category not null,
	system_prompt text not null,
	user_prompt text not null,
	active boolean not null default true,
	created_at timestamptz not null default timezone('utc', now()),
	updated_at timestamptz not null default timezone('utc', now())
);

create trigger set_prompt_templates_updated_at
before update on prompt_templates
for each row execute function set_updated_at();

create table if not exists playbook_notes (
	id uuid primary key default gen_random_uuid(),
	category playbook_category not null,
	title text not null,
	body text not null,
	subreddit_name text,
	created_at timestamptz not null default timezone('utc', now()),
	updated_at timestamptz not null default timezone('utc', now())
);

create trigger set_playbook_notes_updated_at
before update on playbook_notes
for each row execute function set_updated_at();

create index if not exists subreddits_active_priority_idx on subreddits (active, priority desc);
create index if not exists keywords_active_idx on keywords (active, weight desc);
create index if not exists threads_subreddit_status_score_idx on threads (subreddit_name, status, opportunity_score desc);
create index if not exists threads_created_at_idx on threads (thread_created_at desc);
create index if not exists threads_intent_idx on threads (intent_label, risk_label);
create index if not exists thread_comments_thread_id_idx on thread_comments (thread_id, score desc);
create index if not exists drafts_thread_status_idx on drafts (thread_id, status, quality_score desc);
create index if not exists drafts_status_type_idx on drafts (status, draft_type, updated_at desc);
create index if not exists posts_status_posted_at_idx on posts (status, posted_at desc);
create index if not exists metrics_post_id_captured_at_idx on metrics (post_id, captured_at desc);
create index if not exists jobs_claim_idx on jobs (status, available_at, created_at);
create index if not exists prompt_templates_active_category_idx on prompt_templates (active, category);
create index if not exists playbook_notes_category_subreddit_idx on playbook_notes (category, subreddit_name);

alter table subreddits enable row level security;
alter table keywords enable row level security;
alter table threads enable row level security;
alter table thread_comments enable row level security;
alter table drafts enable row level security;
alter table posts enable row level security;
alter table metrics enable row level security;
alter table settings enable row level security;
alter table jobs enable row level security;
alter table prompt_templates enable row level security;
alter table playbook_notes enable row level security;

create or replace function claim_next_job(worker_name text default 'worker')
returns setof jobs
language plpgsql
security definer
set search_path = public
as $$
declare
	claimed jobs;
begin
	with next_job as (
		select id
		from jobs
		where status = 'queued'
			and available_at <= timezone('utc', now())
		order by created_at asc
		for update skip locked
		limit 1
	)
	update jobs
	set
		status = 'running',
		started_at = timezone('utc', now()),
		updated_at = timezone('utc', now()),
		worker_name = claim_next_job.worker_name,
		attempt_count = jobs.attempt_count + 1
	where id in (select id from next_job)
	returning * into claimed;

	if claimed.id is null then
		return;
	end if;

	return next claimed;
end;
$$;

grant execute on function claim_next_job(text) to postgres, service_role, authenticated, anon;
