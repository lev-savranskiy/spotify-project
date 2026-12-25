import type { Cookies } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { isValidSession, SESSION_COOKIE } from '#lib/server/session.ts';
import { readLibrary } from '#lib/server/sync.ts';
import type { PageServerLoad } from './$types';

async function isOwner(cookies: Cookies): Promise<boolean> {
	const session = cookies.get(SESSION_COOKIE);
	return session ? isValidSession(session, env.SESSION_SECRET) : false;
}

// Runs on the server before the page renders; the result arrives in the page's `data` prop.
export const load: PageServerLoad = async ({ cookies }) => ({
	isOwner: await isOwner(cookies),
	library: await readLibrary(env.STORE)
});
