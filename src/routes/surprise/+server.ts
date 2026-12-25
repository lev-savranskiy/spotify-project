import { redirect } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { resolve } from '$app/paths';
import { ownBands } from '#lib/server/discover/match.ts';
import { readLibrary } from '#lib/server/sync.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	const library = await readLibrary(env.STORE);
	const bands = library ? ownBands(library) : [];
	if (!bands.length) redirect(302, resolve('/'));

	const { id } = bands[Math.floor(Math.random() * bands.length)];
	redirect(302, `${resolve('/artist/[id]', { id })}?surprise`);
};
