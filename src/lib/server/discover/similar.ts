/**
 * Each source is fetched, checked on Spotify and cached on its own,
 * so the page can show whichever answers first.
 */
import type { Band, Column, Source, Suggestion } from '#lib/types.ts';
import { normalize } from '../spotify/known';
import { findArtist } from '../spotify/search';
import { listenersSimilar, type Candidate } from './listenbrainz';
import { llmReasons, llmSimilar } from './llm';
import type { Background } from './background';
import type { ArtistInfo } from './musicbrainz';

/** Visitors can ask about any band, so new lookups are capped to stay within free allowances. */
export const DAILY_LOOKUPS = 200;

/** Counts one lookup. KV counters are not exact, which is fine for a rough cap. */
export async function spend(store: KVNamespace): Promise<boolean> {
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
	/** A description of the page's artist for the LLM. */
	background: () => Promise<Background>;
}

// the version changes when the question does, which leaves older answers behind
const VERSION: Record<Source, string> = { listeners: 'v2', llm: 'v3' };
export const columnKey = (source: Source, id: string) =>
	`similar:${source}:${VERSION[source]}:${id}`;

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

/** What can be shown when Spotify will not answer: the name, and where to search for it. */
export function unchecked({ name, match, why }: Candidate): Suggestion {
	const url = `https://open.spotify.com/search/${encodeURIComponent(name)}`;
	return { id: `name:${name}`, name, url, match, why, unchecked: true };
}

/** Looks names up a few at a time, to stay clear of Spotify's rate limit. */
async function verify(candidates: Candidate[], token: string): Promise<Suggestion[]> {
	const found: Suggestion[] = [];
	let refused = false;
	for (let i = 0; i < candidates.length; i += 4) {
		const batch = candidates.slice(i, i + 4).map(async (candidate) => {
			// after one refusal, asking again only makes the wait longer
			if (refused) return unchecked(candidate);
			try {
				const artist = await findArtist(candidate.name, token);
				return artist && { ...artist, match: candidate.match, why: candidate.why };
			} catch (cause) {
				console.error(cause);
				refused = true;
				return unchecked(candidate);
			}
		});
		for (const suggestion of await Promise.all(batch)) {
			if (suggestion && !found.some((s) => s.id === suggestion.id)) found.push(suggestion);
		}
	}
	return found;
}

/** Never rejects: a failure is something the page shows. */
export async function findColumn(source: Source, band: Band, services: Services): Promise<Column> {
	const { store, ai, token, about, background } = services;
	try {
		const cached = await readColumn(store, source, band.id);
		if (cached) return cached;
		if (!(await spend(store))) {
			return { suggestions: [], dropped: 0, failed: true, limited: true };
		}

		let candidates: Candidate[] = [];
		if (source === 'llm') {
			// the model can do without MusicBrainz, which is often busy
			const info = await about().catch(() => null);
			candidates = await llmSimilar(ai, store, band.name, info, await background());
		} else {
			// a remembered ID spares a request to MusicBrainz, which often refuses
			let mbid = band.mbid || (await store.get(`mbid:${band.id}`));
			if (!mbid) {
				try {
					mbid = (await about())?.id ?? null;
				} catch (cause) {
					console.error(cause);
					return { suggestions: [], dropped: 0, failed: true, busy: true };
				}
				if (mbid) await store.put(`mbid:${band.id}`, mbid);
			}
			if (mbid) candidates = await listenersSimilar(mbid);
		}
		const suggestions = await verify(candidates, token);
		const column = { suggestions, dropped: candidates.length - suggestions.length, failed: false };
		// kept for good when complete; empty or unchecked answers are tried again later
		const retryAfter = suggestions.some((s) => s.unchecked)
			? 60 * 60 * 6
			: suggestions.length
				? undefined
				: 60 * 60 * 24 * 7;
		await store.put(
			columnKey(source, band.id),
			JSON.stringify(column),
			retryAfter ? { expirationTtl: retryAfter } : undefined
		);
		return column;
	} catch (cause) {
		console.error(source, cause);
		return { suggestions: [], dropped: 0, failed: true };
	}
}

/**
 * ListenBrainz's own page for the artist, to compare with what we show. The ID is
 * remembered, so a saved column does not cost a MusicBrainz request on every visit.
 */
export async function listenersPage(
	band: Band,
	{ store, about }: Pick<Services, 'store' | 'about'>
): Promise<string> {
	const home = 'https://listenbrainz.org/';
	try {
		const key = `mbid:${band.id}`;
		let mbid = band.mbid || (await store.get(key));
		if (!mbid) {
			mbid = (await about())?.id ?? null;
			if (!mbid) return home;
			await store.put(key, mbid);
		}
		return `${home}artist/${mbid}/`;
	} catch (cause) {
		console.error('listenbrainz link', cause);
		return home;
	}
}

/** The LLM's sentence for each artist, by ID. Arrives after the list it explains. */
export async function findReasons(
	band: Band,
	suggestions: Suggestion[],
	{ store, ai, about, background }: Services
): Promise<Record<string, string>> {
	if (!suggestions.length) return {};
	try {
		const key = `why:v4:${band.id}`;
		const cached = await store.get<Record<string, string>>(key, 'json');
		if (cached) return cached;

		const names = suggestions.map((s) => s.name);
		const answers = await llmReasons(
			ai,
			store,
			band.name,
			await about().catch(() => null),
			await background(),
			names
		);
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
