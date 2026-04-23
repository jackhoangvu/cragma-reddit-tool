import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, DraftStatus, DraftType, JobType, Json } from '$server/database.types';
import type {
	AnalyticsSeriesPoint,
	AnalyticsSummary,
	DraftFilters,
	DraftPublishRequest,
	JobQueueItem,
	OpportunityFilters,
	PlaybookRecord,
	SettingsMap,
	TopSubredditPerformance
} from '$types/domain';
import { getSettingsMap, saveSetting } from '$server/settings';
import { formatDateTime } from '$utils/format';
import { submitComment, submitTextPost } from '$server/services/reddit';

type ThreadRow = Database['public']['Tables']['threads']['Row'];
type DraftRow = Database['public']['Tables']['drafts']['Row'];
type SubredditRow = Database['public']['Tables']['subreddits']['Row'];
type MetricsRow = Database['public']['Tables']['metrics']['Row'];

function startOfTodayIso(): string {
	const now = new Date();
	now.setHours(0, 0, 0, 0);
	return now.toISOString();
}

function toSeries(rows: Array<{ label: string; value: number }>, days = 7): AnalyticsSeriesPoint[] {
	const map = new Map(rows.map((row) => [row.label, row.value]));
	const result: AnalyticsSeriesPoint[] = [];

	for (let index = days - 1; index >= 0; index -= 1) {
		const date = new Date();
		date.setDate(date.getDate() - index);
		const label = date.toISOString().slice(0, 10);
		result.push({
			label,
			value: map.get(label) ?? 0
		});
	}

	return result;
}

function groupByDay(values: string[]): AnalyticsSeriesPoint[] {
	const counts = new Map<string, number>();

	for (const value of values) {
		const key = value.slice(0, 10);
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}

	return toSeries(
		Array.from(counts.entries()).map(([label, value]) => ({
			label,
			value
		}))
	);
}

export async function getDashboardData(supabase: SupabaseClient<Database>) {
	const today = startOfTodayIso();

	const [
		{ count: opportunitiesToday },
		{ count: draftsPendingReview },
		{ count: approvedDrafts },
		{ count: postedItems },
		topSubreddits,
		recentJobs,
		settings
	] = await Promise.all([
		supabase
			.from('threads')
			.select('id', { count: 'exact', head: true })
			.gte('fetched_at', today)
			.gte('opportunity_score', 55),
		supabase
			.from('drafts')
			.select('id', { count: 'exact', head: true })
			.in('status', ['generated', 'editing']),
		supabase.from('drafts').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
		supabase
			.from('posts')
			.select('id', { count: 'exact', head: true })
			.gte('created_at', today)
			.in('status', ['logged', 'posted']),
		getTopSubreddits(supabase),
		getRecentJobs(supabase, 6),
		getSettingsMap(supabase)
	]);

	return {
		stats: [
			{
				label: 'Opportunities today',
				value: opportunitiesToday ?? 0,
				changeLabel: 'Qualified by deterministic score',
				accent: 'brand'
			},
			{
				label: 'Drafts pending review',
				value: draftsPendingReview ?? 0,
				changeLabel: 'Generated or being edited',
				accent: 'neutral'
			},
			{
				label: 'Approved drafts',
				value: approvedDrafts ?? 0,
				changeLabel: 'Ready to copy or publish',
				accent: 'neutral'
			},
			{
				label: 'Posted items',
				value: postedItems ?? 0,
				changeLabel: 'Manual logs and API posts today',
				accent: 'warning'
			}
		],
		topSubreddits,
		recentJobs,
		quickActions: [
			{
				jobType: 'discover_threads' as JobType,
				label: 'Run discovery',
				description: 'Fetch new Reddit threads across active subreddits.'
			},
			{
				jobType: 'generate_drafts' as JobType,
				label: 'Generate drafts',
				description: 'Draft replies for the best unworked opportunities.'
			},
			{
				jobType: 'sync_post_metrics' as JobType,
				label: 'Sync metrics',
				description: 'Refresh upvotes, comments, clicks, and signups.'
			}
		],
		settings
	};
}

