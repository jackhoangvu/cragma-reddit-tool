import type { PageServerLoad } from './$types';
import { createSupabaseAdminClient } from '$server/supabase';
import { getDashboardData } from '$server/repositories/core';

export const load: PageServerLoad = async () => {
	const admin = createSupabaseAdminClient();
	return getDashboardData(admin);
};
