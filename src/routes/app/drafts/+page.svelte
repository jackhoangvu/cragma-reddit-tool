<script lang="ts">
	import DraftEditor from '$components/DraftEditor.svelte';
	import DraftVariantTabs from '$components/DraftVariantTabs.svelte';
	import EmptyState from '$components/EmptyState.svelte';
	import { draftStatusOptions, draftTypeOptions } from '$lib/constants';

	let { data, form } = $props();
</script>

<section class="stack">
	<form method="GET" class="card" style="padding: 1rem;">
		<div class="filter-bar">
			<div class="field">
				<label class="label" for="query">Search</label>
				<input id="query" name="query" value={data.filters.query} placeholder="Thread title, body, subreddit" />
			</div>
			<div class="field">
				<label class="label" for="status">Status</label>
				<select id="status" name="status" value={data.filters.status}>
					<option value="all">All statuses</option>
					{#each draftStatusOptions as option}
						<option value={option.value}>{option.label}</option>
					{/each}
				</select>
			</div>
			<div class="field">
				<label class="label" for="type">Type</label>
				<select id="type" name="type" value={data.filters.type}>
					<option value="all">All types</option>
					{#each draftTypeOptions as option}
						<option value={option.value}>{option.label}</option>
					{/each}
				</select>
			</div>
			<div></div>
			<div class="button-row">
				<button class="button" type="submit">Apply</button>
				<a class="button button--ghost" href="/app/drafts">Reset</a>
			</div>
		</div>
		{#if form?.saved}
			<div class="badge badge--brand" style="margin-top: 0.9rem;">Draft saved.</div>
		{/if}
	</form>

	{#if data.groups.length === 0}
		<EmptyState
			title="No drafts yet"
			body="Generate drafts from Opportunities or queue an insight-to-content job from Playbook. This view becomes the review surface once the worker writes draft variants."
			actionLabel="Open opportunities"
			actionHref="/app/opportunities"
		/>
	{:else}
		<div class="stack">
			{#each data.groups as group}
				<section class="stack">
					<div class="card" style="padding: 1rem;">
						<div class="split-header">
							<div class="stack" style="gap: 0.35rem;">
								<div class="label">{group.thread ? `r/${group.thread.subreddit_name}` : 'Standalone content set'}</div>
								<div class="section-title" style="font-size: 1rem;">
									{group.thread?.title ?? 'Insight-generated draft set'}
								</div>
							</div>
							<div class="button-row">
								{#if group.thread}
									<form method="POST">
										<input type="hidden" name="threadId" value={group.thread.id} />
										<button class="button" type="submit" formaction="?/regenerate">Regenerate</button>
									</form>
								{/if}
							</div>
						</div>
						<div style="margin-top: 1rem;">
							<DraftVariantTabs drafts={group.drafts} activeId={group.drafts[0]?.id ?? null} />
						</div>
					</div>

					<div class="grid-2">
						{#each group.drafts as draft}
							<div class="stack">
								<DraftEditor
									draft={draft}
									threadTitle={group.thread?.title ?? null}
									subredditName={group.thread?.subreddit_name ?? null}
								/>
								<div class="card" style="padding: 1rem;">
									<div class="button-row">
										<button
											class="button"
											type="button"
											onclick={() => navigator.clipboard.writeText(draft.body)}
										>
											Copy
										</button>
										<form method="POST" class="button-row">
											<input type="hidden" name="draftId" value={draft.id} />
											<input type="hidden" name="postKind" value={draft.draft_type === 'comment_reply' ? 'comment' : 'text_post'} />
											<input type="hidden" name="subredditName" value={group.thread?.subreddit_name ?? 'Entrepreneur'} />
											<input type="hidden" name="threadRedditFullname" value={group.thread?.reddit_fullname ?? ''} />
											<input type="hidden" name="title" value={draft.title ?? ''} />
											<input type="hidden" name="body" value={draft.body} />
											<button class="button button--brand" type="submit" formaction="?/publish">
												Optional publish
											</button>
										</form>
									</div>
								</div>
							</div>
						{/each}
					</div>
				</section>
			{/each}
		</div>
	{/if}
</section>
