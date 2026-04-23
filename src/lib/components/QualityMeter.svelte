<script lang="ts">
	let { label, value }: { label: string; value: number } = $props();
</script>

<div class="stack" style="gap: 0.45rem;">
	<div class="split-header">
		<div class="label">{label}</div>
		<div class="metric">{value}</div>
	</div>
	<div class="panel" style="height: 10px; overflow: hidden;">
		<div
			style={`height: 100%; width: ${Math.max(0, Math.min(100, value))}%; background: linear-gradient(90deg, var(--brand), rgba(34, 197, 94, 0.3));`}
		></div>
	</div>
</div>