export async function getTopSubreddits(
	supabase: SupabaseClient<Database>
): Promise<TopSubredditPerformance[]> {
	const [{ data: threads, error: threadError }, { data: posts, error: postError }] = await Promise.all([
		supabase.from('threads').select('subreddit_name, opportunity_score'),
		supabase.from('posts').select('subreddit_name, status')
	]);

	if (threadError) {
		throw new Error(`Failed to load thread metrics: ${threadError.message}`);
	}

	if (postError) {
		throw new Error(`Failed to load post metrics: ${postError.message}`);
	}

	const bucket = new Map<string, TopSubredditPerformance>();

	for (const thread of threads) {
		const entry = bucket.get(thread.subreddit_name) ?? {
			subreddit_name: thread.subreddit_name,
			opportunity_count: 0,
			posted_count: 0,
			approval_rate: 0,
			avg_score: 0
		};

		entry.opportunity_count += 1;
		entry.avg_score += thread.opportunity_score;
		bucket.set(thread.subreddit_name, entry);
	}

	for (const post of posts) {
		const entry = bucket.get(post.subreddit_name) ?? {
			subreddit_name: post.subreddit_name,
			opportunity_count: 0,
			posted_count: 0,
			approval_rate: 0,
			avg_score: 0
		};

		if (post.status === 'logged' || post.status === 'posted') {
			entry.posted_count += 1;
		}

		bucket.set(post.subreddit_name, entry);
	}

	return Array.from(bucket.values())
		.map((entry) => ({
			...entry,
			avg_score:
				entry.opportunity_count > 0 ? Math.round(entry.avg_score / entry.opportunity_count) : 0,
			approval_rate:
				entry.opportunity_count > 0
					? Math.round((entry.posted_count / entry.opportunity_count) * 100)
					: 0
		}))
		.sort((left, right) => right.avg_score - left.avg_score)
		.slice(0, 6);
}

export async function getRecentJobs(
	supabase: SupabaseClient<Database>,
	limit: number
): Promise<JobQueueItem[]> {
	const { data, error } = await supabase
		.from('jobs')
		.select('id, job_type, status, created_at, started_at, finished_at, error_message')
		.order('created_at', { ascending: false })
		.limit(limit);

	if (error) {
		throw new Error(`Failed to load jobs: ${error.message}`);
	}

	return data;
}

export async function getOpportunitiesData(
	supabase: SupabaseClient<Database>,
	filters: OpportunityFilters,
	selectedThreadId: string | null
) {
	let query = supabase
		.from('threads')
		.select('*')
		.order('opportunity_score', { ascending: false })
		.order('thread_created_at', { ascending: false })
		.limit(80);

	if (filters.search) {
		query = query.or(
			`title.ilike.%${filters.search}%,body.ilike.%${filters.search}%,subreddit_name.ilike.%${filters.search}%`
		);
	}

	if (filters.intent !== 'all') {
		query = query.eq('intent_label', filters.intent);
	}

	if (filters.risk !== 'all') {
		query = query.eq('risk_label', filters.risk);
	}

	if (filters.status !== 'all') {
		query = query.eq('status', filters.status);
	}

	if (filters.subreddit) {
		query = query.eq('subreddit_name', filters.subreddit);
	}

	const [{ data: threads, error }, { data: subreddits, error: subredditError }] = await Promise.all([
		query,
		supabase.from('subreddits').select('*').order('priority', { ascending: false })
	]);

	if (error) {
		throw new Error(`Failed to load opportunities: ${error.message}`);
	}

	if (subredditError) {
		throw new Error(`Failed to load subreddits: ${subredditError.message}`);
	}

	const threadIds = threads.map((thread) => thread.id);
	const { data: drafts, error: draftError } = threadIds.length
		? await supabase
				.from('drafts')
				.select('id, thread_id, status, quality_score')
				.in('thread_id', threadIds)
		: { data: [], error: null };

	if (draftError) {
		throw new Error(`Failed to load related drafts: ${draftError.message}`);
	}

	const draftByThread = new Map<
		string,
		{ count: number; status: DraftStatus | 'none'; bestQuality: number }
	>();

	for (const draft of drafts ?? []) {
		if (!draft.thread_id) {
			continue;
		}

		const current = draftByThread.get(draft.thread_id) ?? {
			count: 0,
			status: 'none',
			bestQuality: 0
		};

		current.count += 1;
		current.status = draft.status;
		current.bestQuality = Math.max(current.bestQuality, draft.quality_score);
		draftByThread.set(draft.thread_id, current);
	}

	const selectedThread =
		selectedThreadId !== null ? threads.find((thread) => thread.id === selectedThreadId) ?? null : threads[0] ?? null;

	let selectedComments: Database['public']['Tables']['thread_comments']['Row'][] = [];
	let selectedSubreddit: SubredditRow | null = null;
	let selectedDrafts: DraftRow[] = [];

	if (selectedThread) {
		const [{ data: comments, error: commentsError }, { data: subredditData }, { data: threadDrafts }] =
			await Promise.all([
				supabase
					.from('thread_comments')
					.select('*')
					.eq('thread_id', selectedThread.id)
					.order('score', { ascending: false })
					.limit(8),
				supabase
					.from('subreddits')
					.select('*')
					.eq('name', selectedThread.subreddit_name)
					.maybeSingle(),
				supabase
					.from('drafts')
					.select('*')
					.eq('thread_id', selectedThread.id)
					.order('quality_score', { ascending: false })
			]);

		if (commentsError) {
			throw new Error(`Failed to load thread comments: ${commentsError.message}`);
		}

		selectedComments = comments ?? [];
		selectedSubreddit = subredditData;
		selectedDrafts = threadDrafts ?? [];
	}

	return {
		filters,
		subreddits,
		rows: threads.map((thread) => ({
			...thread,
			draft_status: draftByThread.get(thread.id)?.status ?? 'none',
			draft_count: draftByThread.get(thread.id)?.count ?? 0,
			best_draft_quality: draftByThread.get(thread.id)?.bestQuality ?? 0
		})),
		selectedThread,
		selectedComments,
		selectedSubreddit,
		selectedDrafts
	};
}

