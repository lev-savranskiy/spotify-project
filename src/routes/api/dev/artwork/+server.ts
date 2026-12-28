/** Local only: `npm run nightly` calls this to add pictures to the saved columns. */
import { error, json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { addArtwork } from '#lib/server/artwork.ts';
import { appToken } from '#lib/server/spotify/search.ts';
import { readLibrary } from '#lib/server/sync.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ url }) => {
	if (!import.meta.env.DEV) error(404, 'Not found');
	const library = await readLibrary(env.STORE);
	if (!library) error(409, 'No library yet: log in and sync first.');

	const token =
		url.searchParams.get('spotify') === 'off'
			? null
			: await appToken(env.STORE, env.SPOTIFY_CLIENT_ID, env.SPOTIFY_CLIENT_SECRET).catch(
					(cause: unknown) => {
						console.error(cause);
						return null;
					}
				);
	return json(await addArtwork(library, env.STORE, token, 20));
};
