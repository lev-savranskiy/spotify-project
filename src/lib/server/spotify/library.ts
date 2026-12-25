/** Reads the owner's followed artists and the artists of their saved albums. */
import type { AlbumBand, Band } from '#lib/types.ts';

const API = 'https://api.spotify.com/v1';

interface Artist {
	id: string;
	name: string;
	external_urls: { spotify: string };
}

interface Page<T> {
	items: T[];
	/** Full URL of the following page, or null on the last one. */
	next: string | null;
}

async function get<T>(url: string, accessToken: string): Promise<T> {
	const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
	if (!response.ok) {
		throw new Error(`Spotify request failed: ${response.status} ${new URL(url).pathname}`);
	}
	return response.json<T>();
}

function toBand(artist: Artist): Band {
	return { id: artist.id, name: artist.name, url: artist.external_urls.spotify };
}

function byName(a: Band, b: Band): number {
	return a.name.localeCompare(b.name);
}

export async function fetchFollowed(accessToken: string): Promise<Band[]> {
	const bands: Band[] = [];
	let url: string | null = `${API}/me/following?type=artist&limit=50`;
	while (url) {
		// this endpoint wraps its page in an `artists` property
		const data: { artists: Page<Artist> } = await get(url, accessToken);
		bands.push(...data.artists.items.map(toBand));
		url = data.artists.next;
	}
	return bands.sort(byName);
}

export async function fetchAlbumBands(accessToken: string): Promise<AlbumBand[]> {
	const bands = new Map<string, AlbumBand>();
	let url: string | null = `${API}/me/albums?limit=50`;
	while (url) {
		const data: Page<{ album: { artists: Artist[] } }> = await get(url, accessToken);
		for (const { album } of data.items) {
			for (const artist of album.artists) {
				const band = bands.get(artist.id) ?? { ...toBand(artist), albums: 0 };
				band.albums += 1;
				bands.set(artist.id, band);
			}
		}
		url = data.next;
	}
	return [...bands.values()].sort(byName);
}
