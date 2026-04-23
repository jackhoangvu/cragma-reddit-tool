<script lang="ts">
	import OpportunityTable from '$components/OpportunityTable.svelte';
	import ThreadDetailPanel from '$components/ThreadDetailPanel.svelte';
	import { intentOptions, riskOptions } from '$lib/constants';

	let { data, form } = $props();
</script>

<section class="stack">
	<form method="GET" class="card" style="padding: 1rem;">
		<div class="filter-bar">
			<div class="field">
				<label class="label" for="search">Search</label>
				<input id="search" name="search" value={data.filters.search} placeholder="Thread, body, subreddit" />
			</div>
			<div class="field">
				<label class="label" for="intent">Intent</label>
				<select id="intent" name="intent" value={data.filters.intent}>
					<option value="all">All intents</option>
					{#each intentOptions as option}
						<option value={option.value}>{option.label}</option>
					{/each}
				</select>
			</div>
			<div class="field">
				<label class="label" for="risk">Risk</label>
				<select id="risk" name="risk" value={data.filters.risk}>
					<option value="all">All risks</option>
					{#each riskOptions as option}
						<option value={option.value}>{option.label}</option>
					{/each}
				</select>
			</div>
			<div class="field">
				<label class="label" for="subreddit">Subreddit</label>
				<select id="subreddit" name="subreddit" value={data.filters.subreddit}>
					<option value="">All subreddits</option>
					{#each data.subreddits as subreddit}
						<option value={subreddit.name}>{subreddit.name}</option>
					{/each}
				</select>
			</div>
			<div class="button-row">
				<button class="button" type="submit">Apply</button>
				<a class="button button--ghost" href="/app/opportunities">Reset</a>
			</div>
		</div>
		{#if form?.queued}
			<div class="badge badge--brand" style="margin-top: 0.9rem;">Draft generation queued.</div>
		{/if}
	</form>

	<div class="drawer-layout">
		<OpportunityTable rows={data.rows} selectedId={data.selectedThread?.id ?? null} />
		<ThreadDetailPanel
			thread={data.selectedThread}
			comments={data.selectedComments}
			subreddit={data.selectedSubreddit}
			drafts={data.selectedDrafts}
		/>
	</div>
</section>
