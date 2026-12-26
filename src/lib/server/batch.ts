/**
 * Prepares both columns for the owner's bands ahead of time, a night's worth at a go.
 * Run locally. Spotify is not asked, so a saved suggestion has a name, a search link
 * and no picture. The "why" lines are left until somebody opens the page.
 */
import type { Band, Column, Library, Source, Suggestion } from '#lib/types.ts';
import { normalize } from './spotify/known';
import { aboutBand } from './discover/about';
import { refusal } from './discover/allowance';
import { findBackground } from './discover/background';
import { listenersSimilar, type Candidate } from './discover/listenbrainz';
import { llmSimilar } from './discover/llm';
import { columnKey, unchecked } from './discover/similar';

const PROGRESS = 'batch:done';
/** This many failures in a row means something is broken, such as the Cloudflare login. */
const GIVE_UP_AFTER = 5;

export interface BatchResult {
	/** Bands finished in this call. */
	finished: number;
	remaining: number;
	stopped?: 'allowance' | 'failing';
}

/** Makes sure a column is saved without an expiry date, asking its source only if needed. */
async function keep(
	store: KVNamespace,
	source: Source,
	band: Band,
	ask: () => Promise<Candidate[]>
): Promise<void> {
	const key = columnKey(source, band.id);
	const saved = await store.get<Column>(key, 'json');
	if (saved?.suggestions.length) {
		// an unchecked answer was saved for a few hours only
		if (saved.suggestions.some((s) => s.unchecked)) await store.put(key, JSON.stringify(saved));
		return;
	}
	const names = new Set([normalize(band.name)]);
	const suggestions: Suggestion[] = [];
	for (const candidate of await ask()) {
		const name = normalize(candidate.name);
		if (names.has(name)) continue;
		names.add(name);
		suggestions.push(unchecked(candidate));
	}
	// an empty answer is left to the page, which tries again later
	if (!suggestions.length) return;
	const column: Column = { suggestions, dropped: 0, failed: false };
	await store.put(key, JSON.stringify(column));
}

async function prepare(band: Band, store: KVNamespace, ai: Ai): Promise<void> {
	await keep(store, 'llm', band, async () => {
		// the model can do without MusicBrainz, which is often busy
		const info = await aboutBand(band, store).catch(() => null);
		return llmSimilar(ai, store, band.name, info, await findBackground(band.name));
	});
	await keep(store, 'listeners', band, async () => {
		const mbid =
			band.mbid || (await store.get(`mbid:${band.id}`)) || (await aboutBand(band, store))?.id || '';
		return mbid ? listenersSimilar(mbid) : [];
	});
}

/** Works through up to `count` bands that are not done yet. A failed one is tried again. */
export async function runBatch(
	library: Library,
	store: KVNamespace,
	ai: Ai,
	count: number
): Promise<BatchResult> {
	const bands = new Map<string, Band>();
	for (const band of [...library.followed, ...library.fromAlbums]) bands.set(band.id, band);
	const done = new Set((await store.get<string[]>(PROGRESS, 'json')) ?? []);
	const todo = [...bands.values()].filter((band) => !done.has(band.id));

	let finished = 0;
	let failures = 0;
	let stopped: BatchResult['stopped'];
	for (const band of todo) {
		if (finished >= count) break;
		try {
			await prepare(band, store, ai);
			done.add(band.id);
			finished++;
			failures = 0;
		} catch (cause) {
			console.error(band.name, cause);
			if (await refusal(store)) stopped = 'allowance';
			else if (++failures >= GIVE_UP_AFTER) stopped = 'failing';
			if (stopped) break;
		}
	}
	await store.put(PROGRESS, JSON.stringify([...done]));
	return { finished, remaining: todo.length - finished, stopped };
}
