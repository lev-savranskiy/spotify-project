/** Reads the whole library, page by page. Only run locally, where request limits don't apply. */
import type { AlbumBand, Band, Library, LibraryKind, LibraryPage } from '#lib/types.ts';
import { fetchPage } from './spotify/library';

function byName(a: Band, b: Band): number {
	return a.name.localeCompare(b.name);
}

/** Turns one entry per album into one entry per band with a count. */
export function countAlbums(credits: Band[]): AlbumBand[] {
	const bands = new Map<string, AlbumBand>();
	for (const credit of credits) {
		const band = bands.get(credit.id) ?? { ...credit, albums: 0 };
		band.albums += 1;
		bands.set(credit.id, band);
	}
	return [...bands.values()].sort(byName);
}

async function readAll(kind: LibraryKind, accessToken: string): Promise<Band[]> {
	const bands: Band[] = [];
	let next: string | undefined;
	do {
		const page: LibraryPage = await fetchPage(kind, accessToken, next);
		bands.push(...page.bands);
		next = page.next ?? undefined;
	} while (next);
	return bands;
}

export async function collectLibrary(
	accessToken: string
): Promise<Pick<Library, 'followed' | 'fromAlbums'>> {
	const followed = await readAll('followed', accessToken);
	const credits = await readAll('albums', accessToken);
	return { followed: followed.sort(byName), fromAlbums: countAlbums(credits) };
}
