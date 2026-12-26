/** Local only: the cached data, in the format `wrangler kv bulk put` reads. No tokens. */
import { error, json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	if (!import.meta.env.DEV) error(404, 'Not found');

	const keys = ['library', 'facts'];
	for (const prefix of ['similar:listeners:', 'similar:llm:', 'why:']) {
		let cursor: string | undefined;
		do {
			const page = await env.STORE.list({ prefix, cursor });
			keys.push(...page.keys.map((key) => key.name));
			cursor = page.list_complete ? undefined : page.cursor;
		} while (cursor);
	}

	// a few at a time: the local server drops the connection if asked for hundreds at once
	const entries: { key: string; value: string | null }[] = [];
	for (let i = 0; i < keys.length; i += 20) {
		const batch = keys
			.slice(i, i + 20)
			.map(async (key) => ({ key, value: await env.STORE.get(key) }));
		entries.push(...(await Promise.all(batch)));
	}
	return json(entries.filter((entry) => entry.value !== null));
};
