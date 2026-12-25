import { redirect } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { authorizeUrl, randomString } from '#lib/server/spotify/auth.ts';
import type { RequestHandler } from './$types';

// A `+server.ts` file is an endpoint: this one answers GET /login.
export const GET: RequestHandler = async ({ url, cookies }) => {
	const state = randomString();
	const verifier = randomString();
	const options = {
		path: '/',
		httpOnly: true,
		sameSite: 'lax' as const,
		secure: url.protocol === 'https:',
		maxAge: 600
	};
	cookies.set('oauth_state', state, options);
	cookies.set('oauth_verifier', verifier, options);

	redirect(
		302,
		await authorizeUrl({
			clientId: env.SPOTIFY_CLIENT_ID,
			redirectUri: `${url.origin}/callback`,
			state,
			verifier
		}),
		{ external: ['https://accounts.spotify.com'] }
	);
};