export async function saveDraftVariants(
	supabase: SupabaseClient<Database>,
	input: {
		threadId: string | null;
		variants: Array<{
			draftType: DraftType;
			variantIndex: number;
			title: string | null;
			body: string;
			mentionProduct: boolean;
			includeLink: boolean;
			ctaType: string | null;
			qualityScore: number;
			confidenceScore: number;
			safetyScore: number;
			hookScore: number;
			specificityScore: number;
			salesinessScore: number;
			reasoningSummary: string;
			generationPayload: Json;
		}>;
	}
): Promise<void> {
	if (input.threadId) {
		await supabase
			.from('drafts')
			.update({
				status: 'rejected',
				rejected_at: new Date().toISOString()
			})
			.eq('thread_id', input.threadId)
			.in('status', ['generated', 'editing']);
	}

	const payload = input.variants.map((variant) => ({
		thread_id: input.threadId,
		draft_type: variant.draftType,
		variant_index: variant.variantIndex,
		status: 'generated' as const,
		title: variant.title,
		body: variant.body,
		mention_product: variant.mentionProduct,
		include_link: variant.includeLink,
		cta_type: variant.ctaType,
		quality_score: variant.qualityScore,
		confidence_score: variant.confidenceScore,
		safety_score: variant.safetyScore,
		hook_score: variant.hookScore,
		specificity_score: variant.specificityScore,
		salesiness_score: variant.salesinessScore,
		reasoning_summary: variant.reasoningSummary,
		generation_payload: variant.generationPayload,
		edited_by_user: false
	}));

	const { error } = await supabase.from('drafts').insert(payload);

	if (error) {
		throw new Error(`Failed to save draft variants: ${error.message}`);
	}

	if (input.threadId) {
		await supabase.from('threads').update({ status: 'drafted' }).eq('id', input.threadId);
	}
}

export async function getDraftQueueData(
	supabase: SupabaseClient<Database>,
	filters: DraftFilters
) {
	let query = supabase
		.from('drafts')
		.select('*')
		.order('updated_at', { ascending: false })
		.limit(120);

	if (filters.status !== 'all') {
		query = query.eq('status', filters.status);
	}

	if (filters.type !== 'all') {
		query = query.eq('draft_type', filters.type);
	}

	const { data: drafts, error } = await query;

	if (error) {
		throw new Error(`Failed to load drafts: ${error.message}`);
	}

	const threadIds = drafts
		.map((draft) => draft.thread_id)
		.filter((threadId): threadId is string => typeof threadId === 'string');
	const { data: threads, error: threadError } = threadIds.length
		? await supabase.from('threads').select('*').in('id', threadIds)
		: { data: [], error: null };

	if (threadError) {
		throw new Error(`Failed to load draft threads: ${threadError.message}`);
	}

	const threadMap = new Map((threads ?? []).map((thread) => [thread.id, thread]));
	const filteredDrafts = drafts.filter((draft) => {
		if (!filters.query) {
			return true;
		}

		const haystack = [
			draft.body,
			draft.title ?? '',
			threadMap.get(draft.thread_id ?? '')?.title ?? '',
			threadMap.get(draft.thread_id ?? '')?.subreddit_name ?? ''
		]
			.join(' ')
			.toLowerCase();

		return haystack.includes(filters.query.toLowerCase());
	});

	const groups = new Map<string, { thread: ThreadRow | null; drafts: DraftRow[] }>();

	for (const draft of filteredDrafts) {
		const key = draft.thread_id ?? `standalone:${draft.id}`;
		const group = groups.get(key) ?? {
			thread: draft.thread_id ? threadMap.get(draft.thread_id) ?? null : null,
			drafts: []
		};

		group.drafts.push(draft);
		groups.set(key, group);
	}

	return {
		filters,
		groups: Array.from(groups.entries())
			.map(([key, value]) => ({
				id: key,
				thread: value.thread,
				drafts: value.drafts.sort((left, right) => right.quality_score - left.quality_score)
			}))
			.sort((left, right) => {
				const leftDate = left.drafts[0]?.updated_at ?? '';
				const rightDate = right.drafts[0]?.updated_at ?? '';
				return rightDate.localeCompare(leftDate);
			})
	};
}

