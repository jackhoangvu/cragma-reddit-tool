import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, DraftType, Json } from '$server/database.types';
import type { DraftVariantPayload, QualitySignals } from '$types/domain';
import { clamp } from '$utils/format';
import {
	countLongSentences,
	detectBannedPhrases,
	detectGenericPhrases,
	detectRiskyPromo,
	hookStrength,
	jaccardSimilarity,
	normalizeText,
	salesinessScore,
	specificityScore
} from '$utils/text';
import { getSettingsMap } from '$server/settings';
import { requireEnv } from '$server/env';

interface PromptTemplateRow {
	name: string;
	system_prompt: string;
	user_prompt: string;
}

interface ChatMessage {
	role: 'system' | 'user' | 'assistant';
	content: string;
}

interface DeepSeekChoice {
	message?: {
		content?: string;
	};
}

interface DeepSeekResponse {
	choices?: DeepSeekChoice[];
}

interface CritiquePayload {
	variantIndex: number;
	issues: string[];
	strengths: string[];
	riskFlags: string[];
	rewriteDirection: string;
}

interface GeneratedVariant {
	variantIndex: number;
	draftType: DraftType;
	title: string | null;
	body: string;
	mentionProduct: boolean;
	includeLink: boolean;
	ctaType: string | null;
	openingVariants: string[];
	selectedOpening: string | null;
	reasoningSummary: string | null;
}

interface GenerationResponsePayload {
	variants: GeneratedVariant[];
}

function extractJsonBlock(raw: string): string {
	const fenced = raw.match(/```json\s*([\s\S]*?)```/i);
	if (fenced?.[1]) {
		return fenced[1].trim();
	}

	const objectStart = raw.indexOf('{');
	const objectEnd = raw.lastIndexOf('}');
	if (objectStart !== -1 && objectEnd !== -1 && objectEnd > objectStart) {
		return raw.slice(objectStart, objectEnd + 1);
	}

	throw new Error('Model response did not contain valid JSON.');
}

function parseGenerationPayload(raw: string): GenerationResponsePayload {
	const parsed = JSON.parse(extractJsonBlock(raw)) as Record<string, Json>;
	const variantsRaw = parsed.variants;

	if (!Array.isArray(variantsRaw)) {
		throw new Error('Model response did not include a variants array.');
	}

	const variants = variantsRaw
		.map<GeneratedVariant | null>((item) => {
			if (typeof item !== 'object' || item === null || Array.isArray(item)) {
				return null;
			}

			const value = item as Record<string, Json>;
			const draftType =
				value.draftType === 'text_post' ||
				value.draftType === 'founder_post' ||
				value.draftType === 'teardown_post'
					? value.draftType
					: 'comment_reply';

			const variant: GeneratedVariant = {
				variantIndex:
					typeof value.variantIndex === 'number' && Number.isFinite(value.variantIndex)
						? value.variantIndex
						: 0,
				draftType,
				title: typeof value.title === 'string' ? value.title : null,
				body: typeof value.body === 'string' ? value.body.trim() : '',
				mentionProduct: value.mentionProduct === true,
				includeLink: value.includeLink === true,
				ctaType: typeof value.ctaType === 'string' ? value.ctaType : null,
				openingVariants: Array.isArray(value.openingVariants)
					? value.openingVariants.filter((entry): entry is string => typeof entry === 'string')
					: [],
				selectedOpening: typeof value.selectedOpening === 'string' ? value.selectedOpening : null,
				reasoningSummary:
					typeof value.reasoningSummary === 'string' ? value.reasoningSummary : null
			};

			return variant;
		})
		.filter((item): item is GeneratedVariant => item !== null && item.body.length > 0);

	if (variants.length === 0) {
		throw new Error('Model response contained no usable draft variants.');
	}

	return { variants };
}

