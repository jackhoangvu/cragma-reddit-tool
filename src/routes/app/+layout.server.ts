import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import { createSupabaseAdminClient } from '$server/supabase';
import { getSettingsMap } from '$server/settings';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.session) {
		redirect(303, '/');
	}

	const admin = createSupabaseAdminClient();
	const settings = await getSettingsMap(admin);

	return {
		session: locals.session,
		user: locals.user,
		redditStatus: settings.reddit_oauth.refreshTokenStored
			? `Connected${settings.reddit_oauth.username ? ` as ${settings.reddit_oauth.username}` : ''}`
			: 'Not connected'
	};
};
