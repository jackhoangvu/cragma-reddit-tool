const boolPattern = /^(1|true|yes|on)$/i;

export function requireEnv(name: string): string {
	const value = process.env[name];

	if (!value) {
		throw new Error(`Missing required environment variable: ${name}`);
	}

	return value;
}

export function optionalEnv(name: string): string | null {
	return process.env[name] ?? null;
}

export function envBoolean(name: string, fallback = false): boolean {
	const value = process.env[name];

	if (!value) {
		return fallback;
	}

	return boolPattern.test(value);
}

export function envNumber(name: string, fallback: number): number {
	const value = process.env[name];

	if (!value) {
		return fallback;
	}

	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : fallback;
}
