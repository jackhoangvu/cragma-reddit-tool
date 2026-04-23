import type { Actions, PageServerLoad } from './$types';
import { createSupabaseAdminClient } from '$server/supabase';
import { getAnalyticsData, logMetricSnapshot } from '$server/repositories/core';

export const load: PageServerLoad = async () => {
	const admin = createSupabaseAdminClient();
	return getAnalyticsData(admin);
};

export const actions: Actions = {
	logMetric: async ({ request }) => {
		const admin = createSupabaseAdminClient();
		const formData = await request.formData();
		await logMetricSnapshot(admin, {
			post_id: String(formData.get('post_id') ?? ''),
			upvotes: Number(formData.get('upvotes') ?? 0),
			comments: Number(formData.get('comments') ?? 0),
			clicks: Number(formData.get('clicks') ?? 0),
			signups: Number(formData.get('signups') ?? 0),
			notes: String(formData.get('notes') ?? '') || null
		});
		return { saved: true };
	}
};
