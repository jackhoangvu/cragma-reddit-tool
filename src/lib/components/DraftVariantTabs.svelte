<script lang="ts">
	let {
		drafts,
		activeId
	}: {
		drafts: Array<{
			id: string;
			variant_index: number;
			status: string;
			quality_score: number;
		}>;
		activeId: string | null;
	} = $props();
</script>

<div class="button-row">
	{#each drafts as draft}
		<a
			class="button button--ghost"
			href={`#draft-${draft.id}`}
			style:border-color={activeId === draft.id ? 'var(--brand-border)' : 'var(--bg-border)'}
			style:background={activeId === draft.id ? 'var(--brand-dim)' : 'transparent'}
		>
			Variant {draft.variant_index}
			<span class="metric">{draft.quality_score}</span>
		</a>
	{/each}
</div>
