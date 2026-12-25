import { expect, it } from 'vitest';
import { neuronsLeft, recordUsage } from './allowance';

function memoryStore() {
	const data = new Map<string, string>();
	return {
		get: (key: string) => Promise.resolve(data.get(key) ?? null),
		put: (key: string, value: string) => Promise.resolve(void data.set(key, value))
	} as unknown as KVNamespace;
}

it('subtracts the cost of each call from the daily allowance', async () => {
	const store = memoryStore();
	expect(await neuronsLeft(store)).toBe(10_000);

	await recordUsage(store, { prompt_tokens: 1000, completion_tokens: 1000 });
	await recordUsage(store, { prompt_tokens: 1000, completion_tokens: 1000 });

	expect(await neuronsLeft(store)).toBe(9796);
});
