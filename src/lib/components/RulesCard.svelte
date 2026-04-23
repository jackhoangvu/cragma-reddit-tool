<script lang="ts">
	let {
		title = 'Rules summary',
		body,
		notes
	}: {
		title?: string;
		body: string | null;
		notes?: string | null;
	} = $props();
</script>

<section class="panel" style="padding: 1rem;">
	<div class="label">{title}</div>
	<p class="section-subtitle" style="margin: 0.75rem 0 0;">{body ?? 'No rules summary saved yet.'}</p>
	{#if notes}
		<div class="divider" style="margin: 0.9rem 0;"></div>
		<div class="label">Internal notes</div>
		<p class="section-subtitle" style="margin: 0.55rem 0 0;">{notes}</p>
	{/if}
</section>
