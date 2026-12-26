/** Local only: `npm run ids` calls this until every band has its facts. */
import { error, json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { addFacts, addFromWikidata } from '#lib/server/ids.ts';
import { readLibrary } from '#lib/server/sync.ts';
import type { Facts } from '#lib/types.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ url }) => {
	if (!import.meta.env.DEV) error(404, 'Not found');
	const library = await readLibrary(env.STORE);
	if (!library) error(409, 'No library yet: log in and sync first.');

	if (url.searchParams.get('source') === 'wikidata') {
		const found = await addFromWikidata(library);
		await env.STORE.put('library', JSON.stringify(library));
		return json({ found });
	}

	const facts = (await env.STORE.get<Facts>('facts', 'json')) ?? {};
	let remaining: number;
	try {
		remaining = await addFacts(library, facts);
	} catch (cause) {
		console.error(cause);
		return json({ busy: true });
	}
	await env.STORE.put('facts', JSON.stringify(facts));
	await env.STORE.put('library', JSON.stringify(library));
	return json({ remaining });
};
