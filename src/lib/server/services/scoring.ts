import type { Database } from '$server/database.types';
import type { MatchedKeyword, ScoreExplanation } from '$types/domain';
import { clamp } from '$utils/format';
import { normalizeText } from '$utils/text';

type ThreadInsert = Database['public']['Tables']['threads']['Insert'];
type ThreadRow = Database['public']['Tables']['threads']['Row'];
type KeywordRow = Database['public']['Tables']['keywords']['Row'];
type SubredditRow = Database['public']['Tables']['subreddits']['Row'];
type CommentRow = Database['public']['Tables']['thread_comments']['Insert'];

const advicePatterns: Array<{ pattern: RegExp; intent: ThreadRow['intent_label']; boost: number }> = [
	{ pattern: /\bhow do i\b|\bwhat should i do\b|\bany advice\b|\bneed help\b/i, intent: 'advice_request', boost: 22 },
	{ pattern: /\bpricing\b|\bcharge\b|\bprice point\b/i, intent: 'pricing_feedback', boost: 20 },
	{ pattern: /\blanding page\b|\bhomepage\b|\bcopy feedback\b/i, intent: 'landing_page_feedback', boost: 20 },
	{ pattern: /\bgrowth\b|\bacquisition\b|\bdistribution\b/i, intent: 'growth_discussion', boost: 18 },
	{ pattern: /\bbuilding in public\b|\bshipping updates\b/i, intent: 'build_in_public', boost: 16 },
	{ pattern: /\btool for\b|\blooking for a tool\b|\bsoftware recommendation\b/i, intent: 'tool_request', boost: 18 }
];

function matchKeywords(
	text: string,
	keywords: KeywordRow[],
	section: MatchedKeyword['section']
): { score: number; matches: MatchedKeyword[] } {
	const normalized = normalizeText(text);
	const matches: MatchedKeyword[] = [];
	let score = 0;

	for (const keyword of keywords) {
		if (!keyword.active) {
			continue;
		}

		const phrase = normalizeText(keyword.phrase);
		if (!phrase || !normalized.includes(phrase)) {
			continue;
		}

		score += keyword.weight;
		matches.push({
			phrase: keyword.phrase,
			weight: keyword.weight,
			section,
			intentCategory: keyword.intent_category
		});
	}

	return { score, matches };
}

function calculateFreshnessScore(threadCreatedAt: string): number {
	const ageHours = Math.max(1, (Date.now() - new Date(threadCreatedAt).getTime()) / 3_600_000);

	if (ageHours <= 6) {
		return 96;
	}

	if (ageHours <= 24) {
		return 82;
	}

	if (ageHours <= 72) {
		return 64;
	}

	if (ageHours <= 168) {
		return 38;
	}

	return 12;
}

function calculateEngagementScore(upvotes: number, comments: number): number {
	const scoreWindow = upvotes >= 2 && upvotes <= 140 ? 1 : 0.65;
	const commentWindow = comments >= 2 && comments <= 45 ? 1 : comments > 45 ? 0.7 : 0.55;
	return clamp(Math.round((scoreWindow * 52 + commentWindow * 48) * 100 / 100), 0, 100);
}

function calculateFitScore(subreddit: SubredditRow | null): number {
	if (!subreddit) {
		return 38;
	}

	let score = 48 + Math.round(subreddit.priority * 0.42);

	if (subreddit.active) {
		score += 10;
	}

	if (subreddit.text_post_only) {
		score -= 4;
	}

	return clamp(score, 0, 100);
}

function calculateRulePenalty(subreddit: SubredditRow | null, snapshotText: string): { penalty: number; selfPromoPenalty: number } {
	if (!subreddit?.rules_summary) {
		return { penalty: 0, selfPromoPenalty: 0 };
	}

	const rules = normalizeText(subreddit.rules_summary);
	let penalty = 0;
	let selfPromoPenalty = 0;

	if (rules.includes('no self promotion') || rules.includes('no self promo')) {
		selfPromoPenalty += 20;
	}

	if (rules.includes('no links') || rules.includes('no external links')) {
		penalty += 18;
	}

	if (rules.includes('case study only') || rules.includes('no marketing')) {
		penalty += 12;
	}

	if (/https?:\/\//i.test(snapshotText)) {
		penalty += 8;
	}

	return {
		penalty: clamp(penalty + selfPromoPenalty, 0, 100),
		selfPromoPenalty: clamp(selfPromoPenalty, 0, 100)
	};
}

function inferIntent(text: string, keywordMatches: MatchedKeyword[]): { label: ThreadRow['intent_label']; score: number } {
	const normalized = normalizeText(text);
	let best: { label: ThreadRow['intent_label']; score: number } = {
		label: 'low_fit',
		score: 8
	};

	for (const pattern of advicePatterns) {
		if (pattern.pattern.test(normalized) && pattern.boost > best.score) {
			best = { label: pattern.intent, score: pattern.boost };
		}
	}

	for (const match of keywordMatches) {
		if (match.weight > best.score) {
			best = {
				label: match.intentCategory,
				score: match.weight
			};
		}
	}

	return best;
}

