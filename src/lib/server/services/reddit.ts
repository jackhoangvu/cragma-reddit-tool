import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '$server/database.types';
import { envBoolean, requireEnv } from '$server/env';
import { getSettingsMap, saveOpaqueSetting, saveSetting } from '$server/settings';

interface RedditTokenPayload {
	accessToken: string;
	refreshToken: string;
	expiresAt: string;
	scope: string[];
	tokenType: string;
}

interface RedditIdentityResponse {
	name: string;
}

interface RedditListingChildData {
	name: string;
	id: string;
	subreddit: string;
	title: string;
	selftext: string;
	author: string;
	permalink: string;
	url_overridden_by_dest?: string;
	created_utc: number;
	score: number;
	num_comments: number;
}

interface RedditCommentData {
	id: string;
	author: string;
	body: string;
	score: number;
	created_utc: number;
}

interface RedditListingResponse<T> {
	data: {
		children: Array<{
			kind: string;
			data: T;
		}>;
	};
}

interface RedditTokenResponse {
	access_token: string;
	token_type: string;
	expires_in: number;
	scope: string;
	refresh_token?: string;
}

interface RateState {
	lastRequestAt: number;
	remaining: number | null;
	resetSeconds: number | null;
}

const rateState: RateState = {
	lastRequestAt: 0,
	remaining: null,
	resetSeconds: null
};

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildUserAgent(): string {
	return requireEnv('REDDIT_USER_AGENT');
}

function buildAuthorizationUrl(state: string): string {
	const url = new URL('https://www.reddit.com/api/v1/authorize');
	url.searchParams.set('client_id', requireEnv('REDDIT_CLIENT_ID'));
	url.searchParams.set('response_type', 'code');
	url.searchParams.set('state', state);
	url.searchParams.set('redirect_uri', requireEnv('REDDIT_REDIRECT_URI'));
	url.searchParams.set('duration', 'permanent');
	url.searchParams.set('scope', 'identity read submit');
	return url.toString();
}

async function getStoredTokenPayload(
	supabase: SupabaseClient<Database>
): Promise<RedditTokenPayload | null> {
	const { data, error } = await supabase
		.from('settings')
		.select('value')
		.eq('key', 'reddit_oauth_secret')
		.maybeSingle();

	if (error) {
		throw new Error(`Failed to read Reddit OAuth secret: ${error.message}`);
	}

	if (!data?.value || typeof data.value !== 'object' || Array.isArray(data.value)) {
		return null;
	}

	const value = data.value as Record<string, Json>;

	if (
		typeof value.accessToken !== 'string' ||
		typeof value.refreshToken !== 'string' ||
		typeof value.expiresAt !== 'string'
	) {
		return null;
	}

	return {
		accessToken: value.accessToken,
		refreshToken: value.refreshToken,
		expiresAt: value.expiresAt,
		scope: Array.isArray(value.scope)
			? value.scope.filter((entry): entry is string => typeof entry === 'string')
			: [],
		tokenType: typeof value.tokenType === 'string' ? value.tokenType : 'bearer'
	};
}

async function persistTokenPayload(
	supabase: SupabaseClient<Database>,
	payload: RedditTokenPayload,
	username: string | null
): Promise<void> {
	await saveOpaqueSetting(supabase, 'reddit_oauth_secret', {
		accessToken: payload.accessToken,
		refreshToken: payload.refreshToken,
		expiresAt: payload.expiresAt,
		scope: payload.scope,
		tokenType: payload.tokenType
	});

	const settings = await getSettingsMap(supabase);
	await saveSetting(supabase, 'reddit_oauth', {
		...settings.reddit_oauth,
		username,
		scope: payload.scope,
		refreshTokenStored: true,
		lastConnectedAt: new Date().toISOString()
	});
}

async function throttle(): Promise<void> {
	const minInterval = 1200;
	const elapsed = Date.now() - rateState.lastRequestAt;

	if (elapsed < minInterval) {
		await sleep(minInterval - elapsed);
	}

	if (rateState.remaining !== null && rateState.remaining <= 1 && rateState.resetSeconds) {
		await sleep(rateState.resetSeconds * 1000);
	}
}

async function recordRateLimit(
	supabase: SupabaseClient<Database>,
	headers: Headers
): Promise<void> {
	const remaining = headers.get('x-ratelimit-remaining');
	const used = headers.get('x-ratelimit-used');
	const reset = headers.get('x-ratelimit-reset');

	rateState.lastRequestAt = Date.now();
	rateState.remaining = remaining ? Number(remaining) : null;
	rateState.resetSeconds = reset ? Number(reset) : null;

	const settings = await getSettingsMap(supabase);
	await saveSetting(supabase, 'reddit_oauth', {
		...settings.reddit_oauth,
		lastRateLimit: {
			remaining: remaining ? Number(remaining) : null,
			resetSeconds: reset ? Number(reset) : null,
			used: used ? Number(used) : null,
			recordedAt: new Date().toISOString()
		}
	});
}

