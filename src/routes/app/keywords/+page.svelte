<script lang="ts">
	import { intentOptions } from '$lib/constants';

	let { data, form } = $props();
</script>

<section class="stack">
	<section class="card" style="padding: 1rem;">
		<div class="split-header">
			<div class="stack" style="gap: 0.3rem;">
				<div class="section-title">Keyword engine</div>
				<div class="section-subtitle">Tune discovery relevance by phrase, intent category, and weight.</div>
			</div>
			{#if form?.saved}
				<div class="badge badge--brand">Saved</div>
			{/if}
		</div>
	</section>

	<div class="table-shell">
		<table class="data-table">
			<thead>
				<tr>
					<th>Phrase</th>
					<th>Intent category</th>
					<th>Weight</th>
					<th>Active</th>
					<th></th>
				</tr>
			</thead>
			<tbody>
				{#each data.rows as row}
					<tr>
						<td colspan="5">
							<form method="POST" action="?/save" class="grid-4">
								<input type="hidden" name="id" value={row.id} />
								<input name="phrase" value={row.phrase} />
								<select name="intent_category" value={row.intent_category}>
									{#each intentOptions as option}
										<option value={option.value}>{option.label}</option>
									{/each}
								</select>
								<input type="number" name="weight" min="1" max="100" value={row.weight} />
								<div class="button-row">
									<label class="field-inline"><input type="checkbox" name="active" checked={row.active} /> <span class="label">Active</span></label>
									<button class="button" type="submit">Save</button>
								</div>
							</form>
						</td>
					</tr>
				{/each}
				<tr>
					<td colspan="5">
						<form method="POST" action="?/save" class="grid-4">
							<input name="phrase" placeholder="best onboarding flow" />
							<select name="intent_category">
								{#each intentOptions as option}
									<option value={option.value}>{option.label}</option>
								{/each}
							</select>
							<input type="number" name="weight" min="1" max="100" value="50" />
							<div class="button-row">
								<label class="field-inline"><input type="checkbox" name="active" checked /> <span class="label">Active</span></label>
								<button class="button button--brand" type="submit">Add</button>
							</div>
						</form>
					</td>
				</tr>
			</tbody>
		</table>
	</div>
</section>
