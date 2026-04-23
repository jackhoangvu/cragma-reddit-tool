<script lang="ts">
	import type { IntentLabel } from '$server/database.types';

	let { intent }: { intent: IntentLabel } = $props();
</script>

<div class="badge">{intent.replaceAll('_', ' ')}</div>
