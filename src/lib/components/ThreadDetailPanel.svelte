<script lang="ts">
	import IntentBadge from '$components/IntentBadge.svelte';
	import OpportunityScoreBadge from '$components/OpportunityScoreBadge.svelte';
	import RiskBadge from '$components/RiskBadge.svelte';
	import RulesCard from '$components/RulesCard.svelte';
	import type { Database } from '$server/database.types';

	let {
		thread,
		comments,
		subreddit,
		drafts
	}: {
		thread: Database['public']['Tables']['threads']['Row'] | null;
		comments: Database['public']['Tables']['thread_comments']['Row'][];
		subreddit: Database['public']['Tables']['subreddits']['Row'] | null;
		drafts: Database['public']['Tables']['drafts']['Row'][];
	} = $props();

	function explanationList(field: 'whyHigh' | 'whyLow'): string[] {
		if (!thread || typeof thread.score_explanation !== 'object' || thread.score_explanation === null || Array.isArray(thread.score_explanation)) {
			return [];
		}

		const value = thread.score_explanation[field];
		return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
	}
</script>

{#if thread}
	<div class="card drawer">
		<div class="stack">
			<div class="split-header">
				<div class="stack" style="gap: 0.4rem;">
					<div class="label">Thread preview</div>
					<div class="section-title">{thread.title}</div>
					<div class="button-row">
						<OpportunityScoreBadge score={thread.opportunity_score} />
						<RiskBadge risk={thread.risk_label} />
						<IntentBadge intent={thread.intent_label} />
					</div>
				</div>
				<a class="button button--ghost" href={thread.permalink} target="_blank" rel="noreferrer">
					Open thread
				</a>
			</div>

			{#if thread.body}
				<div class="panel" style="padding: 1rem;">
					<div class="label">Thread body</div>
					<p class="section-subtitle" style="margin: 0.75rem 0 0;">{thread.body}</p>
				</div>
			{/if}

			<RulesCard body={subreddit?.rules_summary ?? null} notes={subreddit?.notes ?? null} />

			<div class="panel" style="padding: 1rem;">
				<div class="label">Top comments</div>
				<div class="stack" style="margin-top: 0.75rem; gap: 0.75rem;">
					{#if comments.length === 0}
						<div class="muted">No synced comments yet.</div>
					{:else}
						{#each comments as comment}
							<div class="panel" style="padding: 0.8rem;">
								<div class="split-header">
									<div class="label">{comment.author_name ?? 'deleted'}</div>
									<div class="metric">{comment.score}</div>
								</div>
								<p class="section-subtitle" style="margin: 0.55rem 0 0;">{comment.body}</p>
							</div>
						{/each}
					{/if}
				</div>
			</div>

			<div class="grid-2">
				<div class="panel" style="padding: 1rem;">
					<div class="label">Why it scored high</div>
					<ul class="list-clean" style="margin-top: 0.75rem;">
						{#each explanationList('whyHigh') as item}
							<li class="section-subtitle">{item}</li>
						{/each}
					</ul>
				</div>
				<div class="panel" style="padding: 1rem;">
					<div class="label">Why it scored low</div>
					<ul class="list-clean" style="margin-top: 0.75rem;">
						{#each explanationList('whyLow') as item}
							<li class="section-subtitle">{item}</li>
						{/each}
					</ul>
				</div>
			</div>

			<form method="POST" class="button-row">
				<input type="hidden" name="threadId" value={thread.id} />
				<button class="button button--brand" type="submit" formaction="?/generateDrafts">
					Generate drafts
				</button>
				{#if drafts.length > 0}
					<a class="button" href="/app/drafts">Open review queue</a>
				{/if}
			</form>
		</div>
	</div>
{/if}
