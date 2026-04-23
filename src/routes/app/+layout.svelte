<script lang="ts">
	import { page } from '$app/state';
	import SidebarNav from '$components/SidebarNav.svelte';
	import TopBar from '$components/TopBar.svelte';

	let { data, children } = $props();

	const titles: Record<string, { title: string; subtitle: string }> = {
		'/app': {
			title: 'Overview',
			subtitle: 'Monitor today’s qualified work, recent jobs, and subreddit momentum.'
		},
		'/app/opportunities': {
			title: 'Opportunities',
			subtitle: 'Review scored threads, synced comments, rule context, and draft readiness.'
		},
		'/app/drafts': {
			title: 'Draft Queue',
			subtitle: 'Edit, approve, reject, copy, mark posted, or optionally publish.'
		},
		'/app/subreddits': {
			title: 'Subreddits',
			subtitle: 'Control rules, cadence, safety, and operating priority per community.'
		},
		'/app/keywords': {
			title: 'Keywords',
			subtitle: 'Tune deterministic discovery signals and intent weights.'
		},
		'/app/playbook': {
			title: 'Playbook',
			subtitle: 'Store winning hooks, banned phrases, examples, and reusable prompt memory.'
		},
		'/app/analytics': {
			title: 'Analytics',
			subtitle: 'Track pipeline volume, subreddit performance, and manually logged outcomes.'
		},
		'/app/settings': {
			title: 'Settings',
			subtitle: 'Set provider, tone, safeguards, daily limits, and job cadence.'
		}
	};
</script>

<div class="app-shell">
	<SidebarNav />
	<div class="app-content">
		<TopBar
			title={titles[page.url.pathname]?.title ?? 'Workspace'}
			subtitle={titles[page.url.pathname]?.subtitle ?? 'Operate the Reddit workflow.'}
			userEmail={data.user?.email ?? null}
			redditStatus={data.redditStatus}
		/>
		<main class="workspace">
			{@render children()}
		</main>
	</div>
</div>
