import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Library } from '#lib/types.ts';
import { findArtist } from '../spotify/search';
import { listenersSimilar } from './listenbrainz';
import { describe as facts, parseArtists } from './llm';
import { markOwned, onlyNew, withoutRepeats } from './match';
import { lookupArtist } from './musicbrainz';
import { findColumn } from './similar';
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

const respond = (...bodies: unknown[]) => {
	const fetchMock = vi.fn<typeof fetch>();
	for (const body of bodies) fetchMock.mockResolvedValueOnce(Response.json(body));
	vi.stubGlobal('fetch', fetchMock);
};

describe('listenersSimilar', () => {
	it('ranks relative to the closest artist', async () => {
		respond([
			{ name: 'Blur', score: 50 },
			{ name: 'Pulp', score: 100 }
		]);

		expect(await listenersSimilar('mbid')).toEqual([
			{ name: 'Pulp', match: 1 },
			{ name: 'Blur', match: 0.5 }
		]);
	});
});

describe('lookupArtist', () => {
	it('returns the ID and the most used tags', async () => {
		const tags = [
			{ name: 'pop', count: 1 },
			{ name: 'rock', count: 5 }
		];
		respond({ artists: [{ id: 'mbid', name: 'Muse', tags, area: { name: 'Devon' } }] });

		const info = await lookupArtist('Muse');

		expect(info).toEqual({ id: 'mbid', tags: ['rock', 'pop'], area: 'Devon' });
		expect(facts(info)).toContain('genres: rock, pop; from: Devon');
	});

	it('refuses a different artist with a similar name', async () => {
		respond({ artists: [{ id: 'mbid', name: 'Muse Tribute' }] });

		expect(await lookupArtist('Muse')).toBeNull();
	});
});

describe('resolveTrail', () => {
	const suggestionsFor = (id: string) => Promise.resolve(id === '1' ? [band('3', 'Blur')] : []);

	it('follows suggestions that started at an own band', async () => {
		const trail = await resolveTrail(['1', '3'], library.followed, suggestionsFor);

		expect(trail?.map((b) => b.name)).toEqual(['Muse', 'Blur']);
	});

	it('refuses any other artist', async () => {
		expect(await resolveTrail(['3'], library.followed, suggestionsFor)).toBeNull();
		expect(await resolveTrail(['1', '7'], library.followed, suggestionsFor)).toBeNull();
	});
});

describe('findColumn', () => {
	it('reports a failing source instead of rejecting', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const store = { get: () => Promise.resolve(null) } as unknown as KVNamespace;
		const ai = { run: () => Promise.reject(new Error('quota')) } as unknown as Ai;

		const column = await findColumn('llm', band('1', 'Muse'), {
			store,
			ai,
			token: 't',
			about: () => Promise.resolve(null)
		});

		expect(column).toEqual({ suggestions: [], dropped: 0, failed: true });
	});
});

it('marks the bands the owner already has, by ID or name', () => {
	const own = { id: '1', name: 'Muse', url: '' };
	const marked = markOwned(
		[own, { id: '2', name: 'MUSE ', url: '' }, { id: '3', name: 'Other', url: '' }],
		{ followed: [own], fromAlbums: [], syncedAt: '' }
	);
	expect(marked.map((s) => s.owned)).toEqual([true, true, false]);
});

it('does not repeat a followed band under saved albums', () => {
	const muse = { id: '1', name: 'Muse', url: '' };
	const air = { id: '2', name: 'Air', url: '', albums: 1 };
	const listed = withoutRepeats({
		followed: [muse],
		fromAlbums: [{ ...muse, albums: 3 }, air],
		syncedAt: ''
	});
	expect(listed.fromAlbums).toEqual([air]);
});
