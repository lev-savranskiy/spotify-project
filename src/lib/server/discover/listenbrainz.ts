/**
 * Similar artists according to what ListenBrainz users play. Free, no key.
 * ListenBrainz identifies artists by MusicBrainz ID, so the name is looked up there first.
 */
import { normalize } from '../spotify/known';

export interface Candidate {
	name: string;
	/** Similarity from 0 to 1, relative to the closest artist. */
	match?: number;
	why?: string;
}

const ALGORITHM =
	'session_based_days_7500_session_300_contribution_5_threshold_10_limit_100_filter_True_skip_30';
const HEADERS = { 'User-Agent': 'spotify-project/0.0.1' };

async function findMbid(artist: string): Promise<string> {
	const query = new URLSearchParams({
		query: `artist:"${artist.replace(/["\\]/g, '\\$&')}"`,
		limit: '5',
		fmt: 'json'
	});
	const url = `https://musicbrainz.org/ws/2/artist?${query}`;
	let response = await fetch(url, { headers: HEADERS });
	// MusicBrainz allows one request a second and answers 503 when busy
	if (response.status === 503) {
		await new Promise((done) => setTimeout(done, 1100));
		response = await fetch(url, { headers: HEADERS });
	}
	if (!response.ok) throw new Error(`MusicBrainz failed: ${response.status}`);
	const { artists } = await response.json<{ artists: { id: string; name: string }[] }>();
	const found = artists.find((a) => normalize(a.name) === normalize(artist));
	if (!found) throw new Error(`MusicBrainz does not know "${artist}"`);
	return found.id;
}

export async function listenersSimilar(artist: string): Promise<Candidate[]> {
	const query = new URLSearchParams({
		artist_mbids: await findMbid(artist),
		algorithm: ALGORITHM
	});
	const response = await fetch(`https://labs.api.listenbrainz.org/similar-artists/json?${query}`, {
		headers: HEADERS
	});
	if (!response.ok) throw new Error(`ListenBrainz failed: ${response.status}`);
	const found = await response.json<{ name: string; score: number }[]>();
	const highest = Math.max(...found.map((a) => a.score));
	// more than shown, because bands the owner already has are hidden later
	return found
		.sort((a, b) => b.score - a.score)
		.slice(0, 20)
		.map(({ name, score }) => ({ name, match: score / highest }));
}