async function refreshAccessToken(
	supabase: SupabaseClient<Database>,
	refreshToken: string
): Promise<RedditTokenPayload> {
	const auth = Buffer.from(
		`${requireEnv('REDDIT_CLIENT_ID')}:${requireEnv('REDDIT_CLIENT_SECRET')}`
	).toString('base64');
	const response = await fetch('https://www.reddit.com/api/v1/access_token', {
		method: 'POST',
		headers: {
			Authorization: `Basic ${auth}`,
			'Content-Type': 'application/x-www-form-urlencoded',
			'User-Agent': buildUserAgent()
		},
		body: new URLSearchParams({
			grant_type: 'refresh_token',
			refresh_token: refreshToken
		}).toString()
	});

	if (!response.ok) {
		const detail = await response.text();
		throw new Error(`Failed to refresh Reddit token: ${detail}`);
	}

	const payload = (await response.json()) as RedditTokenResponse;
	const current = await getStoredTokenPayload(supabase);

	if (!current) {
		throw new Error('Reddit token refresh succeeded but no stored token state was found.');
	}

	return {
		accessToken: payload.access_token,
		refreshToken: current.refreshToken,
		expiresAt: new Date(Date.now() + payload.expires_in * 1000).toISOString(),
		scope: payload.scope.split(' ').filter(Boolean),
		tokenType: payload.token_type
	};
}

async function getAccessToken(supabase: SupabaseClient<Database>): Promise<string> {
	const stored = await getStoredTokenPayload(supabase);

	if (!stored) {
		throw new Error('Reddit is not connected. Complete OAuth setup in Settings.');
	}

	const expiresAt = new Date(stored.expiresAt).getTime();

	if (expiresAt - Date.now() > 60_000) {
		return stored.accessToken;
	}

	const refreshed = await refreshAccessToken(supabase, stored.refreshToken);
	const identity = await fetchRedditIdentity(supabase, refreshed.accessToken);
	await persistTokenPayload(supabase, refreshed, identity.name);
	return refreshed.accessToken;
}

async function fetchRedditIdentity(
	supabase: SupabaseClient<Database>,
	accessToken: string
): Promise<RedditIdentityResponse> {
	const response = await fetch('https://oauth.reddit.com/api/v1/me', {
		headers: {
			Authorization: `Bearer ${accessToken}`,
			'User-Agent': buildUserAgent()
		}
	});

	if (!response.ok) {
		throw new Error(`Failed to fetch Reddit identity: ${await response.text()}`);
	}

	await recordRateLimit(supabase, response.headers);
	return (await response.json()) as RedditIdentityResponse;
}

async function redditRequest<T>(
	supabase: SupabaseClient<Database>,
	path: string,
	init?: RequestInit
): Promise<T> {
	await throttle();

	const accessToken = await getAccessToken(supabase);
	const response = await fetch(`https://oauth.reddit.com${path}`, {
		...init,
		headers: {
			Authorization: `Bearer ${accessToken}`,
			'User-Agent': buildUserAgent(),
			...(init?.headers ?? {})
		}
	});

	await recordRateLimit(supabase, response.headers);

	if (!response.ok) {
		throw new Error(`Reddit request failed for ${path}: ${await response.text()}`);
	}

	return (await response.json()) as T;
}

export function getRedditAuthorizationUrl(state: string): string {
	return buildAuthorizationUrl(state);
}

export async function exchangeCodeForRedditTokens(
	supabase: SupabaseClient<Database>,
	code: string
): Promise<void> {
	const auth = Buffer.from(
		`${requireEnv('REDDIT_CLIENT_ID')}:${requireEnv('REDDIT_CLIENT_SECRET')}`
	).toString('base64');

	const response = await fetch('https://www.reddit.com/api/v1/access_token', {
		method: 'POST',
		headers: {
			Authorization: `Basic ${auth}`,
			'Content-Type': 'application/x-www-form-urlencoded',
			'User-Agent': buildUserAgent()
		},
		body: new URLSearchParams({
			grant_type: 'authorization_code',
			code,
			redirect_uri: requireEnv('REDDIT_REDIRECT_URI')
		}).toString()
	});

	if (!response.ok) {
		throw new Error(`Failed to exchange Reddit auth code: ${await response.text()}`);
	}

	const payload = (await response.json()) as RedditTokenResponse;

	if (!payload.refresh_token) {
		throw new Error('Reddit did not return a refresh token. Ensure duration=permanent.');
	}

	const tokenPayload: RedditTokenPayload = {
		accessToken: payload.access_token,
		refreshToken: payload.refresh_token,
		expiresAt: new Date(Date.now() + payload.expires_in * 1000).toISOString(),
		scope: payload.scope.split(' ').filter(Boolean),
		tokenType: payload.token_type
	};

	const identity = await fetchRedditIdentity(supabase, tokenPayload.accessToken);
	await persistTokenPayload(supabase, tokenPayload, identity.name);
}

