/**
 * Pictures for the columns the nightly batch saved, each artist asked about once. Run
 * locally. Spotify gives the artist's photo and page; if it refuses or has none, an
 * album cover from Apple stands in.
 */
import type { Column, Library, Suggestion } from '#lib/types.ts';
import { normalize } from './spotify/known';
import { findArtist } from './spotify/search';
import { findArtwork } from './apple';
import { columnKey } from './discover/similar';

interface Art {
	/** Empty if neither source has a picture. */
	image: string;
	/** Set when Spotify found the artist. */
	id?: string;
	url?: string;
	/** Spotify has answered, so there is no point in asking again. */
	spotify: boolean;
}

export interface ArtworkResult {
	/** Artists asked about in this call. */
	looked: number;
	/** Artists still to ask about. */
	remaining: number;
	spotifyRefused: boolean;
	appleRefused: boolean;
}

const artKey = (name: string) => `art:${normalize(name)}`;

/** Every saved column of the batch's bands, with the ID of its band. */
async function columns(store: KVNamespace) {
	const ids = (await store.get<string[]>('batch:done', 'json')) ?? [];
	const found: { band: string; key: string; column: Column }[] = [];
	for (const band of ids) {
		for (const source of ['llm', 'listeners'] as const) {
			const key = columnKey(source, band);
			const column = await store.get<Column>(key, 'json');
			if (column) found.push({ band, key, column });
		}
	}
	return found;
}

/** The "why" lines are filed by suggestion ID, so they follow an ID that changes. */
async function renameReasons(store: KVNamespace, band: string, renamed: Map<string, string>) {
	const key = `why:v4:${band}`;
	const reasons = await store.get<Record<string, string>>(key, 'json');
	if (!reasons) return;
	const entries = Object.entries(reasons).map(([id, why]) => [renamed.get(id) ?? id, why]);
	await store.put(key, JSON.stringify(Object.fromEntries(entries)));
}

export async function addArtwork(
	library: Library,
	store: KVNamespace,
	/** Spotify app token, or null to leave Spotify alone. */
	token: string | null,
	count: number,
	pause = 3500
): Promise<ArtworkResult> {
	const saved = await columns(store);
	// the library's own pictures cost nothing
	const own = new Map<string, Art>();
	for (const band of [...library.followed, ...library.fromAlbums]) {
		if (band.image) {
			const { id, url, image } = band;
			own.set(artKey(band.name), { id, url, image, spotify: true });
		}
	}

	const known = new Map<string, Art | null>();
	const read = async (key: string) => {
		if (!known.has(key)) known.set(key, own.get(key) ?? (await store.get<Art>(key, 'json')));
		return known.get(key);
	};

	let looked = 0;
	let spotifyRefused = false;
	let appleRefused = false;
	const waiting = new Set<string>();

	async function ask(name: string, key: string, before?: Art | null): Promise<Art | undefined> {
		let art: Art | undefined;
		if (token && !spotifyRefused) {
			try {
				const artist = await findArtist(name, token);
				art = artist?.image
					? { id: artist.id, url: artist.url, image: artist.image, spotify: true }
					: { image: before?.image ?? '', spotify: true };
			} catch (cause) {
				console.error(cause);
				spotifyRefused = true;
			}
		}
		if (!art?.image && !before) {
			try {
				art = { image: await findArtwork(name), spotify: art?.spotify ?? false };
			} catch (cause) {
				console.error(cause);
				appleRefused = true;
				return undefined;
			}
		}
		if (art) {
			await store.put(key, JSON.stringify(art));
			known.set(key, art);
		}
		return art;
	}

	for (const { band, key: columnName, column } of saved) {
		let changed = false;
		const renamed = new Map<string, string>();
		const suggestions: Suggestion[] = [];
		for (const suggestion of column.suggestions) {
			let next = suggestion;
			if (suggestion.unchecked) {
				const key = artKey(suggestion.name);
				let art = await read(key);
				const worthAsking = !art || (!art.spotify && token !== null && !spotifyRefused);
				if (worthAsking && !appleRefused && looked < count) {
					looked++;
					art = (await ask(suggestion.name, key, art)) ?? art;
					await new Promise((done) => setTimeout(done, pause));
				}
				if (!art) waiting.add(key);
				else if (art.id && art.url) {
					const { id, url, image } = art;
					renamed.set(suggestion.id, id);
					next = { ...suggestion, id, url, image, unchecked: undefined };
					changed = true;
				} else if (art.image && art.image !== suggestion.image) {
					next = { ...suggestion, image: art.image };
					changed = true;
				}
			}
			suggestions.push(next);
		}
		if (changed) await store.put(columnName, JSON.stringify({ ...column, suggestions }));
		if (renamed.size) await renameReasons(store, band, renamed);
	}
	return { looked, remaining: waiting.size, spotifyRefused, appleRefused };
}
