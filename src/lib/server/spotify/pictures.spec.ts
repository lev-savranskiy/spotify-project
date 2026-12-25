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
	const request = vi.fn(() =>
		Promise.resolve(Response.json({ images: [{ url: 'large' }, { url: 'small' }] }))
	);
	vi.stubGlobal('fetch', request);
	const data = library();

	expect(await addPictures(data, 'token', 10, 0)).toEqual({ remaining: 0 });
	expect(request).toHaveBeenCalledTimes(2);
	expect(data.fromAlbums[0].image).toBe('small');
});

test('stops when Spotify asks to wait', async () => {
	vi.stubGlobal(
		'fetch',
		vi.fn(() => Promise.resolve(new Response('', { status: 429, headers: { 'Retry-After': '7' } })))
	);

	expect(await addPictures(library(), 'token', 10, 0)).toEqual({ remaining: 2, retryAfter: 7 });
});
