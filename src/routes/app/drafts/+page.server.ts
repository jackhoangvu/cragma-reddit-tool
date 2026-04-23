import type { Actions, PageServerLoad } from './$types';
import { createSupabaseAdminClient } from '$server/supabase';
import {
	enqueueJob,
	getDraftQueueData,
	markDraftPostedManually,
	publishDraft,
	transitionDraft,
	updateDraft
} from '$server/repositories/core';

export const load: PageServerLoad = async ({ url }) => {
	const admin = createSupabaseAdminClient();
	return getDraftQueueData(admin, {
		status: (url.searchParams.get('status') as 'all') ?? 'all',
		type: (url.searchParams.get('type') as 'all') ?? 'all',
		query: url.searchParams.get('query') ?? ''
	});
};

export const actions: Actions = {
	saveDraft: async ({ request }) => {
		const admin = createSupabaseAdminClient();
		const formData = await request.formData();
		await updateDraft(admin, {
			id: String(formData.get('draftId') ?? ''),
			title: String(formData.get('title') ?? '') || null,
			body: String(formData.get('body') ?? '')
		});
		return { saved: true };
	},
	approveDraft: async ({ request }) => {
		const admin = createSupabaseAdminClient();
		const formData = await request.formData();
		await updateDraft(admin, {
			id: String(formData.get('draftId') ?? ''),
			title: String(formData.get('title') ?? '') || null,
			body: String(formData.get('body') ?? '')
		});
		await transitionDraft(admin, {
			id: String(formData.get('draftId') ?? ''),
			status: 'approved'
		});
		return { approved: true };
	},
	rejectDraft: async ({ request }) => {
		const admin = createSupabaseAdminClient();
		const formData = await request.formData();
		await transitionDraft(admin, {
			id: String(formData.get('draftId') ?? ''),
			status: 'rejected'
		});
		return { rejected: true };
	},
	markPosted: async ({ request }) => {
		const admin = createSupabaseAdminClient();
		const formData = await request.formData();
		await markDraftPostedManually(admin, String(formData.get('draftId') ?? ''));
		return { markedPosted: true };
	},
	regenerate: async ({ request }) => {
		const admin = createSupabaseAdminClient();
		const formData = await request.formData();
		const threadId = String(formData.get('threadId') ?? '');

		if (threadId) {
			await enqueueJob(admin, 'generate_drafts', { threadIds: [threadId] });
		}

		return { queued: true };
	},
	publish: async ({ request }) => {
		const admin = createSupabaseAdminClient();
		const formData = await request.formData();
		await publishDraft(admin, {
			draftId: String(formData.get('draftId') ?? ''),
			postKind: (String(formData.get('postKind') ?? 'comment') as 'comment' | 'text_post'),
			executionMode: 'api',
			subredditName: String(formData.get('subredditName') ?? ''),
			threadId: String(formData.get('threadRedditFullname') ?? '') || null,
			title: String(formData.get('title') ?? '') || null,
			body: String(formData.get('body') ?? '')
		});
		return { published: true };
	}
};
