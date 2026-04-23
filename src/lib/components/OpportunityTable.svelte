<script lang="ts">
	import IntentBadge from '$components/IntentBadge.svelte';
	import OpportunityScoreBadge from '$components/OpportunityScoreBadge.svelte';
	import RiskBadge from '$components/RiskBadge.svelte';
	import type { IntentLabel } from '$server/database.types';
	import { formatRelativeTime } from '$utils/format';

	type Row = {
		id: string;
		subreddit_name: string;
		title: string;
		thread_created_at: string;
		upvote_score: number;
		comment_count: number;
		matched_keywords: unknown;
		opportunity_score: number;
		risk_label: 'low' | 'medium' | 'high';
		intent_label: IntentLabel;
		draft_status: string;
	};

	let {
		rows,
		selectedId
	}: {
		rows: Row[];
		selectedId: string | null;
	} = $props();

	function matchedKeywords(row: Row): string {
		if (!Array.isArray(row.matched_keywords)) {
			return 'None';
		}

		const phrases = row.matched_keywords
			.map((entry) =>
				typeof entry === 'object' && entry !== null && !Array.isArray(entry) && typeof entry.phrase === 'string'
					? entry.phrase
					: null
			)
			.filter((entry): entry is string => entry !== null);

		return phrases.slice(0, 3).join(', ') || 'None';
	}
</script>

<div class="table-shell">
	<table class="data-table">
		<thead>
			<tr>
				<th>Subreddit</th>
				<th>Title</th>
				<th>Age</th>
				<th>Score</th>
				<th>Comments</th>
				<th>Matched keywords</th>
				<th>Opportunity</th>
				<th>Risk</th>
				<th>Intent</th>
				<th>Draft</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as row}
				<tr class:is-selected={selectedId === row.id}>
					<td><a href={`/app/opportunities?thread=${row.id}`}>r/{row.subreddit_name}</a></td>
					<td style="min-width: 280px;">
						<a href={`/app/opportunities?thread=${row.id}`}>
							<div class="stack" style="gap: 0.35rem;">
								<div>{row.title}</div>
								<div class="muted metric">{row.upvote_score}</div>
							</div>
						</a>
					</td>
					<td>{formatRelativeTime(row.thread_created_at)}</td>
					<td class="metric">{row.upvote_score}</td>
					<td class="metric">{row.comment_count}</td>
					<td class="muted">{matchedKeywords(row)}</td>
					<td><OpportunityScoreBadge score={row.opportunity_score} /></td>
					<td><RiskBadge risk={row.risk_label} /></td>
					<td><IntentBadge intent={row.intent_label} /></td>
					<td class="label">{row.draft_status}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
