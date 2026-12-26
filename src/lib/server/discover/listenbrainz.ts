/**
 * Similar artists according to what ListenBrainz users play. Free, no key.
 * ListenBrainz identifies artists by MusicBrainz ID.
 */
import { USER_AGENT } from '../agent';
import { SLOW_MS } from '../timeout';

export interface Candidate {
	name: string;
	/** Similarity from 0 to 1, relative to the closest artist. */
	match?: number;
	why?: string;
}

// the setting listenbrainz.org uses on its artist pages; stricter ones return far fewer artists
const ALGORITHM =
	'session_based_days_7500_session_300_contribution_3_threshold_10_limit_100_filter_True_skip_30';
const HEADERS = { 'User-Agent': USER_AGENT };

export async function listenersSimilar(mbid: string): Promise<Candidate[]> {
	const query = new URLSearchParams({
		artist_mbids: mbid,
		algorithm: ALGORITHM
	});
	const response = await fetch(`https://labs.api.listenbrainz.org/similar-artists/json?${query}`, {
		headers: HEADERS,
		signal: AbortSignal.timeout(SLOW_MS)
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
