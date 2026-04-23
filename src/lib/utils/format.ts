export function formatRelativeTime(input: string | null): string {
	if (!input) {
		return 'N/A';
	}

	const value = new Date(input).getTime();

	if (Number.isNaN(value)) {
		return 'N/A';
	}

	const diff = Date.now() - value;
	const minutes = Math.max(1, Math.round(diff / 60000));

	if (minutes < 60) {
		return `${minutes}m`;
	}

	const hours = Math.round(minutes / 60);
	if (hours < 24) {
		return `${hours}h`;
	}

	const days = Math.round(hours / 24);
	return `${days}d`;
}

export function formatDateTime(input: string | null): string {
	if (!input) {
		return 'N/A';
	}

	const date = new Date(input);
	if (Number.isNaN(date.getTime())) {
		return 'N/A';
	}

	return new Intl.DateTimeFormat('en-US', {
		month: 'short',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit'
	}).format(date);
}

export function formatCompactNumber(value: number | null): string {
	if (value === null || Number.isNaN(value)) {
		return '0';
	}

	return new Intl.NumberFormat('en-US', {
		notation: 'compact',
		maximumFractionDigits: 1
	}).format(value);
}

export function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}
