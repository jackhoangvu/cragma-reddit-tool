<script lang="ts">
	import type { JobStatus } from '$server/database.types';

	let { status }: { status: JobStatus } = $props();

	const color = $derived(
		status === 'completed'
			? 'var(--score-high)'
			: status === 'failed'
				? 'var(--score-low)'
				: status === 'running'
					? 'var(--score-mid)'
					: 'var(--text-secondary)'
	);
</script>

<div class="badge" style:border-color={`${color}33`} style:color={color}>
	<span class="status-dot"></span>
	{status}
</div>
