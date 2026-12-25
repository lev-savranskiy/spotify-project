import type { Library } from '#lib/types.ts';
import { ownBands } from './discover/match';
import { llmTaste } from './discover/llm';
import { refreshTokens } from './spotify/auth';
import { fetchAlbumBands, fetchFollowed } from './spotify/library';

export async function readLibrary(store: KVNamespace): Promise<Library | null> {
	return store.get<Library>('library', 'json');
}

export async function syncLibrary(store: KVNamespace, clientId: string, ai: Ai): Promise<void> {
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
	const names = ownBands(library)
		.slice(0, 60)
		.map((band) => band.name);
	// the summary is optional: a model failure must not lose the sync
	library.taste = await llmTaste(ai, names).catch((cause: unknown) => {
		console.error(cause);
		return undefined;
	});
	await store.put('library', JSON.stringify(library));
}
