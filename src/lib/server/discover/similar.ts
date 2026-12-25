/**
 * Each source is fetched, checked on Spotify and cached on its own,
 * so the page can show whichever answers first.
 */
import type { Band, Column, Source, Suggestion } from '#lib/types.ts';
import { normalize } from '../spotify/known';
import { findArtist } from '../spotify/search';
import { listenersSimilar, type Candidate } from './listenbrainz';
import { llmReasons, llmSimilar } from './llm';
import type { ArtistInfo } from './musicbrainz';

/** Visitors can ask about any band, so new lookups are capped to stay within free allowances. */
export const DAILY_LOOKUPS = 200;

/** Counts one lookup. KV counters are not exact, which is fine for a rough cap. */
async function spend(store: KVNamespace): Promise<boolean> {
	const key = `lookups:${new Date().toISOString().slice(0, 10)}`;
	const used = Number(await store.get(key));
	if (used >= DAILY_LOOKUPS) return false;
	await store.put(key, String(used + 1), { expirationTtl: 60 * 60 * 48 });
	return true;
}

export interface Services {
	store: KVNamespace;
	ai: Ai;
	/** Spotify app token */
	token: string;
	/** MusicBrainz's facts about the page's artist, fetched once for both columns. */
	about: () => Promise<ArtistInfo | null>;
}

// the version changes when the question does, which leaves older answers behind
const columnKey = (source: Source, id: string) => `similar:${source}:v2:${id}`;

async function readColumn(store: KVNamespace, source: Source, id: string): Promise<Column | null> {
	return store.get<Column>(columnKey(source, id), 'json');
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
	const { store, ai, token, about } = services;
	try {
		const cached = await readColumn(store, source, band.id);
		if (cached) return cached;
		if (!(await spend(store))) {
			return { suggestions: [], dropped: 0, failed: true, limited: true };
		}

		const info = await about();
		let candidates: Candidate[] = [];
		if (source === 'llm') candidates = await llmSimilar(ai, store, band.name, info);
		else if (info) candidates = await listenersSimilar(info.id);
		const suggestions = await verify(candidates, token);
		const column = { suggestions, dropped: candidates.length - suggestions.length, failed: false };
		// an empty answer is checked again later, because listening data grows
		await store.put(
			columnKey(source, band.id),
			JSON.stringify(column),
			suggestions.length ? undefined : { expirationTtl: 60 * 60 * 24 * 7 }
		);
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
	{ store, ai, about }: Services
): Promise<Record<string, string>> {
	if (!suggestions.length) return {};
	try {
		const key = `why:v3:${band.id}`;
		const cached = await store.get<Record<string, string>>(key, 'json');
		if (cached) return cached;

		const names = suggestions.map((s) => s.name);
		const answers = await llmReasons(ai, store, band.name, await about().catch(() => null), names);
		const reasons: Record<string, string> = {};
		for (const { id, name } of suggestions) {
			const why = answers.find((a) => normalize(a.name) === normalize(name))?.why;
			if (why) reasons[id] = why;
		}
		await store.put(key, JSON.stringify(reasons));
		return reasons;
	} catch (cause) {
		console.error('reasons', cause);
		return {};
	}
}
