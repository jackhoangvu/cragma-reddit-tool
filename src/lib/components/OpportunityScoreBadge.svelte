<script lang="ts">
	let { score }: { score: number } = $props();

	const color = $derived(
		score >= 75 ? 'var(--score-high)' : score >= 50 ? 'var(--score-mid)' : 'var(--score-low)'
	);
</script>

<div class="badge" style:border-color={`${color}33`} style:color={color}>
	<span class="status-dot"></span>
	{score}
</div>
