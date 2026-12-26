import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Library } from '#lib/types.ts';
import { findArtist } from '../spotify/search';
import { findBackground } from './background';
import { listenersSimilar } from './listenbrainz';
import { describe as facts, parseArtists } from './llm';
import { markOwned, onlyNew, withoutRepeats } from './match';
import { lookupArtist } from './musicbrainz';
import { findColumn, listenersPage } from './similar';
import { resolveTrail } from './trail';
import { findTyped } from './visitor';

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

		expect(info).toEqual({ id: 'mbid', name: 'Muse', tags: ['rock', 'pop'], area: 'Devon' });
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
			about: () => Promise.resolve(null),
			background: () => Promise.resolve({})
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

it('takes a description only from an article about that artist', async () => {
	const pages = {
		1: { title: 'Oasis (band)', extract: 'An English rock band.' },
		2: { title: 'Adi Oasis', extract: 'A singer who fuses soul and funk.' }
	};
	vi.stubGlobal('fetch', (url: string) =>
		Promise.resolve(
			Response.json(url.includes('wikipedia') ? { query: { pages } } : { results: [] })
		)
	);

	expect(await findBackground('Adi Oasis')).toEqual({
		summary: 'A singer who fuses soul and funk.',
		genre: undefined
	});
});

describe('listenersPage', () => {
	const memory = () => {
		const saved = new Map<string, string>();
		return {
			get: (key: string) => Promise.resolve(saved.get(key) ?? null),
			put: (key: string, value: string) => Promise.resolve(void saved.set(key, value))
		} as unknown as KVNamespace;
	};

	it('links the artist and asks MusicBrainz only once', async () => {
		const about = vi.fn(() => Promise.resolve({ id: 'abc', name: 'Muse', tags: [] }));
		const services = { store: memory(), about };
		await listenersPage(band('1', 'Muse'), services);
		expect(await listenersPage(band('1', 'Muse'), services)).toBe(
			'https://listenbrainz.org/artist/abc/'
		);
		expect(about).toHaveBeenCalledOnce();
	});

	it('falls back to the front page when the artist cannot be looked up', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const about = () => Promise.reject(new Error('busy'));
		expect(await listenersPage(band('1', 'Muse'), { store: memory(), about })).toBe(
			'https://listenbrainz.org/'
		);
	});
});

describe('findTyped', () => {
	const refused = () => Promise.reject(new Error('429'));
	const nobody = () => Promise.resolve(null);
	const correct = nobody;

	it('uses a saved band without asking anyone, whatever the accents', async () => {
		const own = [band('7', 'M\u00f6tley Cr\u00fce')];
		const spotify = vi.fn(nobody);
		expect(
			(await findTyped('motley crue', { own, spotify, musicbrainz: nobody, correct }))?.id
		).toBe('7');
		expect(spotify).not.toHaveBeenCalled();
	});

	it('falls back to MusicBrainz when Spotify refuses', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const musicbrainz = () => Promise.resolve({ id: 'x', name: 'Guns N\u2019 Roses', tags: [] });
		const found = await findTyped("guns n' roses", {
			own: [],
			spotify: refused,
			musicbrainz,
			correct
		});
		expect(found).toMatchObject({ id: 'name-guns-n-roses', name: 'Guns N\u2019 Roses' });
		expect(
			await findTyped('qqqq', { own: [], spotify: refused, musicbrainz: nobody, correct })
		).toBeNull();
	});

	it('corrects a typo, but only to a name that can be found', async () => {
		const own = [band('7', 'Portishead')];
		const sources = { own, spotify: nobody, musicbrainz: nobody };
		const fixed = () => Promise.resolve('Portishead');
		expect((await findTyped('portished', { ...sources, correct: fixed }))?.id).toBe('7');
		const invented = () => Promise.resolve('The Imaginaries');
		expect(await findTyped('portished', { ...sources, correct: invented })).toBeNull();
	});
});
