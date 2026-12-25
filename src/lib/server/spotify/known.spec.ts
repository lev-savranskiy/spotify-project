import { describe, expect, it } from 'vitest';
import { normalize } from './known';

describe('normalize', () => {
	it('ignores case and surrounding spaces', () => {
		expect(normalize('  Daft Punk ')).toBe('daft punk');
	});

	it('treats typographic punctuation as plain', () => {
		expect(normalize('Blink\u2010182')).toBe('blink-182');
		expect(normalize('Guns N\u2019 Roses')).toBe("guns n' roses");
	});
});
