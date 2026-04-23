import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '$server/database.types';
import type { SettingsMap } from '$types/domain';

export type SettingKey = keyof SettingsMap;

const defaultSettings: SettingsMap = {
	product_profile: {
		productName: 'Your product',
		productDescription:
			'Describe the product in concrete founder language. This profile is used to calibrate Reddit drafts.',
		targetCustomer: 'Founders, operators, or the core buyer you want to reach on Reddit.',
		productUrl: ''
	},
	generation_policy: {
		provider: 'deepseek',
		model: 'deepseek-chat',
		tone: 'operator',
		qualityThreshold: 74,
		defaultCta: 'Invite a concrete next step without asking for a sale.',
		linksPolicy: 'never',
		productMentionPolicy: 'when_allowed'
	},
	publishing_policy: {
		manualOnlyMode: true,
		publishEnabled: false,
		allowCommentPublishing: false,
		allowTextPostPublishing: false,
		dryRun: true,
		dailyPostLimit: 2,
		dailyCommentLimit: 8
	},
	discovery_policy: {
		intervalMinutes: 90,
		refreshScoresIntervalMinutes: 120,
		commentSyncIntervalMinutes: 180,
		metricsSyncIntervalMinutes: 240,
		maxThreadsPerRun: 25,
		topCommentLimit: 5
	},
	job_policy: {
		automaticMode: true,
		workerPollSeconds: 30
	},
	reddit_oauth: {
		username: null,
		scope: [],
		refreshTokenStored: false,
		lastConnectedAt: null,
		lastRateLimit: {
			remaining: null,
			resetSeconds: null,
			used: null,
			recordedAt: null
		}
	}
};

function isRecord(value: Json | undefined): value is Record<string, Json> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringValue(value: Json | undefined, fallback: string): string {
	return typeof value === 'string' ? value : fallback;
}

