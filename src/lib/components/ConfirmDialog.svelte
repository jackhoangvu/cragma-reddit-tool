<script lang="ts">
	let {
		open = false,
		title,
		description,
		confirmLabel = 'Confirm',
		cancelLabel = 'Cancel'
	}: {
		open?: boolean;
		title: string;
		description: string;
		confirmLabel?: string;
		cancelLabel?: string;
	} = $props();
</script>

{#if open}
	<div
		class="panel"
		style="position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; background: rgba(0, 0, 0, 0.72);"
	>
		<div class="card" style="width: min(420px, calc(100vw - 2rem)); padding: 1rem;">
			<div class="section-title">{title}</div>
			<p class="section-subtitle" style="margin: 0.75rem 0 0;">{description}</p>
			<div class="button-row" style="margin-top: 1rem; justify-content: flex-end;">
				<button class="button" type="submit" name="confirm" value="false" formmethod="dialog">
					{cancelLabel}
				</button>
				<button class="button button--brand" type="submit">{confirmLabel}</button>
			</div>
		</div>
	</div>
{/if}
