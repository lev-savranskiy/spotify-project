import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Column, Library } from '#lib/types.ts';
import { addArtwork } from './artwork';
import { findArtwork } from './apple';
import { findArtist } from './spotify/search';

vi.mock('./apple', () => ({ findArtwork: vi.fn() }));
vi.mock('./spotify/search', () => ({ findArtist: vi.fn() }));

const unchecked = (name: string) => ({ id: `name:${name}`, name, url: 'search', unchecked: true });

function memory() {
	const data = new Map<string, string>();
	const save = (key: string, value: unknown) => data.set(key, JSON.stringify(value));
	save('batch:done', ['a', 'b']);
	for (const band of ['a', 'b']) {
		save(`similar:llm:v3:${band}`, { suggestions: [unchecked('X')], dropped: 0, failed: false });
	}
	save('why:v4:a', { 'name:X': 'loud' });
	const store = {
		get: (key: string, type?: string) => {
			const value = data.get(key);
			if (value === undefined) return Promise.resolve(null);
			return Promise.resolve(type === 'json' ? (JSON.parse(value) as unknown) : value);
		},
		put: (key: string, value: string) => {
			data.set(key, value);
			return Promise.resolve();
		}
	} as unknown as KVNamespace;
	const read = (key: string) => JSON.parse(data.get(key)!) as unknown;
	const first = (band: string) => (read(`similar:llm:v3:${band}`) as Column).suggestions[0];
	return { store, read, first };
}

const library: Library = { followed: [], fromAlbums: [], syncedAt: '' };

describe('addArtwork', () => {
	beforeEach(() => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.mocked(findArtist)
			.mockReset()
			.mockResolvedValue({ id: 'x1', name: 'X', url: 'page', image: 'photo' });
		vi.mocked(findArtwork).mockReset().mockResolvedValue('cover');
	});

	it('asks once for an artist in two columns, and moves its reason along', async () => {
		const { store, read, first } = memory();

		const result = await addArtwork(library, store, 'token', 10, 0);

		expect(result).toMatchObject({ looked: 1, remaining: 0 });
		expect(findArtist).toHaveBeenCalledTimes(1);
		expect(first('b')).toEqual({ id: 'x1', name: 'X', url: 'page', image: 'photo' });
		expect(read('why:v4:a')).toEqual({ x1: 'loud' });
	});

	it('uses Apple when Spotify refuses, and asks Spotify again later', async () => {
		const { store, first } = memory();
		vi.mocked(findArtist).mockRejectedValueOnce(new Error('429'));

		expect(await addArtwork(library, store, 'token', 10, 0)).toMatchObject({
			spotifyRefused: true
		});
		expect(first('a')).toMatchObject({ image: 'cover', unchecked: true });

		await addArtwork(library, store, 'token', 10, 0);
		expect(first('a')).toMatchObject({ id: 'x1', image: 'photo' });
		expect(findArtwork).toHaveBeenCalledTimes(1);
	});

	it('leaves an artist for another night when Apple refuses too', async () => {
		const { store, first } = memory();
		vi.mocked(findArtwork).mockRejectedValue(new Error('403'));

		expect(await addArtwork(library, store, null, 10, 0)).toMatchObject({
			appleRefused: true,
			remaining: 1
		});
		expect(first('a').image).toBeUndefined();
	});
});
