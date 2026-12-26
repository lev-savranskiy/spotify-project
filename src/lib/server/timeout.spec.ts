import { describe, expect, it } from 'vitest';
import { withTimeout } from './timeout';

describe('withTimeout', () => {
	it('passes a timely answer through', async () => {
		expect(await withTimeout(Promise.resolve('ok'), 1000)).toBe('ok');
	});

	it('gives up on an answer that never comes', async () => {
		await expect(withTimeout(new Promise(() => {}), 5)).rejects.toThrow('Timed out');
	});
});
