import type { DraftStatus, DraftType, IntentLabel, JobType, PlaybookCategory, RiskLabel } from '$server/database.types';

export const intentOptions: Array<{ value: IntentLabel; label: string }> = [
	{ value: 'advice_request', label: 'Advice request' },
	{ value: 'pricing_feedback', label: 'Pricing feedback' },
	{ value: 'landing_page_feedback', label: 'Landing page' },
	{ value: 'growth_discussion', label: 'Growth discussion' },
	{ value: 'build_in_public', label: 'Build in public' },
	{ value: 'tool_request', label: 'Tool request' },
	{ value: 'low_fit', label: 'Low fit' }
];

export const riskOptions: Array<{ value: RiskLabel; label: string }> = [
	{ value: 'low', label: 'Low risk' },
	{ value: 'medium', label: 'Medium risk' },
	{ value: 'high', label: 'High risk' }
];

export const draftTypeOptions: Array<{ value: DraftType; label: string }> = [
	{ value: 'comment_reply', label: 'Comment reply' },
	{ value: 'text_post', label: 'Text post' },
	{ value: 'founder_post', label: 'Founder post' },
	{ value: 'teardown_post', label: 'Teardown' }
];

export const draftStatusOptions: Array<{ value: DraftStatus; label: string }> = [
	{ value: 'generated', label: 'Generated' },
	{ value: 'editing', label: 'Editing' },
	{ value: 'approved', label: 'Approved' },
	{ value: 'rejected', label: 'Rejected' },
	{ value: 'posted', label: 'Posted' }
];

export const playbookCategories: Array<{ value: PlaybookCategory; label: string }> = [
	{ value: 'winning_hook', label: 'Winning hooks' },
	{ value: 'banned_phrase', label: 'Banned phrases' },
	{ value: 'cta_style', label: 'CTA styles' },
	{ value: 'subreddit_note', label: 'Subreddit notes' },
	{ value: 'good_example', label: 'Good examples' },
	{ value: 'bad_example', label: 'Bad examples' },
	{ value: 'prompt_note', label: 'Prompt notes' },
	{ value: 'insight', label: 'Insights' }
];

export const jobTypeLabels: Record<JobType, string> = {
	discover_threads: 'Discover threads',
	refresh_thread_scores: 'Refresh scores',
	generate_drafts: 'Generate drafts',
	sync_post_metrics: 'Sync metrics',
	thread_comment_sync: 'Comment sync',
	audit_to_content: 'Insight to content'
};

export const bannedPhraseMatchers = [
	'i built this',
	'check it out',
	'game changer',
	'would love feedback',
	'revolutionary'
];

export const defaultQualityThreshold = 74;
