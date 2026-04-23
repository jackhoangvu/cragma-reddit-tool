<script lang="ts">
	let {
		title,
		description,
		children
	}: {
		title: string;
		description: string;
		children?: import('svelte').Snippet;
	} = $props();
</script>

<section class="card" style="padding: 1.1rem;">
	<div class="split-header">
		<div class="stack" style="gap: 0.35rem;">
			<div class="section-title">{title}</div>
			<div class="section-subtitle">{description}</div>
		</div>
	</div>
	<div style="margin-top: 1rem;">
		{@render children?.()}
	</div>
</section>
