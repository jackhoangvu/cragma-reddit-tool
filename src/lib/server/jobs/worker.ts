import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json, JobType } from '$server/database.types';
import type { WorkerResult } from '$types/domain';
import { generateDraftVariants } from '$server/services/ai';
import { fetchSubredditListings, fetchThingMetrics, fetchThreadComments } from '$server/services/reddit';
import { scoreThreadOpportunity } from '$server/services/scoring';
import {
	enqueueJob,
	saveDraftVariants
} from '$server/repositories/core';
import { getSettingsMap } from '$server/settings';

type JobRecord = Database['public']['Tables']['jobs']['Row'];
type ThreadInsert = Database['public']['Tables']['threads']['Insert'];
type ThreadRow = Database['public']['Tables']['threads']['Row'];

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseStringArray(value: Json | undefined): string[] {
	return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
}

function parsePayloadObject(value: Json): Record<string, Json> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, Json>)
		: {};
}

async function claimNextJob(
	supabase: SupabaseClient<Database>,
	workerName: string
): Promise<JobRecord | null> {
	const { data, error } = await supabase.rpc('claim_next_job', {
		worker_name: workerName
	});

	if (error) {
		throw new Error(`Failed to claim job: ${error.message}`);
	}

	return data[0] ?? null;
}

async function completeJob(
	supabase: SupabaseClient<Database>,
	jobId: string,
	result: Json
): Promise<void> {
	const { error } = await supabase
		.from('jobs')
		.update({
			status: 'completed',
			result,
			finished_at: new Date().toISOString()
		})
		.eq('id', jobId);

	if (error) {
		throw new Error(`Failed to complete job ${jobId}: ${error.message}`);
	}
}

async function failJob(
	supabase: SupabaseClient<Database>,
	jobId: string,
	message: string
): Promise<void> {
	const { error } = await supabase
		.from('jobs')
		.update({
			status: 'failed',
			error_message: message.slice(0, 1000),
			finished_at: new Date().toISOString()
		})
		.eq('id', jobId);

	if (error) {
		throw new Error(`Failed to mark job ${jobId} failed: ${error.message}`);
	}
}

async function scoreAndUpdateThreads(
	supabase: SupabaseClient<Database>,
	threads: ThreadRow[]
): Promise<{ updated: number }> {
	if (threads.length === 0) {
		return { updated: 0 };
	}

	const [keywordsResult, subredditResult, commentsResult] = await Promise.all([
		supabase.from('keywords').select('*').eq('active', true),
		supabase.from('subreddits').select('*'),
		supabase.from('thread_comments').select('*').in(
			'thread_id',
			threads.map((thread) => thread.id)
		)
	]);

	if (keywordsResult.error || subredditResult.error || commentsResult.error) {
		throw new Error(
			[
				keywordsResult.error?.message,
				subredditResult.error?.message,
				commentsResult.error?.message
			]
				.filter(Boolean)
				.join('; ')
		);
	}

	const subredditMap = new Map(subredditResult.data.map((row) => [row.name, row]));
	const commentsMap = new Map<string, Database['public']['Tables']['thread_comments']['Row'][]>();

	for (const comment of commentsResult.data) {
		const bucket = commentsMap.get(comment.thread_id) ?? [];
		bucket.push(comment);
		commentsMap.set(comment.thread_id, bucket);
	}

	for (const thread of threads) {
		const score = scoreThreadOpportunity({
			thread,
			comments: (commentsMap.get(thread.id) ?? []).map((comment) => ({
				body: comment.body
			})),
			keywords: keywordsResult.data,
			subreddit: subredditMap.get(thread.subreddit_name) ?? null
		});

		const nextStatus =
			score.opportunityScore >= 60
				? 'qualified'
				: score.opportunityScore < 35 && score.riskLabel === 'high'
					? 'ignored'
					: thread.status === 'drafted' || thread.status === 'approved' || thread.status === 'posted'
						? thread.status
						: 'discovered';

		const { error } = await supabase
			.from('threads')
			.update({
				matched_keywords: score.matchedKeywords as unknown as Json,
				intent_label: score.intentLabel,
				opportunity_score: score.opportunityScore,
				risk_score: score.riskScore,
				risk_label: score.riskLabel,
				fit_score: score.fitScore,
				freshness_score: score.freshnessScore,
				engagement_score: score.engagementScore,
				rule_penalty: score.rulePenalty,
				status: nextStatus,
				ignored_reason:
					nextStatus === 'ignored' ? 'High risk with weak deterministic fit.' : null,
				score_explanation: score.explanation as unknown as Json
			})
			.eq('id', thread.id);

		if (error) {
			throw new Error(`Failed to update scored thread ${thread.id}: ${error.message}`);
		}
	}

	return { updated: threads.length };
}

