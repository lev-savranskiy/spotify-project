import { afterEach, describe, expect, it, vi } from 'vitest';
import { aboutBand } from './about';

afterEach(() => vi.unstubAllGlobals());

const band = { id: 'a', name: 'Muse', url: 'a' };
const memory = (start: Record<string, unknown> = {}) => {
	const saved = new Map(Object.entries(start).map(([k, v]) => [k, JSON.stringify(v)]));
	return {
		get: (key: string) => Promise.resolve(JSON.parse(saved.get(key) ?? 'null') as unknown),
		put: (key: string, value: string) => Promise.resolve(void saved.set(key, value))
	} as unknown as KVNamespace;
};

describe('aboutBand', () => {
	it('uses saved facts without asking MusicBrainz', async () => {
		const request = vi.fn();
		vi.stubGlobal('fetch', request);
		const store = memory({ facts: { a: { tags: ['rock'] } } });

		expect(await aboutBand({ ...band, mbid: 'mb-a' }, store)).toMatchObject({ tags: ['rock'] });
		expect(await aboutBand({ ...band, mbid: '' }, store)).toBeNull();
		expect(request).not.toHaveBeenCalled();
	});

	it('asks once about a band that is not saved', async () => {
		const request = vi.fn(() => Promise.resolve(Response.json({ artists: [] })));
		vi.stubGlobal('fetch', request);
		const store = memory();

		expect(await aboutBand(band, store)).toBeNull();
		expect(await aboutBand(band, store)).toBeNull();
		expect(request).toHaveBeenCalledOnce();
	});
});
