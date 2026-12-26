/** Local only: `npm run ids` calls this until every band has a MusicBrainz ID. */
import { error, json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { addFromMusicBrainz, addFromWikidata } from '#lib/server/ids.ts';
import { readLibrary } from '#lib/server/sync.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ url }) => {
	if (!import.meta.env.DEV) error(404, 'Not found');
	const library = await readLibrary(env.STORE);
	if (!library) error(409, 'No library yet: log in and sync first.');

	const progress =
		url.searchParams.get('source') === 'wikidata'
			? await addFromWikidata(library)
			: await addFromMusicBrainz(library, 20, Number(url.searchParams.get('skip')) || 0);
	await env.STORE.put('library', JSON.stringify(library));
	return json(progress);
};