function parseCritiquePayload(raw: string): CritiquePayload[] {
	const parsed = JSON.parse(extractJsonBlock(raw)) as Record<string, Json>;
	const critiqueRaw = parsed.critiques;

	if (!Array.isArray(critiqueRaw)) {
		return [];
	}

	return critiqueRaw
		.map((item) => {
			if (typeof item !== 'object' || item === null || Array.isArray(item)) {
				return null;
			}

			const value = item as Record<string, Json>;
			return {
				variantIndex: typeof value.variantIndex === 'number' ? value.variantIndex : 0,
				issues: Array.isArray(value.issues)
					? value.issues.filter((entry): entry is string => typeof entry === 'string')
					: [],
				strengths: Array.isArray(value.strengths)
					? value.strengths.filter((entry): entry is string => typeof entry === 'string')
					: [],
				riskFlags: Array.isArray(value.riskFlags)
					? value.riskFlags.filter((entry): entry is string => typeof entry === 'string')
					: [],
				rewriteDirection:
					typeof value.rewriteDirection === 'string' ? value.rewriteDirection : ''
			} satisfies CritiquePayload;
		})
		.filter((item): item is CritiquePayload => item !== null);
}

async function loadTemplates(
	supabase: SupabaseClient<Database>
): Promise<Map<string, PromptTemplateRow>> {
	const { data, error } = await supabase
		.from('prompt_templates')
		.select('name, system_prompt, user_prompt')
		.eq('active', true);

	if (error) {
		throw new Error(`Failed to load prompt templates: ${error.message}`);
	}

	return new Map(data.map((row) => [row.name, row]));
}

async function loadPlaybookMemory(
	supabase: SupabaseClient<Database>,
	subredditName: string | null
): Promise<Record<string, string[]>> {
	let query = supabase
		.from('playbook_notes')
		.select('category, title, body, subreddit_name')
		.or(`subreddit_name.is.null,subreddit_name.eq.${subredditName ?? ''}`)
		.order('updated_at', { ascending: false })
		.limit(40);

	if (!subredditName) {
		query = supabase
			.from('playbook_notes')
			.select('category, title, body, subreddit_name')
			.is('subreddit_name', null)
			.order('updated_at', { ascending: false })
			.limit(40);
	}

	const { data, error } = await query;

	if (error) {
		throw new Error(`Failed to load playbook memory: ${error.message}`);
	}

	const buckets: Record<string, string[]> = {};

	for (const row of data) {
		const entry = `${row.title}: ${row.body}`;
		buckets[row.category] = [...(buckets[row.category] ?? []), entry];
	}

	return buckets;
}

async function loadRecentDraftBodies(
	supabase: SupabaseClient<Database>
): Promise<string[]> {
	const { data, error } = await supabase
		.from('drafts')
		.select('body')
		.order('created_at', { ascending: false })
		.limit(80);

	if (error) {
		throw new Error(`Failed to load recent drafts for similarity guard: ${error.message}`);
	}

	return data.map((row) => row.body);
}