function buildWhyLists(explanation: ScoreExplanation, intent: ThreadRow['intent_label']): Pick<ScoreExplanation, 'whyHigh' | 'whyLow'> {
	const whyHigh: string[] = [];
	const whyLow: string[] = [];

	if (explanation.keywordScore >= 65) {
		whyHigh.push('Keyword overlap is strong across the title and body.');
	} else {
		whyLow.push('Keyword overlap with your tracked demand terms is limited.');
	}

	if (explanation.freshnessScore >= 70) {
		whyHigh.push('The thread is still fresh enough for a timely response.');
	} else {
		whyLow.push('The thread is aging out of the high-attention window.');
	}

	if (explanation.engagementScore >= 60) {
		whyHigh.push('Engagement is in a reply-friendly range, not dead and not saturated.');
	} else {
		whyLow.push('Engagement signals are outside the sweet spot.');
	}

	if (!intent) {
		whyLow.push('Intent could not be confidently classified.');
		return { whyHigh, whyLow };
	}

	if (intent === 'low_fit') {
		whyLow.push('The intent looks weak for product-adjacent founder advice.');
	} else {
		whyHigh.push(`Intent maps cleanly to ${intent.replaceAll('_', ' ')}.`);
	}

	if (explanation.rulePenalty >= 18) {
		whyLow.push('Subreddit rules suggest elevated self-promo sensitivity.');
	}

	return { whyHigh, whyLow };
}

export function scoreThreadOpportunity(input: {
	thread: Pick<
		ThreadRow,
		'title' | 'body' | 'thread_created_at' | 'upvote_score' | 'comment_count' | 'external_url'
	>;
	comments: Array<Pick<CommentRow, 'body'>>;
	keywords: KeywordRow[];
	subreddit: SubredditRow | null;
}): {
	opportunityScore: number;
	intentLabel: ThreadRow['intent_label'];
	riskScore: number;
	riskLabel: ThreadRow['risk_label'];
	fitScore: number;
	freshnessScore: number;
	engagementScore: number;
	rulePenalty: number;
	matchedKeywords: MatchedKeyword[];
	explanation: ScoreExplanation;
} {
	const titleMatches = matchKeywords(input.thread.title, input.keywords, 'title');
	const bodyMatches = matchKeywords(input.thread.body ?? '', input.keywords, 'body');
	const commentMatches = matchKeywords(
		input.comments.map((comment) => comment.body).join(' '),
		input.keywords,
		'comment'
	);
	const matchedKeywords = [...titleMatches.matches, ...bodyMatches.matches, ...commentMatches.matches];
	const keywordScore = clamp(
		Math.round(titleMatches.score * 0.5 + bodyMatches.score * 0.35 + commentMatches.score * 0.15),
		0,
		100
	);
	const intent = inferIntent(`${input.thread.title}\n${input.thread.body ?? ''}`, matchedKeywords);
	const freshnessScore = calculateFreshnessScore(input.thread.thread_created_at);
	const engagementScore = calculateEngagementScore(
		input.thread.upvote_score ?? 0,
		input.thread.comment_count ?? 0
	);
	const fitScore = calculateFitScore(input.subreddit);
	const discussionPotential = clamp(
		Math.round(
			(input.thread.comment_count > 4 ? 50 : 25) +
				(/\?/.test(input.thread.title) ? 18 : 0) +
				(/\banyone\b|\bhow\b|\bwhat\b/i.test(input.thread.title) ? 18 : 0)
		),
		0,
		100
	);
	const pricingFitScore = /\bprice|pricing|conversion|signup|landing page|trial\b/i.test(
		`${input.thread.title} ${input.thread.body ?? ''}`
	)
		? 82
		: 36;
	const { penalty: rulePenalty, selfPromoPenalty } = calculateRulePenalty(
		input.subreddit,
		`${input.thread.title} ${input.thread.body ?? ''} ${input.thread.external_url ?? ''}`
	);

	const riskScore = clamp(Math.round(rulePenalty * 0.7 + selfPromoPenalty * 0.3), 0, 100);
	const riskLabel =
		riskScore >= 67 ? 'high' : riskScore >= 38 ? ('medium' as const) : ('low' as const);
	const adviceScore = intent.score;
	const opportunityScore = clamp(
		Math.round(
			keywordScore * 0.24 +
				adviceScore * 0.18 +
				freshnessScore * 0.16 +
				engagementScore * 0.14 +
				fitScore * 0.12 +
				discussionPotential * 0.08 +
				pricingFitScore * 0.08 -
				rulePenalty * 0.16
		),
		0,
		100
	);

	const explanation: ScoreExplanation = {
		keywordScore,
		adviceScore,
		freshnessScore,
		engagementScore,
		fitScore,
		discussionPotential,
		selfPromoPenalty,
		rulePenalty,
		pricingFitScore,
		whyHigh: [],
		whyLow: []
	};

	const why = buildWhyLists(explanation, intent.label);
	explanation.whyHigh = why.whyHigh;
	explanation.whyLow = why.whyLow;

	return {
		opportunityScore,
		intentLabel: intent.label,
		riskScore,
		riskLabel,
		fitScore,
		freshnessScore,
		engagementScore,
		rulePenalty,
		matchedKeywords,
		explanation
	};
}