export async function updateDraft(
	supabase: SupabaseClient<Database>,
	input: {
		id: string;
		body: string;
		title: string | null;
	}
): Promise<void> {
	const { error } = await supabase
		.from('drafts')
		.update({
			body: input.body,
			title: input.title,
			status: 'editing',
			edited_by_user: true
		})
		.eq('id', input.id);

	if (error) {
		throw new Error(`Failed to update draft: ${error.message}`);
	}
}

export async function transitionDraft(
	supabase: SupabaseClient<Database>,
	input: {
		id: string;
		status: 'approved' | 'rejected';
	}
): Promise<void> {
	const values =
		input.status === 'approved'
			? { status: 'approved' as const, approved_at: new Date().toISOString() }
			: { status: 'rejected' as const, rejected_at: new Date().toISOString() };

	const { error } = await supabase.from('drafts').update(values).eq('id', input.id);

	if (error) {
		throw new Error(`Failed to transition draft: ${error.message}`);
	}
}

export async function markDraftPostedManually(
	supabase: SupabaseClient<Database>,
	draftId: string
): Promise<void> {
	const { data: draft, error } = await supabase.from('drafts').select('*').eq('id', draftId).single();

	if (error) {
		throw new Error(`Draft not found: ${error.message}`);
	}

	const { error: postError } = await supabase.from('posts').insert({
		draft_id: draft.id,
		thread_id: draft.thread_id,
		subreddit_name: 'manual',
		post_kind: 'manual_log',
		execution_mode: 'manual',
		status: 'logged',
		posted_title: draft.title,
		posted_body: draft.body,
		posted_at: new Date().toISOString(),
		response_snapshot: {
			source: 'manual_mark_posted'
		}
	});

	if (postError) {
		throw new Error(`Failed to create manual post log: ${postError.message}`);
	}

	await supabase
		.from('drafts')
		.update({
			status: 'posted',
			posted_at: new Date().toISOString()
		})
		.eq('id', draftId);
}

export async function publishDraft(
	supabase: SupabaseClient<Database>,
	request: DraftPublishRequest
): Promise<void> {
	const settings = await getSettingsMap(supabase);

	if (settings.publishing_policy.manualOnlyMode) {
		throw new Error('Manual-only mode is enabled. Disable it before publishing through the API.');
	}

	if (!settings.publishing_policy.publishEnabled) {
		throw new Error('Publishing is disabled in Settings.');
	}

	if (request.postKind === 'comment' && !settings.publishing_policy.allowCommentPublishing) {
		throw new Error('Comment publishing is disabled.');
	}

	if (request.postKind === 'text_post' && !settings.publishing_policy.allowTextPostPublishing) {
		throw new Error('Text-post publishing is disabled.');
	}

	const response =
		request.postKind === 'comment' && request.threadId
			? await submitComment(supabase, {
					thingId: request.threadId,
					body: request.body
				})
			: await submitTextPost(supabase, {
					subreddit: request.subredditName,
					title: request.title ?? 'Founder note',
					body: request.body
				});

	const status = response.mode === 'dry_run' ? 'logged' : 'posted';

	const { error } = await supabase.from('posts').insert({
		draft_id: request.draftId,
		thread_id: request.threadId,
		subreddit_name: request.subredditName,
		reddit_thing_id: null,
		reddit_url: null,
		post_kind: request.postKind,
		execution_mode: response.mode === 'dry_run' ? 'dry_run' : request.executionMode,
		status,
		posted_title: request.title,
		posted_body: request.body,
		posted_at: new Date().toISOString(),
		response_snapshot: response.response
	});

	if (error) {
		throw new Error(`Failed to save post log: ${error.message}`);
	}

	await supabase
		.from('drafts')
		.update({
			status: 'posted',
			posted_at: new Date().toISOString()
		})
		.eq('id', request.draftId);
}

