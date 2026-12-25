import { defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'spotify-project',
		compatibilityDate: '2026-12-01'
	}
});
