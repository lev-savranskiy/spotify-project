/**
 * Adds a picture to each band in the saved library, a batch at a time. Run once, locally.
 * Uses Spotify's public embed lookup (oEmbed): no token, and not the Web API's quota.
 * Where Spotify has no picture, an album cover from Apple stands in.
 */
import type { Band, Library } from '#lib/types.ts';
import { findArtwork } from '../apple.ts';
import { LOOKUP_MS } from '../timeout.ts';

export interface Progress {
	remaining: number;
	/** Seconds Spotify asked us to wait, if it did. */
	retryAfter?: number;
}

export async function addPictures(library: Library, batch: number, pause = 250): Promise<Progress> {
	// a band can be in both lists, so group the entries by ID
	const missing = new Map<string, Band[]>();
	for (const band of [...library.followed, ...library.fromAlbums]) {
		if (band.image || band.appleTried) continue;
		missing.set(band.id, [...(missing.get(band.id) ?? []), band]);
	}

	let done = 0;
	for (const [id, entries] of [...missing].slice(0, batch)) {
		let { image } = entries[0];
		// an empty string means Spotify was already asked and has no picture
		if (image === undefined) {
			const query = new URLSearchParams({ url: `https://open.spotify.com/artist/${id}` });
			const response = await fetch(`https://open.spotify.com/oembed?${query}`, {
				signal: AbortSignal.timeout(LOOKUP_MS)
			});
			if (response.status === 429) {
				const retryAfter = Number(response.headers.get('Retry-After')) || 30;
				return { remaining: missing.size - done, retryAfter };
			}
			if (!response.ok && response.status !== 404) {
				throw new Error(`Spotify oEmbed failed: ${response.status}`);
			}
			image = response.ok
				? ((await response.json<{ thumbnail_url?: string }>()).thumbnail_url ?? '')
				: '';
			for (const band of entries) band.image = image;
		}
		if (!image) {
			try {
				image = await findArtwork(entries[0].name);
			} catch (cause) {
				// Apple allows about 20 searches a minute
				console.error(cause);
				return { remaining: missing.size - done, retryAfter: 60 };
			}
			for (const band of entries) Object.assign(band, { image, appleTried: true });
		}
		done++;
		await new Promise((next) => setTimeout(next, pause));
	}
	return { remaining: missing.size - done };
}
