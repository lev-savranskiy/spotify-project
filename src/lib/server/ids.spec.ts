import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Facts, Library } from '#lib/types.ts';
import { addFacts, addFromWikidata } from './ids';

afterEach(() => vi.unstubAllGlobals());

const band = (id: string, name: string) => ({ id, name, url: id });
const library = (): Library => ({
	followed: [band('a', 'Muse'), band('b', 'Nobody')],
	fromAlbums: [{ ...band('a', 'Muse'), albums: 1 }],
	syncedAt: ''
});
const respond = (body: object) => {
	const request = vi.fn(() => Promise.resolve(Response.json(body)));
	vi.stubGlobal('fetch', request);
	return request;
};

describe('band facts', () => {
	it('takes Wikidata matches by Spotify ID into both lists', async () => {
		respond({ results: { bindings: [{ s: { value: 'a' }, mbid: { value: 'mb-a' } }] } });
		const data = library();

		expect(await addFromWikidata(data)).toBe(2);
		expect(data.fromAlbums[0].mbid).toBe('mb-a');
	});

	it('asks by ID first, then by name, and remembers who is unknown', async () => {
		const data = library();
		const facts: Facts = {};
		data.followed[0].mbid = data.fromAlbums[0].mbid = 'mb-a';

		const tags = [{ name: 'rock', count: 1 }];
		respond({ count: 1, artists: [{ id: 'mb-a', name: 'Muse', tags, area: { name: 'Devon' } }] });
		expect(await addFacts(data, facts)).toBe(1);
		expect(facts.a).toEqual({ tags: ['rock'], area: 'Devon' });

		const request = respond({ count: 0, artists: [] });
		expect(await addFacts(data, facts)).toBe(0);
		expect(data.followed[1].mbid).toBe('');
		request.mockClear();
		expect(await addFacts(data, facts)).toBe(0);
		expect(request).not.toHaveBeenCalled();
	});

	it('asks about fewer names when the answer does not fit', async () => {
		const answers = [
			{ count: 200, artists: [] },
			{ count: 1, artists: [{ id: 'mb-a', name: 'Muse' }] }
		];
		vi.stubGlobal(
			'fetch',
			vi.fn(() => Promise.resolve(Response.json(answers.shift())))
		);
		const data = library();

		expect(await addFacts(data, {})).toBe(1);
		expect(data.followed[0].mbid).toBe('mb-a');
		expect(data.followed[1].mbid).toBeUndefined();
	});
});
