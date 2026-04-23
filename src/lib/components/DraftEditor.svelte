<script lang="ts">
	import QualityMeter from '$components/QualityMeter.svelte';
	import type { Database } from '$server/database.types';

	let {
		draft,
		threadTitle,
		subredditName
	}: {
		draft: Database['public']['Tables']['drafts']['Row'];
		threadTitle: string | null;
		subredditName: string | null;
	} = $props();
</script>

<article class="card" id={`draft-${draft.id}`} style="padding: 1rem;">
	<div class="split-header">
		<div class="stack" style="gap: 0.35rem;">
			<div class="label">Review draft</div>
			<div class="section-title" style="font-size: 1rem;">
				{subredditName ? `r/${subredditName}` : 'Standalone draft'}
			</div>
			{#if threadTitle}
				<div class="section-subtitle">{threadTitle}</div>
			{/if}
		</div>
		<div class="badge">{draft.status}</div>
	</div>

	<form method="POST" class="stack" style="margin-top: 1rem;">
		<input type="hidden" name="draftId" value={draft.id} />
		<div class="grid-3">
			<QualityMeter label="Quality" value={draft.quality_score} />
			<QualityMeter label="Safety" value={draft.safety_score} />
			<QualityMeter label="Hook" value={draft.hook_score} />
		</div>

		{#if draft.title}
			<div class="field">
				<label class="label" for={`title-${draft.id}`}>Title</label>
				<input id={`title-${draft.id}`} name="title" value={draft.title} />
			</div>
		{/if}

		<div class="field">
			<label class="label" for={`body-${draft.id}`}>Body</label>
			<textarea id={`body-${draft.id}`} name="body" rows="10">{draft.body}</textarea>
		</div>

		<div class="grid-3">
			<QualityMeter label="Specificity" value={draft.specificity_score} />
			<QualityMeter label="Confidence" value={draft.confidence_score} />
			<QualityMeter label="Salesiness" value={draft.salesiness_score} />
		</div>

		{#if draft.reasoning_summary}
			<div class="panel" style="padding: 0.9rem;">
				<div class="label">Reasoning</div>
				<p class="section-subtitle" style="margin: 0.55rem 0 0;">{draft.reasoning_summary}</p>
			</div>
		{/if}

		<div class="button-row">
			<button class="button" type="submit" formaction="?/saveDraft">Save</button>
			<button class="button button--brand" type="submit" formaction="?/approveDraft">Approve</button>
			<button class="button button--danger" type="submit" formaction="?/rejectDraft">Reject</button>
			<button class="button" type="submit" formaction="?/markPosted">Mark posted</button>
		</div>
	</form>
</article>
