/** Runs in the browser: asks the server for one Spotify page at a time, then saves the lot. */
import type { AlbumBand, Band, LibraryKind, LibraryPage } from './types';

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

async function post<T>(body: object): Promise<T> {
	const response = await fetch('/api/sync', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body)
	});
	if (!response.ok) {
		const { message } = (await response.json().catch(() => ({}))) as { message?: string };
		throw new Error(message ?? `Sync failed (${response.status}).`);
	}
	return response.json();
}

async function readAll(kind: LibraryKind, onPage: (bands: Band[]) => void): Promise<void> {
	let next: string | undefined;
	do {
		const page: LibraryPage = await post({ kind, next });
		onPage(page.bands);
		next = page.next ?? undefined;
	} while (next);
}

export async function syncAll(onProgress: (message: string) => void): Promise<void> {
	const followed: Band[] = [];
	await readAll('followed', (bands) => {
		followed.push(...bands);
		onProgress(`Followed bands: ${followed.length}`);
	});

	const credits: Band[] = [];
	await readAll('albums', (bands) => {
		credits.push(...bands);
		onProgress(`Saved albums: ${credits.length} artist credits`);
	});

	onProgress('Saving…');
	await post({ kind: 'save', followed: followed.sort(byName), fromAlbums: countAlbums(credits) });
}
