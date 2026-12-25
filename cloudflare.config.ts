import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'spotify-project',
		compatibilityDate: '2026-12-01',
		// public address: <name>.<account>.workers.dev
		workersDev: true,
		// logs show errors and CPU time (the free plan allows 10 ms per request)
		observability: { enabled: true },
		env: {
			// stores the Spotify refresh token
			STORE: bindings.kv(),
			// public by design: it is visible in the login URL
			SPOTIFY_CLIENT_ID: bindings.text('c2ea734d10894dde85b7f4f837b5fa40'),
			OWNER_SPOTIFY_ID: bindings.secret(),
			SESSION_SECRET: bindings.secret(),
			// app token for Spotify search, used to check names and get pictures
			SPOTIFY_CLIENT_SECRET: bindings.secret(),
			LASTFM_API_KEY: bindings.secret(),
			// Workers AI: runs on Cloudflare even during local development
			AI: bindings.ai()
		}
	}
});
