/** Spotify search with an app token, so visitors never touch the owner's login. */
import type { Artist } from '#lib/types.ts';
import { normalize } from './known';
import { LOOKUP_MS } from '../timeout';

export async function appToken(
	store: KVNamespace,
	clientId: string,
	clientSecret: string
): Promise<string> {
	const cached = await store.get('app_token');
	if (cached) return cached;

	if (!clientSecret) {
		throw new Error('SPOTIFY_CLIENT_SECRET is empty: set it in .dev.vars and restart');
	}

	const response = await fetch('https://accounts.spotify.com/api/token', {
		method: 'POST',
		signal: AbortSignal.timeout(LOOKUP_MS),
		headers: { Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}` },
		body: new URLSearchParams({ grant_type: 'client_credentials' })
	});
	if (!response.ok) {
		throw new Error(`Spotify app token failed: ${response.status} ${await response.text()}`);
	}
	const { access_token } = await response.json<{ access_token: string }>();
	// tokens live for an hour
	await store.put('app_token', access_token, { expirationTtl: 3000 });
	return access_token;
}

/** The artist whose name matches exactly, or null: this weeds out invented names. */
export async function findArtist(name: string, token: string): Promise<Artist | null> {
	const query = new URLSearchParams({ q: name, type: 'artist', limit: '5' });
	const response = await fetch(`https://api.spotify.com/v1/search?${query}`, {
		headers: { Authorization: `Bearer ${token}` },
		signal: AbortSignal.timeout(LOOKUP_MS)
	});
	if (!response.ok) throw new Error(`Spotify search failed: ${response.status}`);
	const data = await response.json<{
		artists: {
			items: {
				id: string;
				name: string;
				external_urls: { spotify: string };
				images?: { url: string }[];
			}[];
		};
	}>();
	const found = data.artists.items.find((item) => normalize(item.name) === normalize(name));
	if (!found) return null;
	// images come largest first; the middle one suits a thumbnail
	const image = found.images?.[1] ?? found.images?.[0];
	return { id: found.id, name: found.name, url: found.external_urls.spotify, image: image?.url };
}
