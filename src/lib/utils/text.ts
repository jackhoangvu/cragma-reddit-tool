import { bannedPhraseMatchers } from '$lib/constants';
import { clamp } from '$utils/format';

const genericPhrases = [
	'in today\'s world',
	'at the end of the day',
	'there are a few things',
	'one thing to keep in mind',
	'ultimately',
	'leveraging',
	'game-changing',
	'incredible tool',
	'seamless experience'
];

const riskyPromoPhrases = [
	'check out',
	'try our',
	'sign up',
	'book a demo',
	'start for free',
	'i built',
	'my product'
];

export function normalizeText(value: string): string {
	return value
		.toLowerCase()
		.replace(/https?:\/\/\S+/g, ' ')
		.replace(/[^a-z0-9\s]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

export function tokenize(value: string): string[] {
	return normalizeText(value)
		.split(' ')
		.filter((token) => token.length > 2);
}

export function jaccardSimilarity(left: string, right: string): number {
	const leftSet = new Set(tokenize(left));
	const rightSet = new Set(tokenize(right));

	if (leftSet.size === 0 || rightSet.size === 0) {
		return 0;
	}

	let intersection = 0;
	for (const token of leftSet) {
		if (rightSet.has(token)) {
			intersection += 1;
		}
	}

	const union = new Set([...leftSet, ...rightSet]).size;
	return union === 0 ? 0 : intersection / union;
}

export function countLongSentences(value: string): number {
	return value
		.split(/[.!?]/)
		.map((sentence) => sentence.trim())
		.filter(Boolean)
		.filter((sentence) => sentence.split(/\s+/).length > 28).length;
}

export function detectGenericPhrases(value: string): string[] {
	const normalized = normalizeText(value);
	return genericPhrases.filter((phrase) => normalized.includes(phrase));
}

export function detectBannedPhrases(value: string): string[] {
	const normalized = normalizeText(value);
	return bannedPhraseMatchers.filter((phrase) => normalized.includes(phrase));
}

export function detectRiskyPromo(value: string): string[] {
	const normalized = normalizeText(value);
	return riskyPromoPhrases.filter((phrase) => normalized.includes(phrase));
}

export function specificityScore(value: string): number {
	const tokens = tokenize(value);
	if (tokens.length === 0) {
		return 0;
	}

	const concreteSignals =
		(value.match(/\d+/g)?.length ?? 0) +
		(value.match(/[$%]/g)?.length ?? 0) +
		(value.match(/\b[A-Z][a-z]+\b/g)?.length ?? 0);
	const ratio = concreteSignals / Math.max(tokens.length / 12, 1);
	return clamp(Math.round(ratio * 18), 0, 100);
}

export function hookStrength(value: string): number {
	const firstSentence = value.split(/[.!?]/)[0]?.trim() ?? '';
	if (!firstSentence) {
		return 0;
	}

	let score = 55;

	if (firstSentence.length < 120) {
		score += 12;
	}

	if (/\b(i|we)\b/i.test(firstSentence)) {
		score += 8;
	}

	if (/[?:]/.test(firstSentence)) {
		score += 6;
	}

	if (detectGenericPhrases(firstSentence).length > 0) {
		score -= 18;
	}

	return clamp(score, 0, 100);
}

export function salesinessScore(value: string): number {
	const risky = detectRiskyPromo(value).length;
	const banned = detectBannedPhrases(value).length;
	const links = /https?:\/\//i.test(value) ? 1 : 0;
	const base = risky * 18 + banned * 14 + links * 10;
	return clamp(base, 0, 100);
}
