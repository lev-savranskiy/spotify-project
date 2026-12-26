/**
 * Looks up each band's MusicBrainz ID ahead of time, so visitors rarely wait for MusicBrainz.
 * Run locally. Wikidata matches by exact Spotify ID; MusicBrainz, by name, covers the rest.
 */
import type { Band, Library } from '#lib/types.ts';
import { USER_AGENT } from './agent';
import { lookupArtist } from './discover/musicbrainz';

export interface IdProgress {
	/** Bands still without an answer. */
	remaining: number;
	/** How many of this batch were answered. */
	answered: number;
}

/** Every entry of each band that has no answer yet: a band can be in both lists. */
function unknown(library: Library): Map<string, Band[]> {
	const bands = new Map<string, Band[]>();
	for (const band of [...library.followed, ...library.fromAlbums]) {
		if (band.mbid !== undefined) continue;
		bands.set(band.id, [...(bands.get(band.id) ?? []), band]);
	}
	return bands;
}

export async function addFromWikidata(library: Library): Promise<IdProgress> {
	const bands = unknown(library);
	const ids = [...bands.keys()];
	const found = new Set<string>();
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
			for (const band of bands.get(s.value) ?? []) band.mbid = mbid.value;
			found.add(s.value);
		}
	}
	return { remaining: bands.size - found.size, answered: found.size };
}

/** `skip` moves past bands that MusicBrainz was too busy to answer for. */
export async function addFromMusicBrainz(
	library: Library,
	batch: number,
	skip = 0,
	pause = 1100
): Promise<IdProgress> {
	const bands = [...unknown(library).values()];
	let answered = 0;
	for (const entries of bands.slice(skip, skip + batch)) {
		try {
			const info = await lookupArtist(entries[0].name);
			for (const band of entries) band.mbid = info?.id ?? '';
			answered++;
		} catch (cause) {
			// left without an answer, so a later run asks again
			console.error(cause);
		}
		await new Promise((next) => setTimeout(next, pause));
	}
	return { remaining: bands.length - answered, answered };
}
