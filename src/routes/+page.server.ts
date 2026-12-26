import { env } from 'cloudflare:workers';
import { withoutRepeats } from '#lib/server/discover/match.ts';
import { readLibrary } from '#lib/server/sync.ts';
import type { PageServerLoad } from './$types';

// Runs on the server before the page renders; the result arrives in the page's `data` prop.
export const load: PageServerLoad = async () => {
	const library = await readLibrary(env.STORE);
	// the lookup bookkeeping would only make the page heavier
	for (const band of [...(library?.followed ?? []), ...(library?.fromAlbums ?? [])]) {
		delete band.mbid;
		delete band.appleTried;
	}
	return { library: library && withoutRepeats(library) };
};
