<script lang="ts">
	import PlaybookCard from '$components/PlaybookCard.svelte';
	import { playbookCategories } from '$lib/constants';

	let { data, form } = $props();
</script>

<section class="stack">
	<div class="grid-2">
		<section class="card" style="padding: 1rem;">
			<div class="split-header">
				<div class="stack" style="gap: 0.3rem;">
					<div class="section-title">Playbook memory</div>
					<div class="section-subtitle">Hooks, bad phrases, examples, and subreddit notes used during generation.</div>
				</div>
				{#if form?.noteSaved}
					<div class="badge badge--brand">Note saved</div>
				{/if}
			</div>
			<form method="POST" action="?/saveNote" class="stack" style="margin-top: 1rem;">
				<div class="grid-2">
					<input name="title" placeholder="Title" />
					<select name="category">
						{#each playbookCategories as category}
							<option value={category.value}>{category.label}</option>
						{/each}
					</select>
				</div>
				<input name="subreddit_name" placeholder="Optional subreddit" />
				<textarea name="body" rows="5" placeholder="Operational note, example, or banned phrase"></textarea>
				<div class="button-row">
					<button class="button button--brand" type="submit">Save note</button>
				</div>
			</form>
		</section>

		<section class="card" style="padding: 1rem;">
			<div class="split-header">
				<div class="stack" style="gap: 0.3rem;">
					<div class="section-title">Insight to content</div>
					<div class="section-subtitle">Turn audits, customer pain, or product insights into Reddit-native drafts.</div>
				</div>
				{#if form?.queued}
					<div class="badge badge--brand">Job queued</div>
				{/if}
			</div>
			<form method="POST" action="?/auditToContent" class="stack" style="margin-top: 1rem;">
				<input name="subreddit_name" placeholder="Target subreddit, e.g. Entrepreneur" />
				<textarea name="insight" rows="8" placeholder="Paste a product insight, teardown, or audit summary"></textarea>
				<div class="button-row">
					<button class="button button--brand" type="submit">Generate content set</button>
				</div>
			</form>
		</section>
	</div>

	<section class="grid-3">
		{#each data.notes as note}
			<PlaybookCard
				title={note.title}
				body={note.body}
				category={note.category}
				subredditName={note.subreddit_name}
			/>
		{/each}
	</section>

	<section class="card" style="padding: 1rem;">
		<div class="split-header">
			<div class="stack" style="gap: 0.3rem;">
				<div class="section-title">Prompt templates</div>
				<div class="section-subtitle">Editable system and user prompts the generation pipeline uses directly.</div>
			</div>
			{#if form?.templateSaved}
				<div class="badge badge--brand">Template saved</div>
			{/if}
		</div>
		<div class="stack" style="margin-top: 1rem;">
			{#each data.templates as template}
				<form method="POST" action="?/saveTemplate" class="card" style="padding: 1rem;">
					<input type="hidden" name="id" value={template.id} />
					<div class="grid-2">
						<input name="name" value={template.name} />
						<input name="category" value={template.category} />
					</div>
					<div class="field" style="margin-top: 1rem;">
						<label class="label" for={`system-${template.id}`}>System prompt</label>
						<textarea id={`system-${template.id}`} name="system_prompt" rows="7">{template.system_prompt}</textarea>
					</div>
					<div class="field" style="margin-top: 1rem;">
						<label class="label" for={`user-${template.id}`}>User prompt</label>
						<textarea id={`user-${template.id}`} name="user_prompt" rows="7">{template.user_prompt}</textarea>
					</div>
					<div class="button-row" style="margin-top: 1rem;">
						<label class="field-inline"><input type="checkbox" name="active" checked={template.active} /> <span class="label">Active</span></label>
						<button class="button" type="submit">Save template</button>
					</div>
				</form>
			{/each}
		</div>
	</section>
</section>
