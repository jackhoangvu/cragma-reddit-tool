<script lang="ts">
	let {
		title,
		body,
		actionLabel,
		actionHref
	}: {
		title: string;
		body: string;
		actionLabel?: string;
		actionHref?: string;
	} = $props();
</script>

<section class="card empty-state">
	<div class="eyebrow">Empty state</div>
	<div class="section-title" style="margin-top: 0.4rem;">{title}</div>
	<p class="section-subtitle" style="max-width: 48ch;">{body}</p>
	{#if actionLabel && actionHref}
		<div class="button-row">
			<a class="button button--brand" href={actionHref}>{actionLabel}</a>
		</div>
	{/if}
</section>
