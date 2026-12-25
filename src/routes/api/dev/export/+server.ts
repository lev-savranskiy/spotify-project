/** Local only: the cached data, in the format `wrangler kv bulk put` reads. No tokens. */
import { error, json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	if (!import.meta.env.DEV) error(404, 'Not found');

	const keys = ['library'];
	for (const prefix of ['similar:listeners:', 'similar:llm:', 'why:']) {
		let cursor: string | undefined;
		do {
			const page = await env.STORE.list({ prefix, cursor });
			keys.push(...page.keys.map((key) => key.name));
			cursor = page.list_complete ? undefined : page.cursor;
		} while (cursor);
	}

	const entries = await Promise.all(
		keys.map(async (key) => ({ key, value: await env.STORE.get(key) }))
	);
	return json(entries.filter((entry) => entry.value !== null));
};