async function handleDiscoverThreads(
	supabase: SupabaseClient<Database>
): Promise<Json> {
	const settings = await getSettingsMap(supabase);
	const { data: subredditRows, error } = await supabase
		.from('subreddits')
		.select('*')
		.eq('active', true)
		.order('priority', { ascending: false });

	if (error) {
		throw new Error(`Failed to load subreddits for discovery: ${error.message}`);
	}

	const now = Date.now();
	const dueSubreddits = subredditRows.filter((row) => {
		if (!row.last_synced_at) {
			return true;
		}

		const ageDays = (now - new Date(row.last_synced_at).getTime()) / 86_400_000;
		return ageDays >= row.cadence_days;
	});

	const perSubredditLimit = Math.max(
		5,
		Math.floor(settings.discovery_policy.maxThreadsPerRun / Math.max(dueSubreddits.length, 1))
	);
	const discoveredRows: ThreadInsert[] = [];

	for (const subreddit of dueSubreddits) {
		const fetched = await fetchSubredditListings(supabase, subreddit.name, perSubredditLimit);
		discoveredRows.push(...fetched);
		await supabase
			.from('subreddits')
			.update({
				last_synced_at: new Date().toISOString()
			})
			.eq('id', subreddit.id);
	}

	if (discoveredRows.length === 0) {
		return {
			discovered: 0,
			message: 'No subreddits were due for discovery.'
		};
	}

	const { data: inserted, error: upsertError } = await supabase
		.from('threads')
		.upsert(discoveredRows, {
			onConflict: 'reddit_fullname',
			ignoreDuplicates: false
		})
		.select('*');

	if (upsertError) {
		throw new Error(`Failed to upsert discovered threads: ${upsertError.message}`);
	}

	const threadIds = inserted.map((thread) => thread.id);
	await enqueueJob(supabase, 'thread_comment_sync', { threadIds });
	await enqueueJob(supabase, 'refresh_thread_scores', { threadIds });

	return {
		discovered: inserted.length,
		subreddits: dueSubreddits.map((row) => row.name)
	};
}

async function handleCommentSync(
	supabase: SupabaseClient<Database>,
	payload: Record<string, Json>
): Promise<Json> {
	const settings = await getSettingsMap(supabase);
	const requestedIds = parseStringArray(payload.threadIds);
	const threadsQuery =
		requestedIds.length > 0
			? supabase.from('threads').select('*').in('id', requestedIds)
			: supabase
					.from('threads')
					.select('*')
					.in('status', ['discovered', 'qualified', 'drafted'])
					.order('opportunity_score', { ascending: false })
					.limit(20);
	const { data: threads, error } = await threadsQuery;

	if (error) {
		throw new Error(`Failed to load threads for comment sync: ${error.message}`);
	}

	let insertedCount = 0;

	for (const thread of threads) {
		const comments = await fetchThreadComments(
			supabase,
			thread.reddit_post_id,
			settings.discovery_policy.topCommentLimit
		);
		if (comments.length === 0) {
			continue;
		}

		const mapped = comments.map((comment) => ({
			...comment,
			thread_id: thread.id
		}));

		const { error: upsertError } = await supabase.from('thread_comments').upsert(mapped, {
			onConflict: 'reddit_comment_id'
		});

		if (upsertError) {
			throw new Error(`Failed to upsert thread comments: ${upsertError.message}`);
		}

		insertedCount += mapped.length;
	}

	return {
		threadsProcessed: threads.length,
		commentsUpserted: insertedCount
	};
}

