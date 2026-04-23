import type {
	DraftStatus,
	DraftType,
	ExecutionMode,
	IntentLabel,
	JobStatus,
	JobType,
	Json,
	PlaybookCategory,
	PostKind,
	PostStatus,
	RiskLabel,
	ThreadStatus
} from '$server/database.types';

export interface ScoreExplanation {
	keywordScore: number;
	adviceScore: number;
	freshnessScore: number;
	engagementScore: number;
	fitScore: number;
	discussionPotential: number;
	selfPromoPenalty: number;
	rulePenalty: number;
	pricingFitScore: number;
	whyHigh: string[];
	whyLow: string[];
}

export interface MatchedKeyword {
	phrase: string;
	weight: number;
	section: 'title' | 'body' | 'comment';
	intentCategory: IntentLabel;
}

export interface QualitySignals {
	qualityScore: number;
	confidenceScore: number;
	safetyScore: number;
	hookScore: number;
	specificityScore: number;
	salesinessScore: number;
	reasoningSummary: string;
	flags: string[];
}

export interface DraftVariantPayload extends QualitySignals {
	title: string | null;
	body: string;
	draftType: DraftType;
	variantIndex: number;
	mentionProduct: boolean;
	includeLink: boolean;
	ctaType: string | null;
	openingVariants: string[];
	selectedOpening: string | null;
	critique: string;
}

export interface DashboardStat {
	label: string;
	value: number;
	changeLabel: string;
	accent: 'brand' | 'neutral' | 'warning';
}

export interface TopSubredditPerformance {
	subreddit_name: string;
	opportunity_count: number;
	posted_count: number;
	approval_rate: number;
	avg_score: number;
}

export interface JobQueueItem {
	id: string;
	job_type: JobType;
	status: JobStatus;
	created_at: string;
	started_at: string | null;
	finished_at: string | null;
	error_message: string | null;
}

export interface OpportunityFilters {
	search: string;
	intent: IntentLabel | 'all';
	risk: RiskLabel | 'all';
	status: ThreadStatus | 'all';
	subreddit: string;
}

export interface DraftFilters {
	status: DraftStatus | 'all';
	type: DraftType | 'all';
	query: string;
}

export interface SettingsMap {
	product_profile: {
		productName: string;
		productDescription: string;
		targetCustomer: string;
		productUrl: string;
	};
	generation_policy: {
		provider: 'deepseek';
		model: string;
		tone: 'casual' | 'analytical' | 'operator' | 'founder';
		qualityThreshold: number;
		defaultCta: string;
		linksPolicy: 'never' | 'when_allowed';
		productMentionPolicy: 'never' | 'when_allowed';
	};
	publishing_policy: {
		manualOnlyMode: boolean;
		publishEnabled: boolean;
		allowCommentPublishing: boolean;
		allowTextPostPublishing: boolean;
		dryRun: boolean;
		dailyPostLimit: number;
		dailyCommentLimit: number;
	};
	discovery_policy: {
		intervalMinutes: number;
		refreshScoresIntervalMinutes: number;
		commentSyncIntervalMinutes: number;
		metricsSyncIntervalMinutes: number;
		maxThreadsPerRun: number;
		topCommentLimit: number;
	};
	job_policy: {
		automaticMode: boolean;
		workerPollSeconds: number;
	};
	reddit_oauth: {
		username: string | null;
		scope: string[];
		refreshTokenStored: boolean;
		lastConnectedAt: string | null;
		lastRateLimit: {
			remaining: number | null;
			resetSeconds: number | null;
			used: number | null;
			recordedAt: string | null;
		};
	};
}

export interface DraftPublishRequest {
	draftId: string;
	postKind: PostKind;
	executionMode: ExecutionMode;
	subredditName: string;
	threadId: string | null;
	title: string | null;
	body: string;
}

export interface AnalyticsSeriesPoint {
	label: string;
	value: number;
}

export interface AnalyticsSummary {
	scansPerDay: AnalyticsSeriesPoint[];
	qualifiedPerDay: AnalyticsSeriesPoint[];
	draftsPerDay: AnalyticsSeriesPoint[];
	approvalsPerDay: AnalyticsSeriesPoint[];
	postedPerDay: AnalyticsSeriesPoint[];
	bestSubreddits: TopSubredditPerformance[];
	bestDraftStyles: Array<{ draft_type: DraftType; posted_count: number; approval_rate: number }>;
	latestMetrics: Array<{
		post_id: string;
		subreddit_name: string;
		post_kind: PostKind;
		posted_at: string | null;
		upvotes: number;
		comments: number;
		clicks: number;
		signups: number;
		status: PostStatus;
	}>;
}

export interface WorkerResult {
	ok: boolean;
	jobId: string;
	jobType: JobType;
	result: Json;
}

export interface PlaybookRecord {
	id: string;
	category: PlaybookCategory;
	title: string;
	body: string;
	subreddit_name: string | null;
	created_at: string;
	updated_at: string;
}
