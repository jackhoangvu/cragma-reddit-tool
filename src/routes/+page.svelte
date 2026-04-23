<script lang="ts">
	let { form } = $props();
</script>

<div class="hero-shell">
	<section class="hero-panel" style="border-right: 1px solid var(--bg-border);">
		<div class="button-row">
			<div class="badge badge--brand">AI-assisted Reddit workflow</div>
			<div class="badge">Founder operated</div>
		</div>

		<div class="stack" style="gap: 1.1rem; max-width: 760px;">
			<div class="eyebrow">Reddit Growth Engine</div>
			<h1 class="display-title" style="margin: 0;">
				A founder OS for finding, drafting, and shipping Reddit marketing without losing the plot.
			</h1>
			<p class="section-subtitle" style="font-size: 1.05rem; max-width: 58ch;">
				Score threads, pull in subreddit rules, generate reviewable drafts, keep publishing manual by
				default, and log performance in one persistent operating system built for founders.
			</p>
		</div>

		<div class="surface-grid">
			<div class="col-8 card" style="padding: 1rem;">
				<div class="label">Workflow</div>
				<div class="grid-2" style="margin-top: 0.9rem;">
					<div class="stack" style="gap: 0.6rem;">
						<div class="section-title" style="font-size: 1rem;">Discover and qualify</div>
						<div class="section-subtitle">
							Automated discovery, deterministic scoring, rule-aware risk labels, and top-comment context.
						</div>
					</div>
					<div class="stack" style="gap: 0.6rem;">
						<div class="section-title" style="font-size: 1rem;">Draft and review</div>
						<div class="section-subtitle">
							Three variants minimum, critique and rewrite passes, inline editing, approval, copy, and optional publish.
						</div>
					</div>
				</div>
			</div>
			<div class="col-4 card" style="padding: 1rem;">
				<div class="label">Safety</div>
				<ul class="list-clean" style="margin-top: 0.9rem;">
					<li class="section-subtitle">Comments and posts stay manual by default.</li>
					<li class="section-subtitle">Links and product mentions follow subreddit-specific controls.</li>
					<li class="section-subtitle">OAuth, dry-run, daily limits, and human approval stay visible.</li>
				</ul>
			</div>
		</div>
	</section>

	<section class="hero-panel">
		<div class="hero-card card">
			<div class="eyebrow">Operator login</div>
			<div class="section-title" style="margin-top: 0.55rem;">Enter the workspace</div>
			<p class="section-subtitle">
				Use the founder account created in Supabase Auth. The app data itself stays server-driven and
				persistent in Supabase.
			</p>

			<form method="POST" action="?/login" class="stack" style="margin-top: 1rem;">
				<div class="field">
					<label class="label" for="email">Email</label>
					<input id="email" type="email" name="email" autocomplete="email" required />
				</div>
				<div class="field">
					<label class="label" for="password">Password</label>
					<input id="password" type="password" name="password" autocomplete="current-password" required />
				</div>

				{#if form?.message}
					<div class="badge" style="color: var(--score-low); border-color: rgba(248, 113, 113, 0.2);">
						{form.message}
					</div>
				{/if}

				<div class="button-row">
					<button class="button button--brand" type="submit">Sign in</button>
				</div>
			</form>
		</div>

		<div class="panel" style="padding: 1rem;">
			<div class="label">Inside the app</div>
			<ul class="list-clean" style="margin-top: 0.85rem;">
				<li class="section-subtitle">Overview dashboard with job visibility and top subreddit performance.</li>
				<li class="section-subtitle">Opportunity table with detail drawer, scoring rationale, and draft generation.</li>
				<li class="section-subtitle">Draft queue for edit, approval, copy, mark-posted, and optional publish.</li>
				<li class="section-subtitle">Persistent playbook memory, prompt templates, analytics, and settings.</li>
			</ul>
		</div>
	</section>
</div>