export async function getSubredditsData(
	supabase: SupabaseClient<Database>
): Promise<SubredditRow[]> {
	const { data, error } = await supabase
		.from('subreddits')
		.select('*')
		.order('priority', { ascending: false })
		.order('name', { ascending: true });

	if (error) {
		throw new Error(`Failed to load subreddits: ${error.message}`);
	}

	return data;
}

export async function saveSubreddit(
	supabase: SupabaseClient<Database>,
	row: Database['public']['Tables']['subreddits']['Insert']
): Promise<void> {
	const { error } = await supabase.from('subreddits').upsert(row);

	if (error) {
		throw new Error(`Failed to save subreddit: ${error.message}`);
	}
}

export async function getKeywordsData(
	supabase: SupabaseClient<Database>
): Promise<Database['public']['Tables']['keywords']['Row'][]> {
	const { data, error } = await supabase
		.from('keywords')
		.select('*')
		.order('weight', { ascending: false })
		.order('phrase', { ascending: true });

	if (error) {
		throw new Error(`Failed to load keywords: ${error.message}`);
	}

	return data;
}

export async function saveKeyword(
	supabase: SupabaseClient<Database>,
	row: Database['public']['Tables']['keywords']['Insert']
): Promise<void> {
	const { error } = await supabase.from('keywords').upsert(row);

	if (error) {
		throw new Error(`Failed to save keyword: ${error.message}`);
	}
}

export async function getPlaybookData(supabase: SupabaseClient<Database>) {
	const [{ data: notes, error: notesError }, { data: templates, error: templateError }] =
		await Promise.all([
			supabase
				.from('playbook_notes')
				.select('*')
				.order('updated_at', { ascending: false }),
			supabase
				.from('prompt_templates')
				.select('*')
				.order('updated_at', { ascending: false })
		]);

	if (notesError) {
		throw new Error(`Failed to load playbook notes: ${notesError.message}`);
	}

	if (templateError) {
		throw new Error(`Failed to load prompt templates: ${templateError.message}`);
	}

	return {
		notes: notes as PlaybookRecord[],
		templates: templates as Database['public']['Tables']['prompt_templates']['Row'][]
	};
}

export async function savePlaybookNote(
	supabase: SupabaseClient<Database>,
	row: Database['public']['Tables']['playbook_notes']['Insert']
): Promise<void> {
	const { error } = await supabase.from('playbook_notes').upsert(row);

	if (error) {
		throw new Error(`Failed to save playbook note: ${error.message}`);
	}
}

export async function savePromptTemplate(
	supabase: SupabaseClient<Database>,
	row: Database['public']['Tables']['prompt_templates']['Insert']
): Promise<void> {
	const { error } = await supabase.from('prompt_templates').upsert(row);

	if (error) {
		throw new Error(`Failed to save prompt template: ${error.message}`);
	}
}

