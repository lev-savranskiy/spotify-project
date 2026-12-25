/** Asks both sources, checks every name on Spotify and caches the result. */
import type { Band, Similar, Suggestion } from '#lib/types.ts';
import { appToken, findArtist } from '../spotify/search';
import { normalize } from '../spotify/known';
import { listenersSimilar, type Candidate } from './listenbrainz';
import { llmReasons, llmSimilar } from './llm';

const WEEK = 60 * 60 * 24 * 7;

export interface Services {
	store: KVNamespace;
	ai: Ai;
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
	const failure = (source: 'listeners' | 'llm') => (cause: unknown) => {
		console.error(source, cause);
		failed.push(source);
		return [] as Candidate[];
	};
	const [fromListeners, fromLlm] = await Promise.all([
		listenersSimilar(band.name).catch(failure('listeners')),
		llmSimilar(ai, band.name).catch(failure('llm'))
	]);

	let listeners = await verify(fromListeners, token);
	if (listeners.length) {
		const names = listeners.map((s) => s.name);
		// explanations are a bonus: the list still shows without them
		const reasons = await llmReasons(ai, band.name, names).catch(() => []);
		const why = new Map(reasons.map((r) => [normalize(r.name), r.why]));
		listeners = listeners.map((s) => ({ ...s, why: why.get(normalize(s.name)) }));
	}
	const llm = await verify(fromLlm, token);

	const self = await findArtist(band.name, token);
	const similar: Similar = {
		artist: { ...band, image: self?.id === band.id ? self.image : undefined },
		listeners,
		llm,
		llmDropped: fromLlm.length - llm.length,
		failed
	};
	// saved even when a source failed, because following a suggestion reads it back;
	// the short lifetime means the failed source is soon tried again
	await store.put(`similar:${band.id}`, JSON.stringify(similar), {
		expirationTtl: failed.length ? 300 : WEEK
	});
	return similar;
}
