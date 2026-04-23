<script lang="ts">
	let { data, form } = $props();
</script>

<section class="stack">
	<section class="card" style="padding: 1rem;">
		<div class="split-header">
			<div class="stack" style="gap: 0.3rem;">
				<div class="section-title">Tracked subreddits</div>
				<div class="section-subtitle">Each row controls rules, cadence, and product-safety defaults.</div>
			</div>
			{#if form?.saved}
				<div class="badge badge--brand">Saved</div>
			{/if}
		</div>
	</section>

	<div class="stack">
		{#each data.rows as row}
			<form method="POST" action="?/save" class="card" style="padding: 1rem;">
				<input type="hidden" name="id" value={row.id} />
				<div class="grid-3">
					<div class="field">
						<label class="label" for={`name-${row.id}`}>Name</label>
						<input id={`name-${row.id}`} name="name" value={row.name} />
					</div>
					<div class="field">
						<label class="label" for={`priority-${row.id}`}>Priority</label>
						<input id={`priority-${row.id}`} name="priority" type="number" min="1" max="100" value={row.priority} />
					</div>
					<div class="field">
						<label class="label" for={`cadence-${row.id}`}>Cadence days</label>
						<input id={`cadence-${row.id}`} name="cadence_days" type="number" min="1" max="90" value={row.cadence_days} />
					</div>
				</div>
				<div class="grid-3" style="margin-top: 1rem;">
					<label class="field-inline"><input type="checkbox" name="active" checked={row.active} /> <span class="label">Active</span></label>
					<label class="field-inline"><input type="checkbox" name="allow_links" checked={row.allow_links} /> <span class="label">Links allowed</span></label>
					<label class="field-inline"><input type="checkbox" name="allow_product_mentions" checked={row.allow_product_mentions} /> <span class="label">Product mention allowed</span></label>
				</div>
				<div class="field-inline" style="margin-top: 0.75rem;">
					<label class="field-inline"><input type="checkbox" name="text_post_only" checked={row.text_post_only} /> <span class="label">Text-post only</span></label>
					<div class="badge">{row.last_synced_at ? `Last sync ${row.last_synced_at.slice(0, 10)}` : 'Never synced'}</div>
				</div>
				<div class="field" style="margin-top: 1rem;">
					<label class="label" for={`rules-${row.id}`}>Rules summary</label>
					<textarea id={`rules-${row.id}`} name="rules_summary" rows="4">{row.rules_summary ?? ''}</textarea>
				</div>
				<div class="field" style="margin-top: 1rem;">
					<label class="label" for={`notes-${row.id}`}>Notes</label>
					<textarea id={`notes-${row.id}`} name="notes" rows="3">{row.notes ?? ''}</textarea>
				</div>
				<div class="button-row" style="margin-top: 1rem;">
					<button class="button button--brand" type="submit">Save row</button>
				</div>
			</form>
		{/each}

		<form method="POST" action="?/save" class="card" style="padding: 1rem;">
			<div class="label">Add subreddit</div>
			<div class="grid-3" style="margin-top: 1rem;">
				<input name="name" placeholder="SaaS" />
				<input name="priority" type="number" min="1" max="100" value="50" />
				<input name="cadence_days" type="number" min="1" max="90" value="3" />
			</div>
			<div class="button-row" style="margin-top: 1rem;">
				<button class="button" type="submit">Create</button>
			</div>
		</form>
	</div>
</section>