async function handleRefreshScores(
	supabase: SupabaseClient<Database>,
	payload: Record<string, Json>
): Promise<Json> {
	const requestedIds = parseStringArray(payload.threadIds);
	const query =
		requestedIds.length > 0
			? supabase.from('threads').select('*').in('id', requestedIds)
			: supabase
					.from('threads')
					.select('*')
					.in('status', ['discovered', 'qualified', 'drafted'])
					.order('thread_created_at', { ascending: false })
					.limit(100);
	const { data: threads, error } = await query;

	if (error) {
		throw new Error(`Failed to load threads for refresh scoring: ${error.message}`);
	}

	return scoreAndUpdateThreads(supabase, threads);
}

async function loadDraftTargets(
	supabase: SupabaseClient<Database>,
	payload: Record<string, Json>
): Promise<ThreadRow[]> {
	const threadIds = parseStringArray(payload.threadIds);

	if (threadIds.length > 0) {
		const { data, error } = await supabase.from('threads').select('*').in('id', threadIds);
		if (error) {
			throw new Error(`Failed to load requested draft targets: ${error.message}`);
		}

		return data;
	}

	const { data: candidateThreads, error } = await supabase
		.from('threads')
		.select('*')
		.eq('status', 'qualified')
		.order('opportunity_score', { ascending: false })
		.limit(12);

	if (error) {
		throw new Error(`Failed to load qualified threads: ${error.message}`);
	}

	const { data: existingDrafts, error: draftError } = await supabase
		.from('drafts')
		.select('thread_id')
		.in(
			'thread_id',
			candidateThreads.map((thread) => thread.id)
		)
		.in('status', ['generated', 'editing', 'approved']);

	if (draftError) {
		throw new Error(`Failed to load existing drafts: ${draftError.message}`);
	}

	const blockedIds = new Set(
		existingDrafts
			.map((draft) => draft.thread_id)
			.filter((threadId): threadId is string => typeof threadId === 'string')
	);

	return candidateThreads.filter((thread) => !blockedIds.has(thread.id)).slice(0, 3);
}

async function handleGenerateDrafts(
	supabase: SupabaseClient<Database>,
	payload: Record<string, Json>
): Promise<Json> {
	const settings = await getSettingsMap(supabase);
	const productProfile = settings.product_profile;
	const targets = await loadDraftTargets(supabase, payload);

	if (targets.length === 0) {
		return {
			generated: 0,
			message: 'No draft targets met the current criteria.'
		};
	}

	const [{ data: subreddits, error: subredditsError }, { data: allComments, error: commentsError }, { data: recentDrafts, error: recentDraftError }] =
		await Promise.all([
			supabase.from('subreddits').select('*'),
			supabase
				.from('thread_comments')
				.select('*')
				.in('thread_id', targets.map((thread) => thread.id)),
			supabase.from('drafts').select('body').order('created_at', { ascending: false }).limit(80)
		]);

	if (subredditsError || commentsError || recentDraftError) {
		throw new Error(
			[
				subredditsError?.message,
				commentsError?.message,
				recentDraftError?.message
			]
				.filter(Boolean)
				.join('; ')
		);
	}

	const subredditMap = new Map(subreddits.map((row) => [row.name, row]));
	const commentsMap = new Map<string, string[]>();
	for (const comment of allComments) {
		const bucket = commentsMap.get(comment.thread_id) ?? [];
		bucket.push(comment.body);
		commentsMap.set(comment.thread_id, bucket);
	}

	let generated = 0;

	for (const thread of targets) {
		const subreddit = subredditMap.get(thread.subreddit_name) ?? null;
		const variants = await generateDraftVariants(supabase, {
			subredditName: thread.subreddit_name,
			rulesSummary: subreddit?.rules_summary ?? null,
			threadTitle: thread.title,
			threadBody: thread.body,
			topComments: (commentsMap.get(thread.id) ?? []).slice(0, 5),
			matchedKeywords: Array.isArray(thread.matched_keywords)
				? thread.matched_keywords
						.map((entry) =>
							typeof entry === 'object' && entry !== null && !Array.isArray(entry) && typeof entry.phrase === 'string'
								? entry.phrase
								: null
						)
						.filter((entry): entry is string => entry !== null)
				: [],
			intentLabel: thread.intent_label,
			riskLabel: thread.risk_label,
			productName: productProfile.productName,
			productDescription: productProfile.productDescription,
			generationTone: settings.generation_policy.tone,
			linksAllowed: subreddit?.allow_links ?? false,
			productMentionAllowed:
				(subreddit?.allow_product_mentions ?? false) &&
				settings.generation_policy.productMentionPolicy === 'when_allowed',
			sourceProductInsight: null,
			answerOnlyMode: true,
			textPostStyle: false,
			recentDraftBodies: recentDrafts.map((row) => row.body),
			mode: 'thread'
		});

		await saveDraftVariants(supabase, {
			threadId: thread.id,
			variants
		});

		generated += variants.length;
	}

	return {
		targets: targets.length,
		generated
	};
}

