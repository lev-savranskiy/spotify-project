/** MusicBrainz's facts about a band, from what is saved if at all possible. */
import type { Band, Facts } from '#lib/types.ts';
import { lookupArtist, type ArtistInfo } from './musicbrainz';

/** Throws only if nothing is saved and MusicBrainz cannot be asked. */
export async function aboutBand(band: Band, store: KVNamespace): Promise<ArtistInfo | null> {
	if (band.mbid === '') return null;
	if (band.mbid) {
		const facts = await store.get<Facts>('facts', 'json');
		const saved = facts?.[band.id];
		if (saved) return { id: band.mbid, name: band.name, ...saved };
	}

	// suggested and typed bands are asked about once
	const key = `artist:${band.id}`;
	const cached = await store.get<{ info: ArtistInfo | null }>(key, 'json');
	if (cached) return cached.info;
	const info = await lookupArtist(band.name);
	await store.put(key, JSON.stringify({ info }));
	return info;
}
