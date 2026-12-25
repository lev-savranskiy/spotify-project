/**
 * Each source is fetched, checked on Spotify and cached on its own,
 * so the page can show whichever answers first.
 */
import type { Band, Column, Source, Suggestion } from '#lib/types.ts';
import { normalize } from '../spotify/known';
import { findArtist } from '../spotify/search';
import { listenersSimilar, type Candidate } from './listenbrainz';
import { llmReasons, llmSimilar } from './llm';

const WEEK = 60 * 60 * 24 * 7;

export interface Services {
	store: KVNamespace;
	ai: Ai;
	/** Spotify app token */
	token: string;
}

async function readColumn(store: KVNamespace, source: Source, id: string): Promise<Column | null> {
	return store.get<Column>(`similar:${source}:${id}`, 'json');
}

/** Everything already suggested for an artist, by either source. */
export async function readSuggestions(store: KVNamespace, id: string): Promise<Suggestion[]> {
	const columns = await Promise.all([
		readColumn(store, 'listeners', id),
		readColumn(store, 'llm', id)
	]);
	return columns.flatMap((column) => column?.suggestions ?? []);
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

/** Never rejects: a failure is something the page shows. */
export async function findColumn(source: Source, band: Band, services: Services): Promise<Column> {
	const { store, ai, token } = services;
	try {
		const cached = await readColumn(store, source, band.id);
		if (cached) return cached;

		const candidates =
			source === 'llm' ? await llmSimilar(ai, band.name) : await listenersSimilar(band.name);
		const suggestions = await verify(candidates, token);
		const column = { suggestions, dropped: candidates.length - suggestions.length, failed: false };
		await store.put(`similar:${source}:${band.id}`, JSON.stringify(column), {
			expirationTtl: WEEK
		});
		return column;
	} catch (cause) {
		console.error(source, cause);
		return { suggestions: [], dropped: 0, failed: true };
	}
}

/** The LLM's sentence for each artist, by ID. Arrives after the list it explains. */
export async function findReasons(
	band: Band,
	suggestions: Suggestion[],
	{ store, ai }: Services
): Promise<Record<string, string>> {
	if (!suggestions.length) return {};
	try {
		const key = `why:${band.id}`;
		const cached = await store.get<Record<string, string>>(key, 'json');
		if (cached) return cached;

		const names = suggestions.map((s) => s.name);
		const answers = await llmReasons(ai, band.name, names);
		const reasons: Record<string, string> = {};
		for (const { id, name } of suggestions) {
			const why = answers.find((a) => normalize(a.name) === normalize(name))?.why;
			if (why) reasons[id] = why;
		}
		await store.put(key, JSON.stringify(reasons), { expirationTtl: WEEK });
		return reasons;
	} catch (cause) {
		console.error('reasons', cause);
		return {};
	}
}
