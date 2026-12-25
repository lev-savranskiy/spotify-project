import { error } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { ownBands, onlyNew } from '#lib/server/discover/match.ts';
import { findSimilar, readSimilar } from '#lib/server/discover/similar.ts';
import { resolveTrail } from '#lib/server/discover/trail.ts';
import { readLibrary } from '#lib/server/sync.ts';
import type { PageServerLoad } from './$types';

// `[id]` in the folder name becomes `params.id`.
export const load: PageServerLoad = async ({ params, url }) => {
	const library = await readLibrary(env.STORE);
	const from = url.searchParams.get('from')?.split(',') ?? [];
	const trail =
		library &&
		(await resolveTrail([...from, params.id], ownBands(library), (id) =>
			readSimilar(env.STORE, id)
		));
	if (!library || !trail) error(404, 'Start from one of the bands on the home page.');

	const similar = await findSimilar(trail[trail.length - 1], {
		store: env.STORE,
		ai: env.AI,
		lastfmKey: env.LASTFM_API_KEY,
		clientId: env.SPOTIFY_CLIENT_ID,
		clientSecret: env.SPOTIFY_CLIENT_SECRET
	}).catch((cause: unknown) => {
		console.error(cause);
		error(503, 'Spotify search is unavailable. Check SPOTIFY_CLIENT_SECRET.');
	});
	const lastfm = onlyNew(similar.lastfm, library);
	const llm = onlyNew(similar.llm, library);

	const all = [...lastfm, ...llm];
	const surprise =
		url.searchParams.has('surprise') && all.length
			? all[Math.floor(Math.random() * all.length)]
			: null;

	return { artist: similar.artist, trail, lastfm, llm, surprise, similar };
};
