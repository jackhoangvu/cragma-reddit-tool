<script lang="ts">
	import JobStatusBadge from '$components/JobStatusBadge.svelte';
	import SettingsSection from '$components/SettingsSection.svelte';

	let { data, form } = $props();
</script>

<section class="stack">
	<form method="POST" action="?/save" class="stack">
		<SettingsSection
			title="Product profile"
			description="This context steers relevance, product mention safety, and audit-to-content generation."
		>
			<div class="grid-2">
				<div class="field">
					<label class="label" for="product-name">Product name</label>
					<input id="product-name" name="productName" value={data.settings.product_profile.productName} />
				</div>
				<div class="field">
					<label class="label" for="product-url">Product URL</label>
					<input id="product-url" name="productUrl" value={data.settings.product_profile.productUrl} />
				</div>
			</div>
			<div class="field" style="margin-top: 1rem;">
				<label class="label" for="target-customer">Target customer</label>
				<input id="target-customer" name="targetCustomer" value={data.settings.product_profile.targetCustomer} />
			</div>
			<div class="field" style="margin-top: 1rem;">
				<label class="label" for="product-description">Product description</label>
				<textarea id="product-description" name="productDescription" rows="5">{data.settings.product_profile.productDescription}</textarea>
			</div>
		</SettingsSection>

		<SettingsSection
			title="Generation"
			description="Provider, model, tone, quality threshold, and explicit mention policies."
		>
			<div class="grid-3">
				<div class="field">
					<label class="label" for="provider">Provider</label>
					<input id="provider" value="deepseek" disabled />
				</div>
				<div class="field">
					<label class="label" for="model">Model</label>
					<input id="model" name="model" value={data.settings.generation_policy.model} />
				</div>
				<div class="field">
					<label class="label" for="tone">Tone</label>
					<select id="tone" name="tone" value={data.settings.generation_policy.tone}>
						<option value="casual">Casual</option>
						<option value="analytical">Analytical</option>
						<option value="operator">Operator</option>
						<option value="founder">Founder</option>
					</select>
				</div>
			</div>
			<div class="grid-3" style="margin-top: 1rem;">
				<div class="field">
					<label class="label" for="quality-threshold">Quality threshold</label>
					<input id="quality-threshold" name="qualityThreshold" type="number" min="1" max="100" value={data.settings.generation_policy.qualityThreshold} />
				</div>
				<div class="field">
					<label class="label" for="links-policy">Links policy</label>
					<select id="links-policy" name="linksPolicy" value={data.settings.generation_policy.linksPolicy}>
						<option value="never">Never</option>
						<option value="when_allowed">When allowed</option>
					</select>
				</div>
				<div class="field">
					<label class="label" for="product-mention-policy">Product mention policy</label>
					<select id="product-mention-policy" name="productMentionPolicy" value={data.settings.generation_policy.productMentionPolicy}>
						<option value="never">Never</option>
						<option value="when_allowed">When allowed</option>
					</select>
				</div>
			</div>
			<div class="field" style="margin-top: 1rem;">
				<label class="label" for="default-cta">Default CTA guidance</label>
				<textarea id="default-cta" name="defaultCta" rows="3">{data.settings.generation_policy.defaultCta}</textarea>
			</div>
		</SettingsSection>

		<SettingsSection
			title="Publishing safeguards"
			description="Keep automation explicit and constrained. Manual-only is enabled by default."
		>
			<div class="grid-3">
				<label class="field-inline"><input type="checkbox" name="manualOnlyMode" checked={data.settings.publishing_policy.manualOnlyMode} /> <span class="label">Manual only</span></label>
				<label class="field-inline"><input type="checkbox" name="publishEnabled" checked={data.settings.publishing_policy.publishEnabled} /> <span class="label">Publishing enabled</span></label>
				<label class="field-inline"><input type="checkbox" name="dryRun" checked={data.settings.publishing_policy.dryRun} /> <span class="label">Dry run</span></label>
			</div>
			<div class="grid-3" style="margin-top: 1rem;">
				<label class="field-inline"><input type="checkbox" name="allowCommentPublishing" checked={data.settings.publishing_policy.allowCommentPublishing} /> <span class="label">Allow comments</span></label>
				<label class="field-inline"><input type="checkbox" name="allowTextPostPublishing" checked={data.settings.publishing_policy.allowTextPostPublishing} /> <span class="label">Allow text posts</span></label>
				<div></div>
			</div>
			<div class="grid-2" style="margin-top: 1rem;">
				<div class="field">
					<label class="label" for="daily-post-limit">Daily post limit</label>
					<input id="daily-post-limit" name="dailyPostLimit" type="number" min="0" value={data.settings.publishing_policy.dailyPostLimit} />
				</div>
				<div class="field">
					<label class="label" for="daily-comment-limit">Daily comment limit</label>
					<input id="daily-comment-limit" name="dailyCommentLimit" type="number" min="0" value={data.settings.publishing_policy.dailyCommentLimit} />
				</div>
			</div>
		</SettingsSection>

		<SettingsSection
			title="Discovery and jobs"
			description="Cadence, volumes, comment sync depth, and worker scheduling."
		>
			<div class="grid-3">
				<div class="field"><label class="label" for="discovery-minutes">Discovery minutes</label><input id="discovery-minutes" name="intervalMinutes" type="number" min="5" value={data.settings.discovery_policy.intervalMinutes} /></div>
				<div class="field"><label class="label" for="refresh-minutes">Score refresh minutes</label><input id="refresh-minutes" name="refreshScoresIntervalMinutes" type="number" min="5" value={data.settings.discovery_policy.refreshScoresIntervalMinutes} /></div>
				<div class="field"><label class="label" for="comment-sync-minutes">Comment sync minutes</label><input id="comment-sync-minutes" name="commentSyncIntervalMinutes" type="number" min="5" value={data.settings.discovery_policy.commentSyncIntervalMinutes} /></div>
			</div>
			<div class="grid-3" style="margin-top: 1rem;">
				<div class="field"><label class="label" for="metrics-sync-minutes">Metrics sync minutes</label><input id="metrics-sync-minutes" name="metricsSyncIntervalMinutes" type="number" min="5" value={data.settings.discovery_policy.metricsSyncIntervalMinutes} /></div>
				<div class="field"><label class="label" for="max-threads">Max threads / run</label><input id="max-threads" name="maxThreadsPerRun" type="number" min="1" value={data.settings.discovery_policy.maxThreadsPerRun} /></div>
				<div class="field"><label class="label" for="top-comments">Top comments / thread</label><input id="top-comments" name="topCommentLimit" type="number" min="1" value={data.settings.discovery_policy.topCommentLimit} /></div>
			</div>
			<div class="grid-2" style="margin-top: 1rem;">
				<label class="field-inline"><input type="checkbox" name="automaticMode" checked={data.settings.job_policy.automaticMode} /> <span class="label">Automatic mode</span></label>
				<div class="field"><label class="label" for="worker-poll-seconds">Worker poll seconds</label><input id="worker-poll-seconds" name="workerPollSeconds" type="number" min="5" value={data.settings.job_policy.workerPollSeconds} /></div>
			</div>
		</SettingsSection>

		<div class="button-row">
			<button class="button button--brand" type="submit">Save settings</button>
			{#if form?.saved}
				<div class="badge badge--brand">Saved</div>
			{/if}
		</div>
	</form>

	<SettingsSection
		title="Reddit auth"
		description="Connect the Reddit account used for read access and optional publishing."
	>
		<div class="button-row">
			<a class="button button--brand" href="/auth/reddit/connect">Connect Reddit</a>
			<div class="badge">{data.redditStatus}</div>
			<div class="badge">Rate-limit snapshot {data.lastRateLimitRecordedAt}</div>
		</div>
	</SettingsSection>

	<SettingsSection
		title="Recent jobs"
		description="Inspect the queue and manually enqueue workflows from this control surface."
	>
		<div class="stack">
			{#each data.recentJobs as job}
				<div class="panel" style="padding: 0.9rem;">
					<div class="split-header">
						<div class="stack" style="gap: 0.25rem;">
							<div class="label">{job.job_type.replaceAll('_', ' ')}</div>
							<div class="section-subtitle">{job.created_at}</div>
						</div>
						<JobStatusBadge status={job.status} />
					</div>
					{#if job.error_message}
						<div class="section-subtitle" style="margin-top: 0.55rem; color: var(--score-low);">{job.error_message}</div>
					{/if}
				</div>
			{/each}
			<form method="POST" action="?/enqueueJob" class="button-row">
				<button class="button" type="submit" name="jobType" value="discover_threads">Queue discovery</button>
				<button class="button" type="submit" name="jobType" value="refresh_thread_scores">Queue score refresh</button>
				<button class="button" type="submit" name="jobType" value="generate_drafts">Queue draft generation</button>
				<button class="button" type="submit" name="jobType" value="sync_post_metrics">Queue metrics sync</button>
			</form>
			{#if form?.queued}
				<div class="badge badge--brand">Job queued</div>
			{/if}
		</div>
	</SettingsSection>
</section>
