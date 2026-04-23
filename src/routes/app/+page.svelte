<script lang="ts">
	import JobStatusBadge from '$components/JobStatusBadge.svelte';
	import StatCard from '$components/StatCard.svelte';
	import { formatDateTime } from '$utils/format';

	let { data } = $props();
</script>

<section class="stack">
	<div class="grid-4">
		{#each data.stats as stat}
			<StatCard
				label={stat.label}
				value={stat.value}
				changeLabel={stat.changeLabel}
				accent={stat.accent as 'brand' | 'neutral' | 'warning'}
			/>
		{/each}
	</div>

	<div class="surface-grid">
		<div class="col-8 stack">
			<section class="card" style="padding: 1rem;">
				<div class="split-header">
					<div class="stack" style="gap: 0.3rem;">
						<div class="section-title">Top subreddits</div>
						<div class="section-subtitle">Best current blend of opportunity density and posted throughput.</div>
					</div>
					<a class="button button--ghost" href="/app/subreddits">Manage</a>
				</div>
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
							{#each data.topSubreddits as row}
								<tr>
									<td>r/{row.subreddit_name}</td>
									<td class="metric">{row.opportunity_count}</td>
									<td class="metric">{row.posted_count}</td>
									<td class="metric">{row.approval_rate}%</td>
									<td class="metric">{row.avg_score}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</section>

			<section class="card" style="padding: 1rem;">
				<div class="split-header">
					<div class="stack" style="gap: 0.3rem;">
						<div class="section-title">Quick actions</div>
						<div class="section-subtitle">Trigger core workflows without leaving the dashboard.</div>
					</div>
				</div>
				<div class="grid-3" style="margin-top: 1rem;">
					{#each data.quickActions as action}
						<form method="POST" action="/app/settings?/enqueueJob" class="card" style="padding: 1rem;">
							<input type="hidden" name="jobType" value={action.jobType} />
							<div class="label">{action.label}</div>
							<div class="section-subtitle" style="margin-top: 0.55rem;">{action.description}</div>
							<div class="button-row" style="margin-top: 1rem;">
								<button class="button button--brand" type="submit">Queue job</button>
							</div>
						</form>
					{/each}
				</div>
			</section>
		</div>

		<div class="col-4 stack">
			<section class="card" style="padding: 1rem;">
				<div class="split-header">
					<div class="section-title">Recent jobs</div>
					<a class="button button--ghost" href="/app/settings">Open settings</a>
				</div>
				<div class="stack" style="margin-top: 1rem; gap: 0.75rem;">
					{#each data.recentJobs as job}
						<div class="panel" style="padding: 0.9rem;">
							<div class="split-header">
								<div class="stack" style="gap: 0.35rem;">
									<div class="label">{job.job_type.replaceAll('_', ' ')}</div>
									<div class="section-subtitle">{formatDateTime(job.created_at)}</div>
								</div>
								<JobStatusBadge status={job.status} />
							</div>
							{#if job.error_message}
								<div class="section-subtitle" style="margin-top: 0.6rem; color: var(--score-low);">
									{job.error_message}
								</div>
							{/if}
						</div>
					{/each}
				</div>
			</section>

			<section class="card" style="padding: 1rem;">
				<div class="section-title">Current operating mode</div>
				<div class="stack" style="gap: 0.75rem; margin-top: 1rem;">
					<div class="split-header">
						<div class="label">Tone</div>
						<div class="badge">{data.settings.generation_policy.tone}</div>
					</div>
					<div class="split-header">
						<div class="label">Manual-only mode</div>
						<div class="badge">{data.settings.publishing_policy.manualOnlyMode ? 'On' : 'Off'}</div>
					</div>
					<div class="split-header">
						<div class="label">Dry run</div>
						<div class="badge">{data.settings.publishing_policy.dryRun ? 'On' : 'Off'}</div>
					</div>
					<div class="split-header">
						<div class="label">Quality threshold</div>
						<div class="metric">{data.settings.generation_policy.qualityThreshold}</div>
					</div>
				</div>
			</section>
		</div>
	</div>
</section>
