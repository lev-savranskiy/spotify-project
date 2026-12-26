import { describe, expect, it } from 'vitest';
import { initials } from './initials.ts';

describe('initials', () => {
	it('takes the first letters of up to two words', () => {
		expect(initials('Jill Scott')).toBe('JS');
		expect(initials('ali shaheed muhammed')).toBe('AS');
		expect(initials('\u00d3lafur')).toBe('\u00d3');
		expect(initials('!!!')).toBe('');
	});
});
