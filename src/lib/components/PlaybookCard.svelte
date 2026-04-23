<script lang="ts">
	let {
		title,
		body,
		category,
		subredditName
	}: {
		title: string;
		body: string;
		category: string;
		subredditName: string | null;
	} = $props();
</script>

<section class="panel" style="padding: 1rem;">
	<div class="split-header">
		<div class="stack" style="gap: 0.25rem;">
			<div class="label">{category.replaceAll('_', ' ')}</div>
			<div class="section-title" style="font-size: 1rem;">{title}</div>
		</div>
		{#if subredditName}
			<div class="badge">{subredditName}</div>
		{/if}
	</div>
	<p class="section-subtitle" style="margin: 0.75rem 0 0;">{body}</p>
</section>
