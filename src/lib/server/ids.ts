/**
 * Fetches each band's MusicBrainz ID, genre tags and country once, so that visits do not
 * have to ask. Run locally. MusicBrainz answers for many artists in one request.
 */
import type { Band, Facts, Library } from '#lib/types.ts';
import { normalize } from '../normalize.ts';
import { USER_AGENT } from './agent';
import { quoted, searchArtists, toInfo } from './discover/musicbrainz';

/** A longer list of IDs makes the address too long for MusicBrainz. */
const IDS_AT_ONCE = 80;
export const NAMES_AT_ONCE = 20;
const LIMIT = 100;

/** Every entry of each band, by Spotify ID: a band can be in both lists. */
function byId(library: Library): Map<string, Band[]> {
	const bands = new Map<string, Band[]>();
	for (const band of [...library.followed, ...library.fromAlbums]) {
		bands.set(band.id, [...(bands.get(band.id) ?? []), band]);
	}
	return bands;
}

/** An empty MusicBrainz ID means that it has no such artist, so there is nothing to fetch. */
const unfinished = (library: Library, facts: Facts) =>
	[...byId(library)].filter(([id, [band]]) => band.mbid !== '' && !(id in facts));

/** MusicBrainz IDs that Wikidata knows, matched by exact Spotify ID. */
export async function addFromWikidata(library: Library): Promise<number> {
	const bands = byId(library);
	const ids = [...bands].filter(([, [band]]) => band.mbid === undefined).map(([id]) => id);
	let found = 0;
	for (let i = 0; i < ids.length; i += 400) {
		const values = ids.slice(i, i + 400).map((id) => JSON.stringify(id));
		// P1902 is the Spotify artist ID, P434 the MusicBrainz artist ID
		const query = `SELECT ?s ?mbid WHERE { VALUES ?s { ${values.join(' ')} } ?a wdt:P1902 ?s; wdt:P434 ?mbid }`;
		const response = await fetch('https://query.wikidata.org/sparql', {
			method: 'POST',
			headers: { 'User-Agent': USER_AGENT, Accept: 'application/sparql-results+json' },
			body: new URLSearchParams({ query })
		});
		if (!response.ok) throw new Error(`Wikidata failed: ${response.status}`);
		const data = await response.json<{
			results: { bindings: { s: { value: string }; mbid: { value: string } }[] };
		}>();
		for (const { s, mbid } of data.results.bindings) {
			for (const band of bands.get(s.value) ?? []) {
				if (band.mbid === undefined) found++;
				band.mbid = mbid.value;
			}
		}
	}
	return found;
}

/**
 * One request to MusicBrainz: first for bands whose ID is known, then by name for the rest.
 * Returns how many bands are still to do. Throws if MusicBrainz cannot be asked.
 */
export async function addFacts(
	library: Library,
	facts: Facts,
	names = NAMES_AT_ONCE
): Promise<number> {
	const todo = unfinished(library, facts);
	const known = todo.filter(([, [band]]) => band.mbid);

	if (known.length) {
		const batch = known.slice(0, IDS_AT_ONCE);
		const query = `arid:(${batch.map(([, [band]]) => band.mbid).join(' OR ')})`;
		const { artists } = await searchArtists(query, LIMIT);
		const found = new Map(artists.map((artist) => [artist.id, toInfo(artist)]));
		for (const [id, [band]] of batch) {
			const info = found.get(band.mbid!);
			// a merged or removed ID gets no tags, and is not asked again
			facts[id] = { tags: info?.tags ?? [], area: info?.area };
		}
	} else if (todo.length) {
		const batch = todo.slice(0, names);
		const query = `artist:(${batch.map(([, [band]]) => quoted(band.name)).join(' OR ')})`;
		const { artists, count } = await searchArtists(query, LIMIT);
		// too many namesakes to fit in one answer: ask about fewer names
		if (count > artists.length && batch.length > 1) {
			return addFacts(library, facts, Math.ceil(batch.length / 2));
		}
		for (const [id, entries] of batch) {
			const match = artists.find((a) => normalize(a.name) === normalize(entries[0].name));
			const info = match && toInfo(match);
			for (const band of entries) band.mbid = info?.id ?? '';
			facts[id] = { tags: info?.tags ?? [], area: info?.area };
		}
	}
	return unfinished(library, facts).length;
}
