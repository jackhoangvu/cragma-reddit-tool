<script lang="ts">
	import '../app.css';

	let { data, children } = $props();
</script>

<svelte:head>
	<title>Reddit Growth Engine</title>
	<meta
		name="description"
		content="AI-assisted Reddit marketing workflow for founders, with scored opportunities, human review, and safe publishing controls."
	/>
</svelte:head>

{@render children()}
