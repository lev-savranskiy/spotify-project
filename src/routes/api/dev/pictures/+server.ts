/** Local only: `npm run pictures` calls this until every band has a picture. */
import { error, json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { addPictures } from '#lib/server/spotify/pictures.ts';
import { appToken } from '#lib/server/spotify/search.ts';
import { readLibrary } from '#lib/server/sync.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async () => {
	if (!import.meta.env.DEV) error(404, 'Not found');
	const library = await readLibrary(env.STORE);
	if (!library) error(409, 'No library yet: log in and sync first.');

	const token = await appToken(env.STORE, env.SPOTIFY_CLIENT_ID, env.SPOTIFY_CLIENT_SECRET);
	const progress = await addPictures(library, token, 40);
	await env.STORE.put('library', JSON.stringify(library));
	return json(progress);
};
