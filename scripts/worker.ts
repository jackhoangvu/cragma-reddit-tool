import { createSupabaseAdminClient } from '../src/lib/server/supabase';
import { getSettingsMap } from '../src/lib/server/settings';
import { runWorkerLoop } from '../src/lib/server/jobs/worker';

const args = new Set(process.argv.slice(2));
const once = args.has('--once');

async function main(): Promise<void> {
	const supabase = createSupabaseAdminClient();
	const settings = await getSettingsMap(supabase);
	const workerName = `bun-worker-${process.pid}`;

	await runWorkerLoop(supabase, workerName, {
		once,
		pollSeconds: settings.job_policy.workerPollSeconds
	});
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
