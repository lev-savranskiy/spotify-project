import type { Band, Library, Suggestion } from '#lib/types.ts';
import { normalize } from '../spotify/known';

/** Every band the owner already has, once. */
export function ownBands(library: Library): Band[] {
	const bands = new Map<string, Band>();
	for (const band of [...library.followed, ...library.fromAlbums]) bands.set(band.id, band);
	return [...bands.values()];
}

/** Drops bands the owner already has, matching by ID or by name. */
export function onlyNew(suggestions: Suggestion[], library: Library): Suggestion[] {
	const bands = ownBands(library);
	const ids = new Set(bands.map((band) => band.id));
	const names = new Set(bands.map((band) => normalize(band.name)));
	return suggestions.filter((s) => !ids.has(s.id) && !names.has(normalize(s.name)));
}