async function handleSyncMetrics(
	supabase: SupabaseClient<Database>
): Promise<Json> {
	const { data: posts, error } = await supabase
		.from('posts')
		.select('*')
		.not('reddit_thing_id', 'is', null)
		.in('status', ['logged', 'posted'])
		.order('created_at', { ascending: false })
		.limit(40);

	if (error) {
		throw new Error(`Failed to load posts for metric sync: ${error.message}`);
	}

	let synced = 0;

	for (const post of posts) {
		if (!post.reddit_thing_id) {
			continue;
		}

		const metrics = await fetchThingMetrics(supabase, post.reddit_thing_id);
		const { error: metricError } = await supabase.from('metrics').insert({
			post_id: post.id,
			upvotes: metrics.upvotes,
			comments: metrics.comments,
			clicks: 0,
			signups: 0,
			notes: 'Synced from Reddit API'
		});

		if (metricError) {
			throw new Error(`Failed to insert metrics snapshot: ${metricError.message}`);
		}

		synced += 1;
	}

	return {
		synced
	};
}

async function handleAuditToContent(
	supabase: SupabaseClient<Database>,
	payload: Record<string, Json>
): Promise<Json> {
	const insight = typeof payload.insight === 'string' ? payload.insight.trim() : '';
	const subredditName = typeof payload.subredditName === 'string' ? payload.subredditName : 'Entrepreneur';
	const rulesSummary = typeof payload.rulesSummary === 'string' ? payload.rulesSummary : null;

	if (!insight) {
		throw new Error('audit_to_content requires an insight payload.');
	}

	const settings = await getSettingsMap(supabase);
	const { data: subreddit } = await supabase
		.from('subreddits')
		.select('*')
		.eq('name', subredditName)
		.maybeSingle();
	const { data: recentDrafts } = await supabase
		.from('drafts')
		.select('body')
		.order('created_at', { ascending: false })
		.limit(80);

	const variants = await generateDraftVariants(supabase, {
		subredditName,
		rulesSummary: rulesSummary ?? subreddit?.rules_summary ?? null,
		threadTitle: insight,
		threadBody: insight,
		topComments: [],
		matchedKeywords: [],
		intentLabel: 'growth_discussion',
		riskLabel: 'medium',
		productName: settings.product_profile.productName,
		productDescription: settings.product_profile.productDescription,
		generationTone: settings.generation_policy.tone,
		linksAllowed: subreddit?.allow_links ?? false,
		productMentionAllowed:
			(subreddit?.allow_product_mentions ?? false) &&
			settings.generation_policy.productMentionPolicy === 'when_allowed',
		sourceProductInsight: insight,
		answerOnlyMode: false,
		textPostStyle: true,
		recentDraftBodies: (recentDrafts ?? []).map((row) => row.body),
		mode: 'insight'
	});

	await saveDraftVariants(supabase, {
		threadId: null,
		variants
	});

	return {
		generated: variants.length,
		subreddit: subredditName
	};
}

