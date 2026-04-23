import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createSupabaseAdminClient } from '$server/supabase';
import { exchangeCodeForRedditTokens } from '$server/services/reddit';

export const GET: RequestHandler = async ({ url, cookies, locals }) => {
	if (!locals.session) {
		redirect(303, '/');
	}

	const state = url.searchParams.get('state');
	const code = url.searchParams.get('code');
	const storedState = cookies.get('reddit_oauth_state');
	cookies.delete('reddit_oauth_state', { path: '/' });

	if (!state || !storedState || state !== storedState || !code) {
		redirect(303, '/app/settings?reddit=error');
	}

	const admin = createSupabaseAdminClient();
	await exchangeCodeForRedditTokens(admin, code);
	redirect(303, '/app/settings?reddit=connected');
};
