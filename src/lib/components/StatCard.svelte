<script lang="ts">
	let {
		label,
		value,
		changeLabel,
		accent = 'neutral'
	}: {
		label: string;
		value: number;
		changeLabel: string;
		accent?: 'brand' | 'neutral' | 'warning';
	} = $props();

	const accentColor = $derived(
		accent === 'brand'
			? 'var(--brand)'
			: accent === 'warning'
				? 'var(--score-mid)'
				: 'var(--text-primary)'
	);
</script>

<section class="card stat-card">
	<div class="split-header">
		<div class="label">{label}</div>
		<div class="status-dot" style:color={accentColor}></div>
	</div>
	<div class="metric stat-card__value" style:color={accentColor}>{value}</div>
	<div class="section-subtitle">{changeLabel}</div>
</section>
