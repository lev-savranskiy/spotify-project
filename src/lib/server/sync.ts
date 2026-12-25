import type { Library } from '#lib/types.ts';
import { refreshTokens } from './spotify/auth';
import { fetchAlbumBands, fetchFollowed } from './spotify/library';

export async function readLibrary(store: KVNamespace): Promise<Library | null> {
	return store.get<Library>('library', 'json');
}

export async function syncLibrary(store: KVNamespace, clientId: string): Promise<void> {
	const refreshToken = await store.get('refresh_token');
	if (!refreshToken) throw new Error('No saved login');

	const tokens = await refreshTokens(clientId, refreshToken);
	// a new refresh token replaces the old one, which stops working
	if (tokens.refreshToken) await store.put('refresh_token', tokens.refreshToken);

	const library: Library = {
		followed: await fetchFollowed(tokens.accessToken),
		fromAlbums: await fetchAlbumBands(tokens.accessToken),
		syncedAt: new Date().toISOString()
	};
	await store.put('library', JSON.stringify(library));
}
