/** Album art from Apple's public search, for bands that Spotify has no picture of. */
import { normalize } from '../normalize.ts';
import { LOOKUP_MS } from './timeout.ts';

/**
 * The cover of one album by an artist of exactly this name, or '' if there is none.
 * Matching is by name, so a namesake's cover is possible. Throws if Apple refuses.
 */
export async function findArtwork(name: string): Promise<string> {
	const query = new URLSearchParams({
		term: name,
		entity: 'album',
		attribute: 'artistTerm',
		limit: '10'
	});
	const response = await fetch(`https://itunes.apple.com/search?${query}`, {
		signal: AbortSignal.timeout(LOOKUP_MS)
	});
	if (!response.ok) throw new Error(`Apple search failed: ${response.status}`);
	const { results } = await response.json<{
		results: { artistName: string; artworkUrl100?: string }[];
	}>();
	const found = results.find(
		(album) => album.artworkUrl100 && normalize(album.artistName) === normalize(name)
	);
	// the same file exists in larger sizes
	return found?.artworkUrl100?.replace('100x100', '320x320') ?? '';
}