export async function fetchSubredditListings(
	supabase: SupabaseClient<Database>,
	subredditName: string,
	limit: number
): Promise<Database['public']['Tables']['threads']['Insert'][]> {
	const listing = await redditRequest<RedditListingResponse<RedditListingChildData>>(
		supabase,
		`/r/${subredditName}/new.json?raw_json=1&limit=${limit}`
	);

	return listing.data.children
		.filter((entry) => entry.kind === 't3')
		.map((entry) => ({
			reddit_fullname: entry.data.name,
			reddit_post_id: entry.data.id,
			subreddit_name: entry.data.subreddit,
			title: entry.data.title,
			body: entry.data.selftext || null,
			author_name: entry.data.author || null,
			permalink: `https://reddit.com${entry.data.permalink}`,
			external_url: entry.data.url_overridden_by_dest ?? null,
			thread_created_at: new Date(entry.data.created_utc * 1000).toISOString(),
			fetched_at: new Date().toISOString(),
			upvote_score: entry.data.score,
			comment_count: entry.data.num_comments,
			thread_snapshot: entry.data as unknown as Json
		}));
}

export async function fetchThreadComments(
	supabase: SupabaseClient<Database>,
	postId: string,
	limit: number
): Promise<Database['public']['Tables']['thread_comments']['Insert'][]> {
	const response = await redditRequest<
		[RedditListingResponse<RedditListingChildData>, RedditListingResponse<RedditCommentData>]
	>(supabase, `/comments/${postId}.json?raw_json=1&limit=${limit}&sort=top`);

	const commentsListing = response[1];

	return commentsListing.data.children
		.filter((entry) => entry.kind === 't1' && typeof entry.data.body === 'string' && entry.data.body.length > 0)
		.map((entry) => ({
			thread_id: '',
			reddit_comment_id: entry.data.id,
			author_name: entry.data.author || null,
			body: entry.data.body,
			score: entry.data.score,
			created_at_remote: new Date(entry.data.created_utc * 1000).toISOString(),
			snapshot: entry.data as unknown as Json
		}));
}

export async function fetchThingMetrics(
	supabase: SupabaseClient<Database>,
	fullname: string
): Promise<{ upvotes: number; comments: number; snapshot: Json }> {
	const listing = await redditRequest<RedditListingResponse<RedditListingChildData | RedditCommentData>>(
		supabase,
		`/api/info.json?raw_json=1&id=${encodeURIComponent(fullname)}`
	);

	const first = listing.data.children[0];
	if (!first) {
		return { upvotes: 0, comments: 0, snapshot: {} };
	}

	const snapshot = first.data as unknown as Json;

	if (first.kind === 't3') {
		const link = first.data as RedditListingChildData;
		return { upvotes: link.score, comments: link.num_comments, snapshot };
	}

	const comment = first.data as RedditCommentData;
	return { upvotes: comment.score, comments: 0, snapshot };
}

async function redditFormPost(
	supabase: SupabaseClient<Database>,
	path: string,
	payload: Record<string, string>
): Promise<Json> {
	await throttle();

	const accessToken = await getAccessToken(supabase);
	const response = await fetch(`https://oauth.reddit.com${path}`, {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${accessToken}`,
			'Content-Type': 'application/x-www-form-urlencoded',
			'User-Agent': buildUserAgent()
		},
		body: new URLSearchParams(payload).toString()
	});

	await recordRateLimit(supabase, response.headers);

	if (!response.ok) {
		throw new Error(`Reddit write failed for ${path}: ${await response.text()}`);
	}

	return (await response.json()) as Json;
}

export async function submitTextPost(
	supabase: SupabaseClient<Database>,
	input: {
		subreddit: string;
		title: string;
		body: string;
	}
): Promise<{ mode: 'dry_run' | 'posted'; response: Json }> {
	if (!envBoolean('REDDIT_POSTING_ENABLED')) {
		throw new Error('Reddit posting is disabled by environment.');
	}

	if (envBoolean('REDDIT_DRY_RUN', true)) {
		return {
			mode: 'dry_run',
			response: {
				title: input.title,
				body: input.body,
				subreddit: input.subreddit,
				dryRun: true
			}
		};
	}

	const response = await redditFormPost(supabase, '/api/submit', {
		api_type: 'json',
		sr: input.subreddit,
		kind: 'self',
		title: input.title,
		text: input.body,
		resubmit: 'true'
	});

	return { mode: 'posted', response };
}

export async function submitComment(
	supabase: SupabaseClient<Database>,
	input: {
		thingId: string;
		body: string;
	}
): Promise<{ mode: 'dry_run' | 'posted'; response: Json }> {
	if (!envBoolean('REDDIT_POSTING_ENABLED')) {
		throw new Error('Reddit posting is disabled by environment.');
	}

	if (envBoolean('REDDIT_DRY_RUN', true)) {
		return {
			mode: 'dry_run',
			response: {
				thingId: input.thingId,
				body: input.body,
				dryRun: true
			}
		};
	}

	const response = await redditFormPost(supabase, '/api/comment', {
		api_type: 'json',
		thing_id: input.thingId,
		text: input.body
	});

	return { mode: 'posted', response };
}
