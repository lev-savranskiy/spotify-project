import { fail, type Cookies } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { isValidSession, SESSION_COOKIE } from '#lib/server/session.ts';
import { readLibrary, syncLibrary } from '#lib/server/sync.ts';
import type { Actions, PageServerLoad } from './$types';

async function isOwner(cookies: Cookies): Promise<boolean> {
	const session = cookies.get(SESSION_COOKIE);
	return session ? isValidSession(session, env.SESSION_SECRET) : false;
}

// Runs on the server before the page renders; the result arrives in the page's `data` prop.
export const load: PageServerLoad = async ({ cookies }) => ({
	isOwner: await isOwner(cookies),
	library: await readLibrary(env.STORE)
});

// A form action: handles the POST from `<form action="?/sync">`.
export const actions: Actions = {
	sync: async ({ cookies }) => {
		if (!(await isOwner(cookies))) return fail(403, { message: 'Log in first.' });
		try {
			await syncLibrary(env.STORE, env.SPOTIFY_CLIENT_ID, env.AI);
		} catch (cause) {
			console.error(cause);
			return fail(502, { message: 'Sync failed. Try logging in again.' });
		}
	}
};