async function processJob(
	supabase: SupabaseClient<Database>,
	job: JobRecord
): Promise<Json> {
	const payload = parsePayloadObject(job.payload);

	switch (job.job_type) {
		case 'discover_threads':
			return handleDiscoverThreads(supabase);
		case 'thread_comment_sync':
			return handleCommentSync(supabase, payload);
		case 'refresh_thread_scores':
			return handleRefreshScores(supabase, payload);
		case 'generate_drafts':
			return handleGenerateDrafts(supabase, payload);
		case 'sync_post_metrics':
			return handleSyncMetrics(supabase);
		case 'audit_to_content':
			return handleAuditToContent(supabase, payload);
		default: {
			const unreachable: never = job.job_type;
			throw new Error(`Unknown job type: ${unreachable}`);
		}
	}
}

async function shouldScheduleJob(
	supabase: SupabaseClient<Database>,
	type: JobType,
	intervalMinutes: number
): Promise<boolean> {
	const { data, error } = await supabase
		.from('jobs')
		.select('created_at, status')
		.eq('job_type', type)
		.in('status', ['queued', 'running', 'completed'])
		.order('created_at', { ascending: false })
		.limit(1)
		.maybeSingle();

	if (error) {
		throw new Error(`Failed to inspect schedule for ${type}: ${error.message}`);
	}

	if (!data) {
		return true;
	}

	const lastCreated = new Date(data.created_at).getTime();
	return Date.now() - lastCreated >= intervalMinutes * 60_000;
}

export async function scheduleRecurringJobs(
	supabase: SupabaseClient<Database>
): Promise<void> {
	const settings = await getSettingsMap(supabase);

	if (!settings.job_policy.automaticMode) {
		return;
	}

	const jobsToSchedule: Array<{ type: JobType; intervalMinutes: number }> = [
		{ type: 'discover_threads', intervalMinutes: settings.discovery_policy.intervalMinutes },
		{
			type: 'refresh_thread_scores',
			intervalMinutes: settings.discovery_policy.refreshScoresIntervalMinutes
		},
		{
			type: 'thread_comment_sync',
			intervalMinutes: settings.discovery_policy.commentSyncIntervalMinutes
		},
		{
			type: 'sync_post_metrics',
			intervalMinutes: settings.discovery_policy.metricsSyncIntervalMinutes
		},
		{
			type: 'generate_drafts',
			intervalMinutes: settings.discovery_policy.refreshScoresIntervalMinutes
		}
	];

	for (const job of jobsToSchedule) {
		if (await shouldScheduleJob(supabase, job.type, job.intervalMinutes)) {
			await enqueueJob(supabase, job.type);
		}
	}
}

export async function processNextQueuedJob(
	supabase: SupabaseClient<Database>,
	workerName: string
): Promise<WorkerResult | null> {
	const job = await claimNextJob(supabase, workerName);

	if (!job) {
		return null;
	}

	try {
		const result = await processJob(supabase, job);
		await completeJob(supabase, job.id, result);
		return {
			ok: true,
			jobId: job.id,
			jobType: job.job_type,
			result
		};
	} catch (error) {
		const message = error instanceof Error ? error.message : 'Unknown job failure';
		await failJob(supabase, job.id, message);
		return {
			ok: false,
			jobId: job.id,
			jobType: job.job_type,
			result: {
				error: message
			}
		};
	}
}

export async function runWorkerLoop(
	supabase: SupabaseClient<Database>,
	workerName: string,
	options?: { once?: boolean; pollSeconds?: number }
): Promise<void> {
	const pollSeconds = options?.pollSeconds ?? 30;

	while (true) {
		await scheduleRecurringJobs(supabase);
		const result = await processNextQueuedJob(supabase, workerName);

		if (options?.once) {
			return;
		}

		if (!result) {
			await sleep(pollSeconds * 1000);
		}
	}
}
