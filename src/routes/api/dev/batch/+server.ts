/** Local only: `npm run nightly` calls this to prepare columns a few bands at a time. */
import { error, json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { runBatch } from '#lib/server/batch.ts';
import { readLibrary } from '#lib/server/sync.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ url }) => {
	if (!import.meta.env.DEV) error(404, 'Not found');
	const library = await readLibrary(env.STORE);
	if (!library) error(409, 'No library yet: log in and sync first.');

	const count = Math.min(Number(url.searchParams.get('count')) || 5, 20);
	return json(await runBatch(library, env.STORE, env.AI, count));
};
