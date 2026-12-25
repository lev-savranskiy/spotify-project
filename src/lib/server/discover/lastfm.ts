/** Similar artists according to what Last.fm listeners play. */

export interface Candidate {
	name: string;
	match?: number;
	why?: string;
}

export async function lastfmSimilar(artist: string, apiKey: string): Promise<Candidate[]> {
	if (!apiKey) throw new Error('LASTFM_API_KEY is not set');
	const query = new URLSearchParams({
		method: 'artist.getsimilar',
		artist,
		api_key: apiKey,
		format: 'json',
		autocorrect: '1',
		limit: '12'
	});
	const response = await fetch(`https://ws.audioscrobbler.com/2.0/?${query}`, {
		headers: { 'User-Agent': 'spotify-project' }
	});
	const data = await response.json<{
		similarartists?: { artist: { name: string; match: string }[] };
		message?: string;
	}>();
	if (!data.similarartists) {
		throw new Error(`Last.fm failed: ${data.message ?? response.status}`);
	}
	return data.similarartists.artist.map(({ name, match }) => ({ name, match: Number(match) }));
}
