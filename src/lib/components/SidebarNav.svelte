<script lang="ts">
	import { page } from '$app/state';

	const navItems = [
		{ href: '/app', label: 'Overview' },
		{ href: '/app/opportunities', label: 'Opportunities' },
		{ href: '/app/drafts', label: 'Drafts' },
		{ href: '/app/subreddits', label: 'Subreddits' },
		{ href: '/app/keywords', label: 'Keywords' },
		{ href: '/app/playbook', label: 'Playbook' },
		{ href: '/app/analytics', label: 'Analytics' },
		{ href: '/app/settings', label: 'Settings' }
	] as const;
</script>

<aside class="sidebar">
	<div class="sidebar-panel">
		<div class="stack">
			<div class="eyebrow">Founder OS</div>
			<div class="stack" style="gap: 0.35rem;">
				<div class="section-title" style="font-size: 1.4rem;">Reddit Growth Engine</div>
				<div class="section-subtitle">
					Discover, draft, review, and log Reddit marketing work from one operating surface.
				</div>
			</div>
		</div>

		<nav class="stack" style="gap: 0.35rem;">
			{#each navItems as item}
				<a
					class="button button--ghost"
					href={item.href}
					aria-current={page.url.pathname === item.href ? 'page' : undefined}
					style:justify-content={'flex-start'}
					style:border-color={page.url.pathname === item.href ? 'var(--brand-border)' : 'var(--bg-border)'}
					style:background={page.url.pathname === item.href ? 'var(--brand-dim)' : 'transparent'}
					style:color={page.url.pathname === item.href ? 'var(--text-primary)' : 'var(--text-secondary)'}
				>
					{item.label}
				</a>
			{/each}
		</nav>

		<div class="panel" style="padding: 1rem; margin-top: auto;">
			<div class="label">Default safety</div>
			<div class="stack" style="gap: 0.45rem; margin-top: 0.75rem;">
				<div class="muted">Discovery, scoring, and drafting are automated.</div>
				<div class="muted">Review, edits, and publishing stay human-controlled by default.</div>
			</div>
		</div>
	</div>
</aside>
