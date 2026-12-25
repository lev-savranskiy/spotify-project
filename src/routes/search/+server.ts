/** A visitor's own band: find it on Spotify, remember it, and open its page. */
import { redirect } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { resolve } from '$app/paths';
import { appToken, findArtist } from '#lib/server/spotify/search.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const name = url.searchParams.get('q')?.trim().slice(0, 80);
	if (!name) redirect(302, resolve('/'));

	const token = await appToken(env.STORE, env.SPOTIFY_CLIENT_ID, env.SPOTIFY_CLIENT_SECRET);
	const artist = await findArtist(name, token);
	if (!artist) redirect(302, `${resolve('/')}?${new URLSearchParams({ missing: name })}`);

	const key = `visitor:${artist.id}`;
	if (!(await env.STORE.get(key))) await env.STORE.put(key, JSON.stringify(artist));
	redirect(302, `${resolve('/artist/[id]', { id: artist.id })}?overlap`);
};
