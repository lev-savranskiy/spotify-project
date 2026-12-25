import { describe, expect, it } from 'vitest';
import { normalize } from './known';

describe('normalize', () => {
	it('ignores case and surrounding spaces', () => {
		expect(normalize('  Daft Punk ')).toBe('daft punk');
	});
});
