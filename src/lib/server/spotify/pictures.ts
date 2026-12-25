/** Adds a picture to each band in the saved library, a batch at a time. Run once, locally. */
import type { Band, Library } from '#lib/types.ts';

export interface Progress {
	remaining: number;
	/** Seconds Spotify asked us to wait, if it did. */
	retryAfter?: number;
}

export async function addPictures(
	library: Library,
	token: string,
	batch: number,
	pause = 250
): Promise<Progress> {
	// a band can be in both lists, so group the entries by ID
	const missing = new Map<string, Band[]>();
	for (const band of [...library.followed, ...library.fromAlbums]) {
		if (band.image !== undefined) continue;
		missing.set(band.id, [...(missing.get(band.id) ?? []), band]);
	}

	let done = 0;
	for (const [id, entries] of [...missing].slice(0, batch)) {
		const response = await fetch(`https://api.spotify.com/v1/artists/${id}`, {
			headers: { Authorization: `Bearer ${token}` }
		});
		if (response.status === 429) {
			const retryAfter = Number(response.headers.get('Retry-After')) || 30;
			return { remaining: missing.size - done, retryAfter };
		}
		if (!response.ok && response.status !== 404) {
			throw new Error(`Spotify artist failed: ${response.status}`);
		}
		const images = response.ok
			? (await response.json<{ images?: { url: string }[] }>()).images
			: undefined;
		// largest first: the smallest is enough for a list
		const image = images?.at(-1)?.url ?? '';
		for (const band of entries) band.image = image;
		done++;
		await new Promise((next) => setTimeout(next, pause));
	}
	return { remaining: missing.size - done };
}
