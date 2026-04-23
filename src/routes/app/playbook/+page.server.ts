import type { Actions, PageServerLoad } from './$types';
import { createSupabaseAdminClient } from '$server/supabase';
import { enqueueJob, getPlaybookData, savePlaybookNote, savePromptTemplate } from '$server/repositories/core';

export const load: PageServerLoad = async () => {
	const admin = createSupabaseAdminClient();
	return getPlaybookData(admin);
};

export const actions: Actions = {
	saveNote: async ({ request }) => {
		const admin = createSupabaseAdminClient();
		const formData = await request.formData();
		await savePlaybookNote(admin, {
			id: String(formData.get('id') ?? '') || undefined,
			category: String(formData.get('category') ?? 'winning_hook') as never,
			title: String(formData.get('title') ?? ''),
			body: String(formData.get('body') ?? ''),
			subreddit_name: String(formData.get('subreddit_name') ?? '') || null
		});
		return { noteSaved: true };
	},
	saveTemplate: async ({ request }) => {
		const admin = createSupabaseAdminClient();
		const formData = await request.formData();
		await savePromptTemplate(admin, {
			id: String(formData.get('id') ?? '') || undefined,
			name: String(formData.get('name') ?? ''),
			category: String(formData.get('category') ?? 'opportunity_reply') as never,
			system_prompt: String(formData.get('system_prompt') ?? ''),
			user_prompt: String(formData.get('user_prompt') ?? ''),
			active: formData.get('active') === 'on'
		});
		return { templateSaved: true };
	},
	auditToContent: async ({ request }) => {
		const admin = createSupabaseAdminClient();
		const formData = await request.formData();
		await enqueueJob(admin, 'audit_to_content', {
			insight: String(formData.get('insight') ?? ''),
			subredditName: String(formData.get('subreddit_name') ?? 'Entrepreneur')
		});
		return { queued: true };
	}
};
