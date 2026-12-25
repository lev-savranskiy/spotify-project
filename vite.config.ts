import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';

// Local secrets. The adapter's dev mode does not find .dev.vars by itself,
// but it does read declared secrets from the environment.
if (existsSync('.dev.vars')) process.loadEnvFile('.dev.vars');

export default defineConfig({
	// Spotify rejects `localhost` redirect URIs
	server: { host: '127.0.0.1', port: 5173, strictPort: true },
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// Workers AI only exists on Cloudflare, so using it locally needs
			// `npx cf auth login` and REMOTE_AI=true in .dev.vars
			adapter: adapter({
				remoteBindings: !process.env.VITEST && process.env.REMOTE_AI === 'true'
			})
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
