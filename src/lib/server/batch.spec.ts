import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Column, Library } from '#lib/types.ts';
import { runBatch } from './batch';
import { listenersSimilar } from './discover/listenbrainz';
import { llmSimilar } from './discover/llm';

vi.mock('./discover/llm', () => ({ llmSimilar: vi.fn(), llmReasons: vi.fn() }));
vi.mock('./discover/listenbrainz', () => ({ listenersSimilar: vi.fn() }));
vi.mock('./discover/background', () => ({ findBackground: vi.fn(() => Promise.resolve({})) }));
vi.mock('./discover/about', () => ({ aboutBand: vi.fn(() => Promise.resolve(null)) }));

function memory() {
	const data = new Map<string, string>();
	const ttl = new Map<string, number | undefined>();
	const store = {
		get: (key: string, type?: string) => {
			const value = data.get(key);
			if (value === undefined) return Promise.resolve(null);
			return Promise.resolve(type === 'json' ? (JSON.parse(value) as unknown) : value);
		},
		put: (key: string, value: string, options?: { expirationTtl?: number }) => {
			data.set(key, value);
			ttl.set(key, options?.expirationTtl);
			return Promise.resolve();
		}
	} as unknown as KVNamespace;
	const column = (key: string) => JSON.parse(data.get(key)!) as Column;
	return { store, data, ttl, column };
}

const band = (id: string) => ({ id, name: id, url: '', mbid: `mb-${id}` });
const library: Library = {
	followed: [band('a'), band('b')],
	fromAlbums: [{ ...band('a'), albums: 1 }],
	syncedAt: ''
};
const ai = {} as Ai;

describe('runBatch', () => {
	beforeEach(() => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.mocked(llmSimilar)
			.mockReset()
			.mockResolvedValue([{ name: 'X', why: 'loud' }]);
		vi.mocked(listenersSimilar)
			.mockReset()
			.mockResolvedValue([{ name: 'Y', match: 1 }]);
	});

	it('saves both columns for good, once for a band in both lists', async () => {
		const { store, ttl, column } = memory();

		expect(await runBatch(library, store, ai, 10)).toEqual({ finished: 2, remaining: 0 });
		expect(llmSimilar).toHaveBeenCalledTimes(2);
		expect(column('similar:llm:v3:a').suggestions).toMatchObject([{ name: 'X', unchecked: true }]);
		expect(column('similar:listeners:v2:a').suggestions).toMatchObject([{ name: 'Y' }]);
		expect(ttl.get('similar:llm:v3:a')).toBeUndefined();
	});

	it('carries on where it stopped', async () => {
		const { store } = memory();

		expect(await runBatch(library, store, ai, 1)).toEqual({ finished: 1, remaining: 1 });
		expect(await runBatch(library, store, ai, 1)).toEqual({ finished: 1, remaining: 0 });
		expect(llmSimilar).toHaveBeenCalledTimes(2);
	});

	it('stops when the allowance is used up', async () => {
		const { store, data } = memory();
		vi.mocked(llmSimilar).mockImplementation(() => {
			data.set(`exhausted:${new Date().toISOString().slice(0, 10)}`, 'used up');
			return Promise.reject(new Error('used up'));
		});

		expect(await runBatch(library, store, ai, 10)).toEqual({
			finished: 0,
			remaining: 2,
			stopped: 'allowance'
		});
		expect(llmSimilar).toHaveBeenCalledTimes(1);
	});
});
