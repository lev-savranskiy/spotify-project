import { normalize } from './normalize.ts';

export interface Preview {
	title: string;
	/** A 30-second clip */
	audio: string;
	/** The song on Apple Music; Apple asks for previews to link to it */
	url: string;
}

interface Result {
	artistName: string;
	trackName: string;
	previewUrl?: string;
	trackViewUrl: string;
}

/**
 * One song by the artist from Apple's public search, which needs no key. It is called
 * from the visitor's browser, so Apple's rate limit applies to each visitor separately.
 * The artist name must match exactly, or a namesake's song could be played.
 */
export async function findPreview(name: string, fetcher = fetch): Promise<Preview | null> {
	const query = new URLSearchParams({
		term: name,
		entity: 'song',
		attribute: 'artistTerm',
		limit: '10'
	});
	const response = await fetcher(`https://itunes.apple.com/search?${query}`);
	if (!response.ok) throw new Error(`Apple search failed: ${response.status}`);
	const { results }: { results: Result[] } = await response.json();
	const song = results.find(
		(result) => result.previewUrl && normalize(result.artistName) === normalize(name)
	);
	return song?.previewUrl
		? { title: song.trackName, audio: song.previewUrl, url: song.trackViewUrl }
		: null;
}
