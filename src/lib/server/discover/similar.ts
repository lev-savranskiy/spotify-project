/** Asks both sources, checks every name on Spotify and caches the result. */
import type { Band, Similar, Suggestion } from '#lib/types.ts';
import { appToken, findArtist } from '../spotify/search';
import { normalize } from '../spotify/known';
import { lastfmSimilar, type Candidate } from './lastfm';
import { llmReasons, llmSimilar } from './llm';

const WEEK = 60 * 60 * 24 * 7;

export interface Services {
	store: KVNamespace;
	ai: Ai;
	lastfmKey: string;
	clientId: string;
	clientSecret: string;
}

export function readSimilar(store: KVNamespace, id: string): Promise<Similar | null> {
	return store.get<Similar>(`similar:${id}`, 'json');
}

/** Looks names up a few at a time, to stay clear of Spotify's rate limit. */
async function verify(candidates: Candidate[], token: string): Promise<Suggestion[]> {
	const found: Suggestion[] = [];
	for (let i = 0; i < candidates.length; i += 4) {
		const batch = candidates.slice(i, i + 4).map(async ({ name, match, why }) => {
			const artist = await findArtist(name, token);
			return artist && { ...artist, match, why };
		});
		for (const suggestion of await Promise.all(batch)) {
			if (suggestion && !found.some((s) => s.id === suggestion.id)) found.push(suggestion);
		}
	}
	return found;
}

export async function findSimilar(band: Band, services: Services): Promise<Similar> {
	const cached = await readSimilar(services.store, band.id);
	if (cached) return cached;

	const { ai, store } = services;
	const token = await appToken(store, services.clientId, services.clientSecret);
	const failed: Similar['failed'] = [];
	const failure = (source: 'lastfm' | 'llm') => (cause: unknown) => {
		console.error(source, cause);
		failed.push(source);
		return [] as Candidate[];
	};
	const [fromLastfm, fromLlm] = await Promise.all([
		lastfmSimilar(band.name, services.lastfmKey).catch(failure('lastfm')),
		llmSimilar(ai, band.name).catch(failure('llm'))
	]);

	let lastfm = await verify(fromLastfm, token);
	if (lastfm.length) {
		const names = lastfm.map((s) => s.name);
		// explanations are a bonus: the list still shows without them
		const reasons = await llmReasons(ai, band.name, names).catch(() => []);
		const why = new Map(reasons.map((r) => [normalize(r.name), r.why]));
		lastfm = lastfm.map((s) => ({ ...s, why: why.get(normalize(s.name)) }));
	}
	const llm = await verify(fromLlm, token);

	const self = await findArtist(band.name, token);
	const similar: Similar = {
		artist: { ...band, image: self?.id === band.id ? self.image : undefined },
		lastfm,
		llm,
		llmDropped: fromLlm.length - llm.length,
		failed
	};
	// a failed source is tried again on the next visit
	if (!failed.length) {
		await store.put(`similar:${band.id}`, JSON.stringify(similar), { expirationTtl: WEEK });
	}
	return similar;
}
