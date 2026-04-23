import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import type { Handle } from '@sveltejs/kit';
import type { Database } from '$server/database.types';
import { requireEnv } from '$server/env';

const authConfig = {
	auth: {
		persistSession: false,
		autoRefreshToken: false,
		detectSessionInUrl: false
	}
} as const;

export function createSupabaseAdminClient() {
	return createClient<Database>(
		requireEnv('SUPABASE_URL'),
		requireEnv('SUPABASE_SERVICE_ROLE_KEY'),
		authConfig
	);
}

export const handleSupabase: Handle = async ({ event, resolve }) => {
	const supabaseUrl = requireEnv('PUBLIC_SUPABASE_URL');
	const supabaseAnonKey = requireEnv('PUBLIC_SUPABASE_ANON_KEY');

	event.locals.supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
		cookies: {
			getAll: () => event.cookies.getAll(),
			setAll: (cookiesToSet) => {
				for (const cookie of cookiesToSet) {
					event.cookies.set(cookie.name, cookie.value, { ...cookie.options, path: '/' });
				}
			}
		}
	});

	event.locals.safeGetSession = async () => {
		const {
			data: { session }
		} = await event.locals.supabase.auth.getSession();

		if (!session) {
			return { session: null, user: null };
		}

		const {
			data: { user },
			error
		} = await event.locals.supabase.auth.getUser();

		if (error) {
			return { session: null, user: null };
		}

		return { session, user };
	};

	const { session, user } = await event.locals.safeGetSession();
	event.locals.session = session;
	event.locals.user = user;

	return resolve(event, {
		filterSerializedResponseHeaders: (name) => name === 'content-range' || name === 'x-supabase-api-version'
	});
};
