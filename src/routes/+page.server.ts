import { env } from 'cloudflare:workers';
import { isValidSession, SESSION_COOKIE } from '#lib/server/session.ts';
import type { PageServerLoad } from './$types';

// Runs on the server before the page renders; the result arrives in the page's `data` prop.
export const load: PageServerLoad = async ({ cookies }) => {
	const session = cookies.get(SESSION_COOKIE);
	return {
		isOwner: session ? await isValidSession(session, env.SESSION_SECRET) : false
	};
};
