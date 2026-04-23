import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getRedditAuthorizationUrl } from '$server/services/reddit';

export const GET: RequestHandler = async ({ cookies, locals }) => {
	if (!locals.session) {
		redirect(303, '/');
	}

	const state = crypto.randomUUID();
	cookies.set('reddit_oauth_state', state, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		maxAge: 60 * 10
	});

	redirect(303, getRedditAuthorizationUrl(state));
};
