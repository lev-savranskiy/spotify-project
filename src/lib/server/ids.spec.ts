import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Library } from '#lib/types.ts';
import { addFromMusicBrainz, addFromWikidata } from './ids';

afterEach(() => vi.unstubAllGlobals());

const band = (id: string, name: string) => ({ id, name, url: id });
const library = (): Library => ({
	followed: [band('a', 'Muse'), band('b', 'Nobody')],
	fromAlbums: [{ ...band('a', 'Muse'), albums: 1 }],
	syncedAt: ''
});

describe('band IDs', () => {
	it('takes Wikidata matches by Spotify ID into both lists', async () => {
		const bindings = [{ s: { value: 'a' }, mbid: { value: 'mb-a' } }];
		vi.stubGlobal(
			'fetch',
			vi.fn(() => Promise.resolve(Response.json({ results: { bindings } })))
		);
		const data = library();

		expect(await addFromWikidata(data)).toEqual({ remaining: 1, answered: 1 });
		expect(data.fromAlbums[0].mbid).toBe('mb-a');
	});

	it('remembers a band MusicBrainz does not know, but retries after a refusal', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const answers = [Response.json({ artists: [] }), new Response('', { status: 500 })];
		vi.stubGlobal(
			'fetch',
			vi.fn(() => Promise.resolve(answers.shift()))
		);
		const data = library();

		expect(await addFromMusicBrainz(data, 10, 0, 0)).toEqual({ remaining: 1, answered: 1 });
		expect(data.followed[0].mbid).toBe('');
		expect(data.followed[1].mbid).toBeUndefined();
	});
});
