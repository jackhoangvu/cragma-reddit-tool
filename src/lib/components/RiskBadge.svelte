<script lang="ts">
	import type { RiskLabel } from '$server/database.types';

	let { risk }: { risk: RiskLabel } = $props();

	const color = $derived(
		risk === 'low' ? 'var(--score-high)' : risk === 'medium' ? 'var(--score-mid)' : 'var(--score-low)'
	);
</script>

<div class="badge" style:border-color={`${color}33`} style:color={color}>
	<span class="status-dot"></span>
	{risk}
</div>
