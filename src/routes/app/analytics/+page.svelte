<script lang="ts">
	let { data, form } = $props();

	const chartGroups = $derived([
		{ title: 'Scans per day', series: data.scansPerDay },
		{ title: 'Qualified per day', series: data.qualifiedPerDay },
		{ title: 'Draft volume', series: data.draftsPerDay },
		{ title: 'Posted volume', series: data.postedPerDay }
	]);

	function height(value: number, maxValue: number): string {
		const ratio = maxValue === 0 ? 0 : Math.max(6, Math.round((value / maxValue) * 140));
		return `${ratio}px`;
	}
</script>

<section class="stack">
	<div class="grid-2">
		{#each chartGroups as chart}
			<section class="card" style="padding: 1rem;">
				<div class="section-title">{chart.title}</div>
				<div class="chart-bars" style="margin-top: 1rem;">
					{#each chart.series as point}
						<div class="chart-bar">
							<div class="chart-bar__value" style:height={height(point.value, Math.max(...chart.series.map((entry) => entry.value), 1))}></div>
							<div class="chart-bar__label">{point.label.slice(5)}</div>
							<div class="metric">{point.value}</div>
						</div>
					{/each}
				</div>
			</section>
		{/each}
	</div>

	<div class="grid-2">
		<section class="card" style="padding: 1rem;">
			<div class="section-title">Best-performing subreddits</div>
			<div class="table-shell" style="margin-top: 1rem;">
				<table class="data-table">
					<thead>
						<tr>
							<th>Subreddit</th>
							<th>Opportunities</th>
							<th>Posted</th>
							<th>Approval rate</th>
							<th>Avg score</th>
						</tr>
					</thead>
					<tbody>
						{#each data.bestSubreddits as subreddit}
							<tr>
								<td>r/{subreddit.subreddit_name}</td>
								<td class="metric">{subreddit.opportunity_count}</td>
								<td class="metric">{subreddit.posted_count}</td>
								<td class="metric">{subreddit.approval_rate}%</td>
								<td class="metric">{subreddit.avg_score}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>

		<section class="card" style="padding: 1rem;">
			<div class="section-title">Best draft styles</div>
			<div class="stack" style="margin-top: 1rem;">
				{#each data.bestDraftStyles as style}
					<div class="panel" style="padding: 0.9rem;">
						<div class="split-header">
							<div class="label">{style.draft_type.replaceAll('_', ' ')}</div>
							<div class="metric">{style.approval_rate}%</div>
						</div>
						<div class="section-subtitle" style="margin-top: 0.5rem;">Posted {style.posted_count} times.</div>
					</div>
				{/each}
			</div>
		</section>
	</div>

	<section class="card" style="padding: 1rem;">
		<div class="split-header">
			<div class="stack" style="gap: 0.3rem;">
				<div class="section-title">Latest performance logs</div>
				<div class="section-subtitle">Use these rows to update clicks and signups when you have actual conversion data.</div>
			</div>
			{#if form?.saved}
				<div class="badge badge--brand">Metric saved</div>
			{/if}
		</div>
		<div class="stack" style="margin-top: 1rem;">
			{#each data.latestMetrics as metric}
				<form method="POST" action="?/logMetric" class="card" style="padding: 1rem;">
					<input type="hidden" name="post_id" value={metric.post_id} />
					<div class="grid-3">
						<div>
							<div class="label">{metric.subreddit_name}</div>
							<div class="section-subtitle">{metric.post_kind.replaceAll('_', ' ')}</div>
						</div>
						<input type="number" name="upvotes" value={metric.upvotes} />
						<input type="number" name="comments" value={metric.comments} />
					</div>
					<div class="grid-3" style="margin-top: 1rem;">
						<input type="number" name="clicks" value={metric.clicks} placeholder="Clicks" />
						<input type="number" name="signups" value={metric.signups} placeholder="Signups" />
						<input name="notes" placeholder="Notes" />
					</div>
					<div class="button-row" style="margin-top: 1rem;">
						<button class="button" type="submit">Save snapshot</button>
					</div>
				</form>
			{/each}
		</div>
	</section>
</section>