async function callDeepSeek(messages: ChatMessage[], model: string): Promise<string> {
	const response = await fetch('https://api.deepseek.com/chat/completions', {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${requireEnv('DEEPSEEK_API_KEY')}`,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({
			model,
			temperature: 0.7,
			response_format: { type: 'json_object' },
			messages
		})
	});

	if (!response.ok) {
		throw new Error(`DeepSeek request failed: ${await response.text()}`);
	}

	const payload = (await response.json()) as DeepSeekResponse;
	const content = payload.choices?.[0]?.message?.content;

	if (!content) {
		throw new Error('DeepSeek returned no message content.');
	}

	return content;
}

function buildMemorySection(memory: Record<string, string[]>): string {
	const sections = Object.entries(memory)
		.filter(([, items]) => items.length > 0)
		.map(([key, items]) => `${key}:\n- ${items.slice(0, 6).join('\n- ')}`);

	return sections.length > 0 ? sections.join('\n\n') : 'No playbook notes yet.';
}

function buildContextPayload(input: DraftGenerationInput): string {
	return JSON.stringify(
		{
			subreddit: input.subredditName,
			rulesSummary: input.rulesSummary,
			threadTitle: input.threadTitle,
			threadBody: input.threadBody,
			topComments: input.topComments,
			matchedKeywords: input.matchedKeywords,
			intentLabel: input.intentLabel,
			riskLabel: input.riskLabel,
			productDescription: input.productDescription,
			generationTone: input.generationTone,
			linksAllowed: input.linksAllowed,
			productMentionAllowed: input.productMentionAllowed,
			sourceProductInsight: input.sourceProductInsight,
			answerOnlyMode: input.answerOnlyMode,
			textPostStyle: input.textPostStyle,
			recentDraftExcerpts: input.recentDraftBodies.map((body) => body.slice(0, 320))
		},
		null,
		2
	);
}

function rateVariant(
	variant: GeneratedVariant,
	critique: CritiquePayload | undefined,
	input: DraftGenerationInput
): { signals: QualitySignals; flags: string[] } {
	const genericFlags = detectGenericPhrases(variant.body);
	const bannedFlags = detectBannedPhrases(variant.body);
	const riskyPromoFlags = detectRiskyPromo(variant.body);
	const longSentences = countLongSentences(variant.body);
	const flags = [
		...genericFlags.map((phrase) => `generic:${phrase}`),
		...bannedFlags.map((phrase) => `banned:${phrase}`),
		...riskyPromoFlags.map((phrase) => `promo:${phrase}`),
		...(critique?.riskFlags ?? [])
	];
	const similarity = input.recentDraftBodies.reduce((max, body) => {
		return Math.max(max, jaccardSimilarity(body, variant.body));
	}, 0);
	const specificity = specificityScore(variant.body);
	const hook = hookStrength(variant.body);
	const sales = salesinessScore(variant.body);
	let safety = 100 - sales - bannedFlags.length * 8 - riskyPromoFlags.length * 10;

	if (!input.linksAllowed && /https?:\/\//i.test(variant.body)) {
		safety -= 24;
		flags.push('links_not_allowed');
	}

	if (!input.productMentionAllowed && normalizeText(variant.body).includes(normalizeText(input.productName))) {
		safety -= 16;
		flags.push('product_mention_not_allowed');
	}

	if (longSentences > 0) {
		flags.push('long_sentences');
	}

	if (similarity > 0.84) {
		flags.push('high_similarity');
	}

	const safetyScore = clamp(Math.round(safety), 0, 100);
	const confidenceScore = clamp(
		Math.round(
			(input.intentLabel === 'low_fit' ? 52 : 70) +
				(input.riskLabel === 'high' ? -12 : input.riskLabel === 'medium' ? -4 : 6) -
				similarity * 28
		),
		0,
		100
	);
	const qualityScore = clamp(
		Math.round(hook * 0.23 + specificity * 0.28 + safetyScore * 0.29 + confidenceScore * 0.2 - sales * 0.12),
		0,
		100
	);

	return {
		signals: {
			qualityScore,
			confidenceScore,
			safetyScore,
			hookScore: hook,
			specificityScore: specificity,
			salesinessScore: sales,
			reasoningSummary:
				critique?.rewriteDirection ??
				'Optimized for usefulness, specificity, and subreddit-fit with manual review still required.',
			flags
		},
		flags
	};
}

export interface DraftGenerationInput {
	subredditName: string;
	rulesSummary: string | null;
	threadTitle: string;
	threadBody: string | null;
	topComments: string[];
	matchedKeywords: string[];
	intentLabel: Database['public']['Tables']['threads']['Row']['intent_label'];
	riskLabel: Database['public']['Tables']['threads']['Row']['risk_label'];
	productName: string;
	productDescription: string;
	generationTone: string;
	linksAllowed: boolean;
	productMentionAllowed: boolean;
	sourceProductInsight: string | null;
	answerOnlyMode: boolean;
	textPostStyle: boolean;
	recentDraftBodies: string[];
	mode: 'thread' | 'insight';
}

export async function generateDraftVariants(
	supabase: SupabaseClient<Database>,
	input: DraftGenerationInput
): Promise<Array<DraftVariantPayload & { generationPayload: Json }>> {
	const settings = await getSettingsMap(supabase);
	if (settings.generation_policy.provider !== 'deepseek') {
		throw new Error(`Unsupported AI provider: ${settings.generation_policy.provider}`);
	}

	const templates = await loadTemplates(supabase);
	const playbookMemory = await loadPlaybookMemory(supabase, input.subredditName);
	const recentBodies = input.recentDraftBodies.length > 0 ? input.recentDraftBodies : await loadRecentDraftBodies(supabase);
	const templateName = input.mode === 'insight' ? 'Insight To Content' : 'Opportunity Reply Engine';
	const generationTemplate = templates.get(templateName);
	const critiqueTemplate = templates.get('Draft Critique');
	const rewriteTemplate = templates.get('Rule Aware Rewrite');

	if (!generationTemplate || !critiqueTemplate || !rewriteTemplate) {
		throw new Error('Required prompt templates are missing.');
	}

	const context = buildContextPayload({ ...input, recentDraftBodies: recentBodies });
	const memorySection = buildMemorySection(playbookMemory);
	const model = settings.generation_policy.model;

	const initialResponse = await callDeepSeek(
		[
			{ role: 'system', content: generationTemplate.system_prompt },
			{
				role: 'user',
				content: `${generationTemplate.user_prompt}\n\nContext:\n${context}\n\nPlaybook memory:\n${memorySection}`
			}
		],
		model
	);
	const generated = parseGenerationPayload(initialResponse);

	const critiqueResponse = await callDeepSeek(
		[
			{ role: 'system', content: critiqueTemplate.system_prompt },
			{
				role: 'user',
				content: `${critiqueTemplate.user_prompt}\n\nContext:\n${context}\n\nVariants:\n${JSON.stringify(
					generated.variants,
					null,
					2
				)}`
			}
		],
		model
	);
	const critiques = parseCritiquePayload(critiqueResponse);

	const rewriteResponse = await callDeepSeek(
		[
			{ role: 'system', content: rewriteTemplate.system_prompt },
			{
				role: 'user',
				content: `${rewriteTemplate.user_prompt}\n\nContext:\n${context}\n\nPlaybook memory:\n${memorySection}\n\nCritiques:\n${JSON.stringify(
					critiques,
					null,
					2
				)}\n\nInitialVariants:\n${JSON.stringify(generated.variants, null, 2)}`
			}
		],
		model
	);
	const rewritten = parseGenerationPayload(rewriteResponse);

	const rated = rewritten.variants.map((variant) => {
		const critique = critiques.find((entry) => entry.variantIndex === variant.variantIndex);
		const { signals } = rateVariant(variant, critique, { ...input, recentDraftBodies: recentBodies });
		const generationPayload = JSON.parse(
			JSON.stringify({
				critique,
				sourceMode: input.mode,
				selectedBestVariant: false,
				topComments: input.topComments,
				matchedKeywords: input.matchedKeywords,
				threadTitle: input.threadTitle,
				threadBody: input.threadBody,
				rulesSummary: input.rulesSummary,
				playbookMemory
			})
		) as Json;

		return {
			...variant,
			...signals,
			critique: critique?.rewriteDirection ?? critique?.issues.join('; ') ?? '',
			generationPayload
		};
	});

	rated.sort((left, right) => right.qualityScore - left.qualityScore);

	if (rated[0]) {
		rated[0].generationPayload = {
			...(typeof rated[0].generationPayload === 'object' && rated[0].generationPayload && !Array.isArray(rated[0].generationPayload)
				? rated[0].generationPayload
				: {}),
			selectedBestVariant: true
		} as unknown as Json;
	}

	return rated.slice(0, Math.max(3, rated.length));
}
