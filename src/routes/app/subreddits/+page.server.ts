import type { Actions, PageServerLoad } from './$types';
import { createSupabaseAdminClient } from '$server/supabase';
import { getSubredditsData, saveSubreddit } from '$server/repositories/core';

export const load: PageServerLoad = async () => {
	const admin = createSupabaseAdminClient();
	return {
		rows: await getSubredditsData(admin)
	};
};

export const actions: Actions = {
	save: async ({ request }) => {
		const admin = createSupabaseAdminClient();
		const formData = await request.formData();
		await saveSubreddit(admin, {
			id: String(formData.get('id') ?? '') || undefined,
			name: String(formData.get('name') ?? ''),
			active: formData.get('active') === 'on',
			priority: Number(formData.get('priority') ?? 50),
			allow_links: formData.get('allow_links') === 'on',
			allow_product_mentions: formData.get('allow_product_mentions') === 'on',
			text_post_only: formData.get('text_post_only') === 'on',
			cadence_days: Number(formData.get('cadence_days') ?? 3),
			rules_summary: String(formData.get('rules_summary') ?? '') || null,
			notes: String(formData.get('notes') ?? '') || null
		});
		return { saved: true };
	}
};
