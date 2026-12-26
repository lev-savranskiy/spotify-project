import { expect, it } from 'vitest';
import { neuronsLeft, noteRefusal, recordUsage, refusal } from './allowance';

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

it("keeps Cloudflare's own words once it refuses, and ignores other errors", async () => {
	const store = memoryStore();
	await noteRefusal(store, new Error('Timed out after 25000 ms'));
	expect(await refusal(store)).toBeNull();

	await noteRefusal(
		store,
		new Error('4006: you have used up your daily free allocation of 10,000 neurons, please upgrade')
	);
	expect(await refusal(store)).toBe(
		'you have used up your daily free allocation of 10,000 neurons, please upgrade'
	);
});
