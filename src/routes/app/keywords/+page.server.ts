import type { Actions, PageServerLoad } from './$types';
import { createSupabaseAdminClient } from '$server/supabase';
import { getKeywordsData, saveKeyword } from '$server/repositories/core';

export const load: PageServerLoad = async () => {
	const admin = createSupabaseAdminClient();
	return {
		rows: await getKeywordsData(admin)
	};
};

export const actions: Actions = {
	save: async ({ request }) => {
		const admin = createSupabaseAdminClient();
		const formData = await request.formData();
		await saveKeyword(admin, {
			id: String(formData.get('id') ?? '') || undefined,
			phrase: String(formData.get('phrase') ?? ''),
			active: formData.get('active') === 'on',
			weight: Number(formData.get('weight') ?? 50),
			intent_category: String(formData.get('intent_category') ?? 'growth_discussion') as never
		});
		return { saved: true };
	}
};
