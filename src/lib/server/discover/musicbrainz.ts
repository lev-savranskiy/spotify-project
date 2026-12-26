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

export interface FoundArtist {
	id: string;
	name: string;
	tags?: { name: string; count: number }[];
	area?: { name: string };
}

export interface Search {
	/** How many match in total, which can be more than were returned. */
	count: number;
	/** The best matches first. */
	artists: FoundArtist[];
}

/** One search in MusicBrainz's query language. Throws if it cannot be asked. */
export async function searchArtists(query: string, limit: number, pause = 1100): Promise<Search> {
	const url = `https://musicbrainz.org/ws/2/artist?${new URLSearchParams({
		query,
		limit: String(limit),
		fmt: 'json'
	})}`;
	let response = await ask(url);
	// MusicBrainz allows one request a second and answers 503 when busy
	for (let attempt = 1; response.status === 503 && attempt <= 3; attempt++) {
		await new Promise((done) => setTimeout(done, pause * attempt));
		response = await ask(url);
	}
	if (!response.ok) throw new Error(`MusicBrainz failed: ${response.status}`);
	return response.json<Search>();
}

/** A name as it is written inside a query. */
export const quoted = (name: string) => `"${name.replace(/["\\]/g, '\\$&')}"`;

export function toInfo({ id, name, tags, area }: FoundArtist): ArtistInfo {
	const top = [...(tags ?? [])]
		.sort((a, b) => b.count - a.count)
		.slice(0, 6)
		.map((tag) => tag.name);
	return { id, name, tags: top, area: area?.name };
}

/** Null if MusicBrainz has no artist of this name. Throws if it cannot be asked. */
export async function lookupArtist(name: string, pause = 1100): Promise<ArtistInfo | null> {
	const { artists } = await searchArtists(`artist:${quoted(name)}`, 5, pause);
	const found = artists.find((a) => normalize(a.name) === normalize(name));
	return found ? toInfo(found) : null;
}
