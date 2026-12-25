import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchPage } from './library';

const artist = (id: string, name: string) => ({
	id,
	name,
	external_urls: { spotify: `https://open.spotify.com/artist/${id}` }
});

function respond(...responses: Response[]) {
	const fetchMock = vi.fn<typeof fetch>();
	for (const response of responses) fetchMock.mockResolvedValueOnce(response);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('fetchPage', () => {
	it('reads one page of followed artists', async () => {
		const next = 'https://api.spotify.com/v1/me/following?after=1';
		const fetchMock = respond(Response.json({ artists: { items: [artist('1', 'Air')], next } }));

		const page = await fetchPage('followed', 'token');

		expect(page.bands.map((band) => band.name)).toEqual(['Air']);
		expect(page.next).toBe(next);
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('lists a band once for each saved album', async () => {
		respond(
			Response.json({
				items: [
					{ album: { artists: [artist('1', 'Air')] } },
					{ album: { artists: [artist('1', 'Air'), artist('2', 'Muse')] } }
				],
				next: null
			})
		);

		const page = await fetchPage('albums', 'token');

		expect(page.bands.map((band) => band.name)).toEqual(['Air', 'Air', 'Muse']);
	});

	it('waits and retries when Spotify asks to slow down', async () => {
		const fetchMock = respond(
			new Response('', { status: 429, headers: { 'Retry-After': '0.01' } }),
			Response.json({ items: [], next: null })
		);

		await fetchPage('albums', 'token');

		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it('never sends the token anywhere but Spotify', async () => {
		const fetchMock = respond();

		await expect(fetchPage('albums', 'token', 'https://example.test/me/')).rejects.toThrow(
			'Unexpected page URL'
		);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});
