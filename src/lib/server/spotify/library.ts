/**
 * Reads one page of the owner's followed artists or saved albums. One page per request,
 * because Cloudflare's free plan limits how many calls a single request may make.
 */
import type { Band, LibraryKind, LibraryPage } from '#lib/types.ts';

const API = 'https://api.spotify.com/v1';
const FIRST_PAGE: Record<LibraryKind, string> = {
	followed: `${API}/me/following?type=artist&limit=50`,
	albums: `${API}/me/albums?limit=50`
};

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
	const request = () => fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
	let response = await request();
	// too many requests: Spotify says how many seconds to wait
	if (response.status === 429) {
		const seconds = Math.min(Number(response.headers.get('Retry-After')) || 1, 10);
		await new Promise((done) => setTimeout(done, seconds * 1000));
		response = await request();
	}
	if (!response.ok) {
		throw new Error(`Spotify request failed: ${response.status} ${new URL(url).pathname}`);
	}
	return response.json<T>();
}

function toBand(artist: Artist): Band {
	return { id: artist.id, name: artist.name, url: artist.external_urls.spotify };
}

export async function fetchPage(
	kind: LibraryKind,
	accessToken: string,
	next?: string
): Promise<LibraryPage> {
	// `next` comes back through the browser, and the token must only ever go to Spotify
	if (next && !next.startsWith(`${API}/me/`)) throw new Error('Unexpected page URL');
	const url = next ?? FIRST_PAGE[kind];

	if (kind === 'followed') {
		// this endpoint wraps its page in an `artists` property
		const { artists } = await get<{ artists: Page<Artist> }>(url, accessToken);
		return { bands: artists.items.map(toBand), next: artists.next };
	}
	const page = await get<Page<{ album: { artists: Artist[] } }>>(url, accessToken);
	// one entry per album and artist, so the browser can count albums per band
	const bands = page.items.flatMap(({ album }) => album.artists.map(toBand));
	return { bands, next: page.next };
}
