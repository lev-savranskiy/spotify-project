import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchAlbumBands, fetchFollowed } from './library';

const artist = (id: string, name: string) => ({
	id,
	name,
	external_urls: { spotify: `https://open.spotify.com/artist/${id}` }
});

function respondWith(...pages: unknown[]) {
	const fetchMock = vi.fn<typeof fetch>();
	for (const page of pages) fetchMock.mockResolvedValueOnce(Response.json(page));
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('fetchFollowed', () => {
	it('reads every page and sorts by name', async () => {
		const fetchMock = respondWith(
			{ artists: { items: [artist('2', 'Muse')], next: 'https://api.spotify.com/v1/next' } },
			{ artists: { items: [artist('1', 'Air')], next: null } }
		);

		const bands = await fetchFollowed('token');

		expect(bands.map((band) => band.name)).toEqual(['Air', 'Muse']);
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});
});

describe('fetchAlbumBands', () => {
	it('lists each band once with its number of saved albums', async () => {
		respondWith({
			items: [
				{ album: { artists: [artist('1', 'Air')] } },
				{ album: { artists: [artist('1', 'Air'), artist('2', 'Muse')] } }
			],
			next: null
		});

		const bands = await fetchAlbumBands('token');

		expect(bands.map((band) => [band.name, band.albums])).toEqual([
			['Air', 2],
			['Muse', 1]
		]);
	});

	it('fails loudly when Spotify refuses', async () => {
		vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 403 })));

		await expect(fetchAlbumBands('token')).rejects.toThrow('403 /v1/me/albums');
	});
});
