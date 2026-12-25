/** Local only: `npm run sync` reads the library from Spotify again. */
import { error, json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { collectLibrary } from '#lib/server/collect.ts';
import { saveLibrary, userToken } from '#lib/server/sync.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async () => {
	if (!import.meta.env.DEV) error(404, 'Not found');

	const token = await userToken(env.STORE, env.SPOTIFY_CLIENT_ID);
	const lists = await collectLibrary(token);
	await saveLibrary(env.STORE, env.AI, lists);
	return json({ followed: lists.followed.length, fromAlbums: lists.fromAlbums.length });
};
