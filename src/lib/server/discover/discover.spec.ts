import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Library, Similar } from '#lib/types.ts';
import { findArtist } from '../spotify/search';
import { lastfmSimilar } from './lastfm';
import { parseArtists } from './llm';
import { onlyNew } from './match';
import { resolveTrail } from './trail';

const band = (id: string, name: string) => ({ id, name, url: `https://example.test/${id}` });

const library: Library = {
	followed: [band('1', 'Muse')],
	fromAlbums: [{ ...band('2', 'Air'), albums: 1 }],
	syncedAt: ''
};

afterEach(() => vi.unstubAllGlobals());

describe('parseArtists', () => {
	it('reads an object or a JSON string', () => {
		const data = { artists: [{ name: ' Blur ', why: 'Britpop' }] };
		const expected = [{ name: 'Blur', why: 'Britpop' }];

		expect(parseArtists(data)).toEqual(expected);
		expect(parseArtists(JSON.stringify(data))).toEqual(expected);
	});

	it('survives whatever else the model sends', () => {
		for (const bad of [undefined, null, 'Sure! Here are…', { artists: 'Blur' }]) {
			expect(parseArtists(bad)).toEqual([]);
		}
		expect(parseArtists({ artists: [null, { name: 5 }, { name: '' }] })).toEqual([]);
	});
});

describe('onlyNew', () => {
	it('drops known bands by ID or by name', () => {
		const suggestions = [band('1', 'Other'), band('9', ' air '), band('3', 'Blur')];

		expect(onlyNew(suggestions, library).map((s) => s.name)).toEqual(['Blur']);
	});
});

describe('findArtist', () => {
	it('accepts only an exact name', async () => {
		const items = [{ id: '1', name: 'Blur Tribute', external_urls: { spotify: 'u' } }];
		vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ artists: { items } })));

		expect(await findArtist('Blur', 'token')).toBeNull();
	});
});

describe('lastfmSimilar', () => {
	it('turns match scores into numbers', async () => {
		const similarartists = { artist: [{ name: 'Blur', match: '0.5' }] };
		vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ similarartists })));

		expect(await lastfmSimilar('Muse', 'key')).toEqual([{ name: 'Blur', match: 0.5 }]);
	});

	it('reports the API error', async () => {
		vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ message: 'Invalid API key' })));

		await expect(lastfmSimilar('Muse', 'key')).rejects.toThrow('Invalid API key');
	});
});

describe('resolveTrail', () => {
	const similar: Similar = {
		artist: band('1', 'Muse'),
		lastfm: [band('3', 'Blur')],
		llm: [],
		llmDropped: 0,
		failed: []
	};
	const similarOf = (id: string) => Promise.resolve(id === '1' ? similar : null);

	it('follows suggestions that started at an own band', async () => {
		const trail = await resolveTrail(['1', '3'], library.followed, similarOf);

		expect(trail?.map((b) => b.name)).toEqual(['Muse', 'Blur']);
	});

	it('refuses any other artist', async () => {
		expect(await resolveTrail(['3'], library.followed, similarOf)).toBeNull();
		expect(await resolveTrail(['1', '7'], library.followed, similarOf)).toBeNull();
	});
});
