/**
 * A short description and a genre for the LLM, so it does not have to guess from a name.
 * From Wikipedia and Apple's public catalogue search; neither needs a key.
 */
import { normalize } from '../spotify/known';
import { LOOKUP_MS } from '../timeout';

export interface Background {
	/** The opening of the artist's Wikipedia article. */
	summary?: string;
	genre?: string;
}

const HEADERS = { 'User-Agent': 'spotify-project/0.0.1' };
const MUSICAL = /\b(singer|band|musician|rapper|producer|DJ|group|duo|composer|songwriter)\b/i;

async function wikipedia(name: string): Promise<string | undefined> {
	const query = new URLSearchParams({
		action: 'query',
		format: 'json',
		generator: 'search',
		gsrsearch: `"${name.replace(/"/g, ' ')}" music`,
		gsrlimit: '5',
		prop: 'extracts',
		exintro: '1',
		explaintext: '1',
		exsentences: '3',
		exlimit: '5'
	});
	const response = await fetch(`https://en.wikipedia.org/w/api.php?${query}`, {
		headers: HEADERS,
		signal: AbortSignal.timeout(LOOKUP_MS)
	});
	if (!response.ok) throw new Error(`Wikipedia failed: ${response.status}`);
	const data = await response.json<{
		query?: { pages: Record<string, { title: string; extract?: string }> };
	}>();
	// only an article titled with the name, such as "Muse (band)", and about music
	const page = Object.values(data.query?.pages ?? {}).find(
		({ title, extract }) =>
			normalize(title.replace(/ \([^)]*\)$/, '')) === normalize(name) && MUSICAL.test(extract ?? '')
	);
	return page?.extract?.trim().slice(0, 500);
}

async function appleGenre(name: string): Promise<string | undefined> {
	const query = new URLSearchParams({ term: name, entity: 'musicArtist', limit: '5' });
	const response = await fetch(`https://itunes.apple.com/search?${query}`, {
		headers: HEADERS,
		signal: AbortSignal.timeout(LOOKUP_MS)
	});
	if (!response.ok) throw new Error(`Apple search failed: ${response.status}`);
	const { results } = await response.json<{
		results: { artistName: string; primaryGenreName?: string }[];
	}>();
	return results.find((r) => normalize(r.artistName) === normalize(name))?.primaryGenreName;
}

/** Never rejects: these are hints, and the model can be asked without them. */
export async function findBackground(name: string): Promise<Background> {
	const hint = (request: Promise<string | undefined>) =>
		request.catch((cause: unknown) => {
			console.error(cause);
			return undefined;
		});
	const [summary, genre] = await Promise.all([hint(wikipedia(name)), hint(appleGenre(name))]);
	return { summary, genre };
}
