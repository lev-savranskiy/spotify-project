import type { Library } from '#lib/types.ts';
import { ownBands } from './discover/match';
import { llmTaste } from './discover/llm';
import { refreshTokens } from './spotify/auth';

export async function readLibrary(store: KVNamespace): Promise<Library | null> {
	return store.get<Library>('library', 'json');
}

/** An access token for the owner, reused across the many requests of one sync. */
export async function userToken(store: KVNamespace, clientId: string): Promise<string> {
	const cached = await store.get('user_token');
	if (cached) return cached;

	const refreshToken = await store.get('refresh_token');
	if (!refreshToken) throw new Error('No saved login');

	const tokens = await refreshTokens(clientId, refreshToken);
	// a new refresh token replaces the old one, which stops working
	if (tokens.refreshToken) await store.put('refresh_token', tokens.refreshToken);
	await store.put('user_token', tokens.accessToken, { expirationTtl: 3000 });
	return tokens.accessToken;
}

export async function saveLibrary(
	store: KVNamespace,
	ai: Ai,
	lists: Pick<Library, 'followed' | 'fromAlbums'>
): Promise<void> {
	const library: Library = { ...lists, syncedAt: new Date().toISOString() };
	// pictures and IDs were fetched one band at a time, so a new sync must not lose them
	const saved = await readLibrary(store);
	const before = new Map(
		[...(saved?.followed ?? []), ...(saved?.fromAlbums ?? [])].map((b) => [b.id, b])
	);
	for (const band of [...library.followed, ...library.fromAlbums]) {
		const old = before.get(band.id);
		band.image ??= old?.image;
		band.mbid ??= old?.mbid;
		band.appleTried ??= old?.appleTried;
	}
	const names = ownBands(library)
		.slice(0, 60)
		.map((band) => band.name);
	// the summary is optional: a model failure must not lose the sync
	library.taste = await llmTaste(ai, store, names).catch((cause: unknown) => {
		console.error(cause);
		return undefined;
	});
	await store.put('library', JSON.stringify(library));
}