export async function getAnalyticsData(supabase: SupabaseClient<Database>): Promise<AnalyticsSummary> {
	const [{ data: threads, error: threadError }, { data: drafts, error: draftError }, { data: posts, error: postError }, { data: metrics, error: metricError }] =
		await Promise.all([
			supabase.from('threads').select('fetched_at, status, opportunity_score, subreddit_name'),
			supabase.from('drafts').select('created_at, status, draft_type'),
			supabase.from('posts').select('id, subreddit_name, post_kind, posted_at, status, created_at'),
			supabase
				.from('metrics')
				.select('post_id, captured_at, upvotes, comments, clicks, signups, notes')
				.order('captured_at', { ascending: false })
		]);

	if (threadError || draftError || postError || metricError) {
		throw new Error(
			[
				threadError?.message,
				draftError?.message,
				postError?.message,
				metricError?.message
			]
				.filter(Boolean)
				.join('; ')
		);
	}

	const scansPerDay = groupByDay(threads.map((row) => row.fetched_at));
	const qualifiedPerDay = groupByDay(
		threads.filter((row) => row.opportunity_score >= 55).map((row) => row.fetched_at)
	);
	const draftsPerDay = groupByDay(drafts.map((row) => row.created_at));
	const approvalsPerDay = groupByDay(
		drafts
			.filter((row) => row.status === 'approved' || row.status === 'rejected')
			.map((row) => row.created_at)
	);
	const postedPerDay = groupByDay(
		posts.map((row) => row.posted_at ?? row.created_at)
	);

	const bestSubreddits = await getTopSubreddits(supabase);

	const draftTypeMap = new Map<
		string,
		{ postedCount: number; total: number }
	>();
	for (const draft of drafts) {
		const entry = draftTypeMap.get(draft.draft_type) ?? { postedCount: 0, total: 0 };
		entry.total += 1;
		if (draft.status === 'posted') {
			entry.postedCount += 1;
		}
		draftTypeMap.set(draft.draft_type, entry);
	}

	const postMap = new Map(posts.map((post) => [post.id, post]));
	const latestMetricsMap = new Map<
		string,
		Pick<MetricsRow, 'post_id' | 'upvotes' | 'comments' | 'clicks' | 'signups' | 'notes'>
	>();
	for (const metric of metrics) {
		if (!latestMetricsMap.has(metric.post_id)) {
			latestMetricsMap.set(metric.post_id, metric);
		}
	}

	return {
		scansPerDay,
		qualifiedPerDay,
		draftsPerDay,
		approvalsPerDay,
		postedPerDay,
		bestSubreddits,
		bestDraftStyles: Array.from(draftTypeMap.entries()).map(([draft_type, value]) => ({
			draft_type: draft_type as DraftType,
			posted_count: value.postedCount,
			approval_rate: value.total > 0 ? Math.round((value.postedCount / value.total) * 100) : 0
		})),
		latestMetrics: Array.from(latestMetricsMap.entries())
			.map(([postId, metric]) => {
				const post = postMap.get(postId);

				return {
					post_id: postId,
					subreddit_name: post?.subreddit_name ?? 'Unknown',
					post_kind: post?.post_kind ?? 'manual_log',
					posted_at: post?.posted_at ?? null,
					upvotes: metric.upvotes,
					comments: metric.comments,
					clicks: metric.clicks,
					signups: metric.signups,
					status: post?.status ?? 'logged'
				};
			})
			.sort((left, right) => (right.posted_at ?? '').localeCompare(left.posted_at ?? ''))
			.slice(0, 20)
	};
}

export async function getSettingsPageData(supabase: SupabaseClient<Database>) {
	const [settings, recentJobs] = await Promise.all([getSettingsMap(supabase), getRecentJobs(supabase, 10)]);

	return {
		settings,
		recentJobs,
		redditStatus: settings.reddit_oauth.refreshTokenStored
			? `Connected${settings.reddit_oauth.username ? ` as ${settings.reddit_oauth.username}` : ''}`
			: 'Not connected',
		lastRateLimitRecordedAt: formatDateTime(settings.reddit_oauth.lastRateLimit.recordedAt)
	};
}

export async function saveSettingsBundle(
	supabase: SupabaseClient<Database>,
	input: {
		productProfile: SettingsMap['product_profile'];
		generationPolicy: SettingsMap['generation_policy'];
		publishingPolicy: SettingsMap['publishing_policy'];
		discoveryPolicy: SettingsMap['discovery_policy'];
		jobPolicy: SettingsMap['job_policy'];
	}
): Promise<void> {
	await Promise.all([
		saveSetting(supabase, 'product_profile', input.productProfile),
		saveSetting(supabase, 'generation_policy', input.generationPolicy),
		saveSetting(supabase, 'publishing_policy', input.publishingPolicy),
		saveSetting(supabase, 'discovery_policy', input.discoveryPolicy),
		saveSetting(supabase, 'job_policy', input.jobPolicy)
	]);
}

export async function logMetricSnapshot(
	supabase: SupabaseClient<Database>,
	input: Database['public']['Tables']['metrics']['Insert']
): Promise<void> {
	const { error } = await supabase.from('metrics').insert(input);

	if (error) {
		throw new Error(`Failed to save metrics snapshot: ${error.message}`);
	}
}

export async function enqueueJob(
	supabase: SupabaseClient<Database>,
	jobType: JobType,
	payload: Json = {},
	availableAt?: string
): Promise<void> {
	const { error } = await supabase.from('jobs').insert({
		job_type: jobType,
		payload,
		available_at: availableAt ?? new Date().toISOString()
	});

	if (error) {
		throw new Error(`Failed to enqueue job "${jobType}": ${error.message}`);
	}
}
