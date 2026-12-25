import { error, redirect } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { createSession, SESSION_COOKIE, SESSION_SECONDS } from '#lib/server/session.ts';
import { exchangeCode, fetchUserId } from '#lib/server/spotify/auth.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, cookies }) => {
	const code = url.searchParams.get('code');
	const state = url.searchParams.get('state');
	const expectedState = cookies.get('oauth_state');
	const verifier = cookies.get('oauth_verifier');
	cookies.delete('oauth_state', { path: '/' });
	cookies.delete('oauth_verifier', { path: '/' });

	if (!code || !verifier || !state || state !== expectedState) {
		error(400, 'Login failed or expired. Please try again from /login.');
	}

	const tokens = await exchangeCode({
		clientId: env.SPOTIFY_CLIENT_ID,
		redirectUri: `${url.origin}/callback`,
		code,
		verifier
	});

	const userId = await fetchUserId(tokens.accessToken);
	if (!env.OWNER_SPOTIFY_ID) {
		error(403, `Your Spotify user ID is ${userId}. Set OWNER_SPOTIFY_ID to it and log in again.`);
	}
	if (userId !== env.OWNER_SPOTIFY_ID) {
		error(403, 'Only the owner of this site can log in.');
	}
	if (!tokens.refreshToken) {
		error(502, 'Spotify sent no refresh token.');
	}

	await env.STORE.put('refresh_token', tokens.refreshToken);
	cookies.set(SESSION_COOKIE, await createSession(env.SESSION_SECRET), {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: url.protocol === 'https:',
		maxAge: SESSION_SECONDS
	});
	redirect(302, '/');
};
