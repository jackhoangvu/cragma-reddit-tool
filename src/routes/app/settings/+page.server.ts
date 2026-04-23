import type { Actions, PageServerLoad } from './$types';
import { createSupabaseAdminClient } from '$server/supabase';
import { enqueueJob, getSettingsPageData, saveSettingsBundle } from '$server/repositories/core';

export const load: PageServerLoad = async () => {
	const admin = createSupabaseAdminClient();
	return getSettingsPageData(admin);
};

export const actions: Actions = {
	save: async ({ request }) => {
		const admin = createSupabaseAdminClient();
		const formData = await request.formData();

		await saveSettingsBundle(admin, {
			productProfile: {
				productName: String(formData.get('productName') ?? ''),
				productDescription: String(formData.get('productDescription') ?? ''),
				targetCustomer: String(formData.get('targetCustomer') ?? ''),
				productUrl: String(formData.get('productUrl') ?? '')
			},
			generationPolicy: {
				provider: 'deepseek',
				model: String(formData.get('model') ?? 'deepseek-chat'),
				tone: String(formData.get('tone') ?? 'operator') as never,
				qualityThreshold: Number(formData.get('qualityThreshold') ?? 74),
				defaultCta: String(formData.get('defaultCta') ?? ''),
				linksPolicy: formData.get('linksPolicy') === 'when_allowed' ? 'when_allowed' : 'never',
				productMentionPolicy:
					formData.get('productMentionPolicy') === 'when_allowed' ? 'when_allowed' : 'never'
			},
			publishingPolicy: {
				manualOnlyMode: formData.get('manualOnlyMode') === 'on',
				publishEnabled: formData.get('publishEnabled') === 'on',
				allowCommentPublishing: formData.get('allowCommentPublishing') === 'on',
				allowTextPostPublishing: formData.get('allowTextPostPublishing') === 'on',
				dryRun: formData.get('dryRun') === 'on',
				dailyPostLimit: Number(formData.get('dailyPostLimit') ?? 2),
				dailyCommentLimit: Number(formData.get('dailyCommentLimit') ?? 8)
			},
			discoveryPolicy: {
				intervalMinutes: Number(formData.get('intervalMinutes') ?? 90),
				refreshScoresIntervalMinutes: Number(formData.get('refreshScoresIntervalMinutes') ?? 120),
				commentSyncIntervalMinutes: Number(formData.get('commentSyncIntervalMinutes') ?? 180),
				metricsSyncIntervalMinutes: Number(formData.get('metricsSyncIntervalMinutes') ?? 240),
				maxThreadsPerRun: Number(formData.get('maxThreadsPerRun') ?? 25),
				topCommentLimit: Number(formData.get('topCommentLimit') ?? 5)
			},
			jobPolicy: {
				automaticMode: formData.get('automaticMode') === 'on',
				workerPollSeconds: Number(formData.get('workerPollSeconds') ?? 30)
			}
		});

		return { saved: true };
	},
	enqueueJob: async ({ request }) => {
		const admin = createSupabaseAdminClient();
		const formData = await request.formData();
		await enqueueJob(admin, String(formData.get('jobType') ?? 'discover_threads') as never);
		return { queued: true };
	}
};
