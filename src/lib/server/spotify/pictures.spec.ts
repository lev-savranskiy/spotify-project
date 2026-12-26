import { afterEach, expect, test, vi } from 'vitest';
import type { Library } from '#lib/types.ts';
import { addPictures } from './pictures';

afterEach(() => vi.unstubAllGlobals());

const band = (id: string) => ({ id, name: id, url: id });
const library = (): Library => ({
	followed: [band('a'), band('b')],
	fromAlbums: [{ ...band('a'), albums: 2 }],
	syncedAt: ''
});

test('asks once per band and fills both lists', async () => {
	const request = vi.fn(() => Promise.resolve(Response.json({ thumbnail_url: 'thumb' })));
	vi.stubGlobal('fetch', request);
	const data = library();

	expect(await addPictures(data, 10, 0)).toEqual({ remaining: 0 });
	expect(request).toHaveBeenCalledTimes(2);
	expect(data.fromAlbums[0].image).toBe('thumb');
});

test('stops when Spotify asks to wait', async () => {
	vi.stubGlobal(
		'fetch',
		vi.fn(() => Promise.resolve(new Response('', { status: 429, headers: { 'Retry-After': '7' } })))
	);

	expect(await addPictures(library(), 10, 0)).toEqual({ remaining: 2, retryAfter: 7 });
});

test('uses an Apple album cover when Spotify has no picture, and asks only once', async () => {
	const request = vi.fn((url: string) =>
		Promise.resolve(
			url.includes('oembed')
				? Response.json({})
				: Response.json({
						results: [{ artistName: 'a', artworkUrl100: 'https://art/100x100bb.jpg' }]
					})
		)
	);
	vi.stubGlobal('fetch', request);
	const data = library();

	await addPictures(data, 10, 0);
	expect(data.followed[0].image).toBe('https://art/320x320bb.jpg');
	// no cover by exactly this name: left empty, and not asked again
	expect(data.followed[1].image).toBe('');
	request.mockClear();
	await addPictures(data, 10, 0);
	expect(request).not.toHaveBeenCalled();
});
