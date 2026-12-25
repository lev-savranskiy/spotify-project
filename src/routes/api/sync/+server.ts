import { error, json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { isValidSession, SESSION_COOKIE } from '#lib/server/session.ts';
import { fetchPage } from '#lib/server/spotify/library.ts';
import { saveLibrary, userToken } from '#lib/server/sync.ts';
import type { AlbumBand, Band, LibraryKind } from '#lib/types.ts';
import type { RequestHandler } from './$types';

type Body =
	| { kind: LibraryKind; next?: string }
	| { kind: 'save'; followed: Band[]; fromAlbums: AlbumBand[] };

// Owner only. The session cookie is SameSite=Lax, so other sites cannot send this POST.
export const POST: RequestHandler = async ({ request, cookies }) => {
	const session = cookies.get(SESSION_COOKIE);
	if (!session || !(await isValidSession(session, env.SESSION_SECRET))) error(403, 'Log in first.');

	const body = await request.json<Body>();
	try {
		if (body.kind === 'save') {
			await saveLibrary(env.STORE, env.AI, {
				followed: body.followed,
				fromAlbums: body.fromAlbums
			});
			return json({});
		}
		const token = await userToken(env.STORE, env.SPOTIFY_CLIENT_ID);
		return json(await fetchPage(body.kind, token, body.next));
	} catch (cause) {
		console.error(cause);
		error(502, 'Sync failed. Try logging in again.');
	}
};