function numberValue(value: Json | undefined, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function booleanValue(value: Json | undefined, fallback: boolean): boolean {
	return typeof value === 'boolean' ? value : fallback;
}

function stringArrayValue(value: Json | undefined): string[] {
	return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function parseProductProfile(rawValue: Json | undefined): SettingsMap['product_profile'] {
	const base = defaultSettings.product_profile;

	if (!isRecord(rawValue)) {
		return base;
	}

	return {
		productName: stringValue(rawValue.productName, base.productName),
		productDescription: stringValue(rawValue.productDescription, base.productDescription),
		targetCustomer: stringValue(rawValue.targetCustomer, base.targetCustomer),
		productUrl: stringValue(rawValue.productUrl, base.productUrl)
	};
}

function parseGenerationPolicy(rawValue: Json | undefined): SettingsMap['generation_policy'] {
	const base = defaultSettings.generation_policy;

	if (!isRecord(rawValue)) {
		return base;
	}

	return {
		provider: 'deepseek',
		model: stringValue(rawValue.model, base.model),
		tone:
			rawValue.tone === 'casual' ||
			rawValue.tone === 'analytical' ||
			rawValue.tone === 'operator' ||
			rawValue.tone === 'founder'
				? rawValue.tone
				: base.tone,
		qualityThreshold: numberValue(rawValue.qualityThreshold, base.qualityThreshold),
		defaultCta: stringValue(rawValue.defaultCta, base.defaultCta),
		linksPolicy: rawValue.linksPolicy === 'when_allowed' ? 'when_allowed' : 'never',
		productMentionPolicy:
			rawValue.productMentionPolicy === 'when_allowed' ? 'when_allowed' : 'never'
	};
}

function parsePublishingPolicy(rawValue: Json | undefined): SettingsMap['publishing_policy'] {
	const base = defaultSettings.publishing_policy;

	if (!isRecord(rawValue)) {
		return base;
	}

	return {
		manualOnlyMode: booleanValue(rawValue.manualOnlyMode, base.manualOnlyMode),
		publishEnabled: booleanValue(rawValue.publishEnabled, base.publishEnabled),
		allowCommentPublishing: booleanValue(
			rawValue.allowCommentPublishing,
			base.allowCommentPublishing
		),
		allowTextPostPublishing: booleanValue(
			rawValue.allowTextPostPublishing,
			base.allowTextPostPublishing
		),
		dryRun: booleanValue(rawValue.dryRun, base.dryRun),
		dailyPostLimit: numberValue(rawValue.dailyPostLimit, base.dailyPostLimit),
		dailyCommentLimit: numberValue(rawValue.dailyCommentLimit, base.dailyCommentLimit)
	};
}

function parseDiscoveryPolicy(rawValue: Json | undefined): SettingsMap['discovery_policy'] {
	const base = defaultSettings.discovery_policy;

	if (!isRecord(rawValue)) {
		return base;
	}

	return {
		intervalMinutes: numberValue(rawValue.intervalMinutes, base.intervalMinutes),
		refreshScoresIntervalMinutes: numberValue(
			rawValue.refreshScoresIntervalMinutes,
			base.refreshScoresIntervalMinutes
		),
		commentSyncIntervalMinutes: numberValue(
			rawValue.commentSyncIntervalMinutes,
			base.commentSyncIntervalMinutes
		),
		metricsSyncIntervalMinutes: numberValue(
			rawValue.metricsSyncIntervalMinutes,
			base.metricsSyncIntervalMinutes
		),
		maxThreadsPerRun: numberValue(rawValue.maxThreadsPerRun, base.maxThreadsPerRun),
		topCommentLimit: numberValue(rawValue.topCommentLimit, base.topCommentLimit)
	};
}

function parseJobPolicy(rawValue: Json | undefined): SettingsMap['job_policy'] {
	const base = defaultSettings.job_policy;

	if (!isRecord(rawValue)) {
		return base;
	}

	return {
		automaticMode: booleanValue(rawValue.automaticMode, base.automaticMode),
		workerPollSeconds: numberValue(rawValue.workerPollSeconds, base.workerPollSeconds)
	};
}

function parseRedditOauth(rawValue: Json | undefined): SettingsMap['reddit_oauth'] {
	const base = defaultSettings.reddit_oauth;

	if (!isRecord(rawValue)) {
		return base;
	}

	const rateLimitRaw = isRecord(rawValue.lastRateLimit) ? rawValue.lastRateLimit : undefined;

	return {
		username: typeof rawValue.username === 'string' ? rawValue.username : null,
		scope: stringArrayValue(rawValue.scope),
		refreshTokenStored: booleanValue(rawValue.refreshTokenStored, base.refreshTokenStored),
		lastConnectedAt: typeof rawValue.lastConnectedAt === 'string' ? rawValue.lastConnectedAt : null,
		lastRateLimit: {
			remaining:
				typeof rateLimitRaw?.remaining === 'number'
					? rateLimitRaw.remaining
					: base.lastRateLimit.remaining,
			resetSeconds:
				typeof rateLimitRaw?.resetSeconds === 'number'
					? rateLimitRaw.resetSeconds
					: base.lastRateLimit.resetSeconds,
			used:
				typeof rateLimitRaw?.used === 'number' ? rateLimitRaw.used : base.lastRateLimit.used,
			recordedAt:
				typeof rateLimitRaw?.recordedAt === 'string'
					? rateLimitRaw.recordedAt
					: base.lastRateLimit.recordedAt
		}
	};
}

export async function getSettingsMap(supabase: SupabaseClient<Database>): Promise<SettingsMap> {
	const { data, error } = await supabase.from('settings').select('key, value');

	if (error) {
		throw new Error(`Failed to load settings: ${error.message}`);
	}

	const rows = new Map((data ?? []).map((row) => [row.key, row.value] as const));

	return {
		product_profile: parseProductProfile(rows.get('product_profile')),
		generation_policy: parseGenerationPolicy(rows.get('generation_policy')),
		publishing_policy: parsePublishingPolicy(rows.get('publishing_policy')),
		discovery_policy: parseDiscoveryPolicy(rows.get('discovery_policy')),
		job_policy: parseJobPolicy(rows.get('job_policy')),
		reddit_oauth: parseRedditOauth(rows.get('reddit_oauth'))
	};
}

export async function saveSetting<K extends SettingKey>(
	supabase: SupabaseClient<Database>,
	key: K,
	value: SettingsMap[K]
): Promise<void> {
	const { error } = await supabase.from('settings').upsert({
		key,
		value: value as Json
	});

	if (error) {
		throw new Error(`Failed to save setting "${key}": ${error.message}`);
	}
}

export async function getOpaqueSetting(
	supabase: SupabaseClient<Database>,
	key: string
): Promise<Json | null> {
	const { data, error } = await supabase.from('settings').select('value').eq('key', key).maybeSingle();

	if (error) {
		throw new Error(`Failed to load setting "${key}": ${error.message}`);
	}

	return data?.value ?? null;
}

export async function saveOpaqueSetting(
	supabase: SupabaseClient<Database>,
	key: string,
	value: Json
): Promise<void> {
	const { error } = await supabase.from('settings').upsert({ key, value });

	if (error) {
		throw new Error(`Failed to save setting "${key}": ${error.message}`);
	}
}

export function getDefaultSettings(): SettingsMap {
	return structuredClone(defaultSettings);
}
