import type { Band, Library, Suggestion } from '#lib/types.ts';
import { normalize } from '../spotify/known';

/** Every band the owner already has, once. */
export function ownBands(library: Library): Band[] {
	const bands = new Map<string, Band>();
	for (const band of [...library.followed, ...library.fromAlbums]) bands.set(band.id, band);
	return [...bands.values()];
}

/** The library as listed on the home page: a followed band is not repeated under albums. */
export function withoutRepeats(library: Library): Library {
	const followed = new Set(library.followed.map((band) => band.id));
	return { ...library, fromAlbums: library.fromAlbums.filter((band) => !followed.has(band.id)) };
}

/** Flags the bands the owner already has, matching by ID or by name. */
export function markOwned(suggestions: Suggestion[], library: Library): Suggestion[] {
	const bands = ownBands(library);
	const ids = new Set(bands.map((band) => band.id));
	const names = new Set(bands.map((band) => normalize(band.name)));
	return suggestions.map((s) => ({ ...s, owned: ids.has(s.id) || names.has(normalize(s.name)) }));
}

/** Only the bands the owner does not have. */
export function onlyNew(suggestions: Suggestion[], library: Library): Suggestion[] {
	return markOwned(suggestions, library).filter((s) => !s.owned);
}
