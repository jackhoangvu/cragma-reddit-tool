import type { Actions, PageServerLoad } from './$types';
import { createSupabaseAdminClient } from '$server/supabase';
import { enqueueJob, getOpportunitiesData } from '$server/repositories/core';

export const load: PageServerLoad = async ({ url }) => {
	const admin = createSupabaseAdminClient();
	const filters = {
		search: url.searchParams.get('search') ?? '',
		intent: (url.searchParams.get('intent') as 'all') ?? 'all',
		risk: (url.searchParams.get('risk') as 'all') ?? 'all',
		status: (url.searchParams.get('status') as 'all') ?? 'all',
		subreddit: url.searchParams.get('subreddit') ?? ''
	};
	const selectedThreadId = url.searchParams.get('thread');

	return getOpportunitiesData(admin, filters, selectedThreadId);
};

export const actions: Actions = {
	generateDrafts: async ({ request }) => {
		const admin = createSupabaseAdminClient();
		const formData = await request.formData();
		const threadId = String(formData.get('threadId') ?? '');

		if (threadId) {
			await enqueueJob(admin, 'generate_drafts', { threadIds: [threadId] });
		}

		return {
			queued: true
		};
	}
};
