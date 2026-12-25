import { error } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { onlyNew, ownBands } from '#lib/server/discover/match.ts';
import { findColumn, findReasons, readSuggestions } from '#lib/server/discover/similar.ts';
import { resolveTrail } from '#lib/server/discover/trail.ts';
import { appToken, findArtist } from '#lib/server/spotify/search.ts';
import { readLibrary } from '#lib/server/sync.ts';
import type { Column, Library } from '#lib/types.ts';
import type { PageServerLoad } from './$types';

/** Hides the owner's bands. */
function unknownOnly(column: Column, library: Library): Column {
	return { ...column, suggestions: onlyNew(column.suggestions, library).slice(0, 10) };
}

// `[id]` in the folder name becomes `params.id`.
export const load: PageServerLoad = async ({ params, url }) => {
	const library = await readLibrary(env.STORE);
	const from = url.searchParams.get('from')?.split(',') ?? [];
	const trail =
		library &&
		(await resolveTrail([...from, params.id], ownBands(library), (id) =>
			readSuggestions(env.STORE, id)
		));
	if (!library || !trail) error(404, 'Start from one of the bands on the home page.');
	const band = trail[trail.length - 1];

	const token = await appToken(env.STORE, env.SPOTIFY_CLIENT_ID, env.SPOTIFY_CLIENT_SECRET).catch(
		(cause: unknown) => {
			console.error(cause);
			error(503, 'Spotify search is unavailable. Check SPOTIFY_CLIENT_SECRET.');
		}
	);
	const services = { store: env.STORE, ai: env.AI, token };
	const self = await findArtist(band.name, token).catch(() => null);

	// Not awaited: SvelteKit sends the page now and streams each promise when it resolves.
	const listeners = findColumn('listeners', band, services).then((c) => unknownOnly(c, library));
	const llm = findColumn('llm', band, services).then((c) => unknownOnly(c, library));

	return {
		artist: { ...band, image: self?.id === band.id ? self.image : undefined },
		trail,
		surprise: url.searchParams.has('surprise'),
		listeners,
		llm,
		reasons: listeners.then((column) => findReasons(band, column.suggestions, services))
	};
};
