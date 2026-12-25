import { defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'spotify-project',
		compatibilityDate: '2026-12-01',
		// public address: <name>.<account>.workers.dev
		workersDev: true,
		// logs show errors and CPU time (the free plan allows 10 ms per request)
		observability: { enabled: true }
	}
});
