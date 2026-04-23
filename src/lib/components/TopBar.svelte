<script lang="ts">
	let {
		title,
		subtitle,
		userEmail,
		redditStatus
	}: {
		title: string;
		subtitle: string;
		userEmail: string | null;
		redditStatus: string;
	} = $props();
</script>

<div class="topbar">
	<div class="stack" style="gap: 0.2rem;">
		<div class="label">{title}</div>
		<div class="muted">{subtitle}</div>
	</div>

	<div class="button-row" style="align-items: center;">
		<div class="badge">
			<span class="status-dot" style:color={redditStatus.startsWith('Connected') ? 'var(--brand)' : 'var(--score-low)'}></span>
			{redditStatus}
		</div>
		<div class="badge">{userEmail ?? 'Signed in'}</div>
		<form method="POST" action="/auth/signout">
			<button class="button button--ghost" type="submit">Sign out</button>
		</form>
	</div>
</div>
