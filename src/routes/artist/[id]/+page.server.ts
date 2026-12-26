import { error } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { findBackground, type Background } from '#lib/server/discover/background.ts';
import { neuronsLeft, refusal } from '#lib/server/discover/allowance.ts';
import { markOwned, onlyNew, ownBands } from '#lib/server/discover/match.ts';
import {
	findColumn,
	findReasons,
	listenersPage,
	readSuggestions
} from '#lib/server/discover/similar.ts';
import { aboutBand } from '#lib/server/discover/about.ts';
import type { ArtistInfo } from '#lib/server/discover/musicbrainz.ts';
import { resolveTrail } from '#lib/server/discover/trail.ts';
import { appToken, findArtist } from '#lib/server/spotify/search.ts';
import { readLibrary } from '#lib/server/sync.ts';
import type { Band, Column, Library } from '#lib/types.ts';
import type { PageServerLoad } from './$types';

/**
 * Normally the owner's bands are hidden, to show only new ones. A visitor comparing
 * tastes sees all of them, with the ones the owner has marked.
 */
function shown(column: Column, library: Library, overlap: boolean): Column {
	const suggestions = overlap
		? markOwned(column.suggestions, library)
		: onlyNew(column.suggestions, library);
	return { ...column, suggestions: suggestions.slice(0, 10), found: column.suggestions.length };
}

// `[id]` in the folder name becomes `params.id`.
export const load: PageServerLoad = async ({ params, url }) => {
	const library = await readLibrary(env.STORE);
	const from = url.searchParams.get('from')?.split(',') ?? [];
	const ids = [...from, params.id];
	const overlap = url.searchParams.has('overlap');
	const own = library ? ownBands(library) : [];
	// a band a visitor typed on the home page is a starting point too
	const typed = own.some((band) => band.id === ids[0])
		? null
		: await env.STORE.get<Band>(`visitor:${ids[0]}`, 'json');
	const trail = await resolveTrail(ids, typed ? [typed] : own, (id) =>
		readSuggestions(env.STORE, id)
	);
	if (!library || !trail) error(404, 'Start from a band on the home page.');
	const band = trail[trail.length - 1];

	const token = await appToken(env.STORE, env.SPOTIFY_CLIENT_ID, env.SPOTIFY_CLIENT_SECRET).catch(
		(cause: unknown) => {
			console.error(cause);
			error(503, 'Spotify search is unavailable. Check SPOTIFY_CLIENT_SECRET.');
		}
	);
	let info: Promise<ArtistInfo | null> | undefined;
	const about = () => (info ??= aboutBand(band, env.STORE));
	let hints: Promise<Background> | undefined;
	const background = () => (hints ??= findBackground(band.name));
	const services = { store: env.STORE, ai: env.AI, token, about, background };
	const self = band.image ? null : await findArtist(band.name, token).catch(() => null);

	// Not awaited: SvelteKit sends the page now and streams each promise when it resolves.
	const listeners = findColumn('listeners', band, services).then((c) => shown(c, library, overlap));
	const llm = findColumn('llm', band, services).then((c) => shown(c, library, overlap));

	const reasons = listeners.then((column) => findReasons(band, column.suggestions, services));

	return {
		artist: { ...band, image: band.image || (self?.id === band.id ? self.image : undefined) },
		overlap,
		/** Whether the owner has the band this page is about. */
		owned: own.some((b) => b.id === band.id),
		trail,
		surprise: url.searchParams.has('surprise'),
		listeners,
		listenersUrl: listenersPage(band, services),
		llm,
		reasons,
		// read after this page's own AI calls, so they are counted
		neurons: Promise.all([llm, reasons]).then(
			async () => (await refusal(env.STORE)) ?? (await neuronsLeft(env.STORE))
		)
	};
};
