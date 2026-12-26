/** What MusicBrainz knows about an artist: the ID ListenBrainz needs, and genre hints for the LLM. */
import { USER_AGENT } from '../agent';
import { normalize } from '../spotify/known';
import { LOOKUP_MS } from '../timeout';

export interface ArtistInfo {
	id: string;
	/** As MusicBrainz spells it. */
	name: string;
	/** Genre tags, the most used first. */
	tags: string[];
	/** Where the artist is from. */
	area?: string;
}

const HEADERS = { 'User-Agent': USER_AGENT };

const ask = (url: string) =>
	fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(LOOKUP_MS) });

/** Null if MusicBrainz has no artist of this name. Throws if it cannot be asked. */
export async function lookupArtist(name: string, pause = 1100): Promise<ArtistInfo | null> {
	const query = new URLSearchParams({
		query: `artist:"${name.replace(/["\\]/g, '\\$&')}"`,
		limit: '5',
		fmt: 'json'
	});
	const url = `https://musicbrainz.org/ws/2/artist?${query}`;
	let response = await ask(url);
	// MusicBrainz allows one request a second and answers 503 when busy
	for (let attempt = 1; response.status === 503 && attempt <= 3; attempt++) {
		await new Promise((done) => setTimeout(done, pause * attempt));
		response = await ask(url);
	}
	if (!response.ok) throw new Error(`MusicBrainz failed: ${response.status}`);

	const { artists } = await response.json<{
		artists: {
			id: string;
			name: string;
			tags?: { name: string; count: number }[];
			area?: { name: string };
		}[];
	}>();
	const found = artists.find((a) => normalize(a.name) === normalize(name));
	if (!found) return null;
	const tags = [...(found.tags ?? [])]
		.sort((a, b) => b.count - a.count)
		.slice(0, 6)
		.map((tag) => tag.name);
	return { id: found.id, name: found.name, tags, area: found.area?.name };
}
