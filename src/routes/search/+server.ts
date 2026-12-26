/** A visitor's own band: find it, remember it, and open its page. */
import { redirect } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { resolve } from '$app/paths';
import { llmSpelling } from '#lib/server/discover/llm.ts';
import { spend } from '#lib/server/discover/similar.ts';
import { findTyped } from '#lib/server/discover/visitor.ts';
import { ownBands } from '#lib/server/discover/match.ts';
import { lookupArtist } from '#lib/server/discover/musicbrainz.ts';
import { readLibrary } from '#lib/server/sync.ts';
import { appToken, findArtist } from '#lib/server/spotify/search.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url }) => {
	const name = url.searchParams.get('q')?.trim().slice(0, 80);
	if (!name) redirect(302, resolve('/'));

	const library = await readLibrary(env.STORE);
	const artist = await findTyped(name, {
		own: library ? ownBands(library) : [],
		spotify: async (typed) =>
			findArtist(
				typed,
				await appToken(env.STORE, env.SPOTIFY_CLIENT_ID, env.SPOTIFY_CLIENT_SECRET)
			),
		musicbrainz: lookupArtist,
		// counted against the daily cap, so strangers cannot use up the AI allowance
		correct: async (typed) =>
			(await spend(env.STORE)) ? llmSpelling(env.AI, env.STORE, typed) : null
	});
	if (!artist) redirect(302, `${resolve('/')}?${new URLSearchParams({ missing: name })}`);

	const key = `visitor:${artist.id}`;
	if (!(await env.STORE.get(key))) await env.STORE.put(key, JSON.stringify(artist));
	redirect(302, `${resolve('/artist/[id]', { id: artist.id })}?overlap`);
};
