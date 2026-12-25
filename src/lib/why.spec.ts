import { expect, it } from 'vitest';
import { withoutName } from './why';

it('drops the artist’s own name from the start of the sentence', () => {
	expect(withoutName("Kormac's blend of folk.", 'Kormac')).toBe('Blend of folk.');
	expect(withoutName("Swingrowers' fusion sound.", 'Swingrowers')).toBe('Fusion sound.');
	expect(withoutName('!DelaDap’s klezmer mix.', '!DelaDap')).toBe('Klezmer mix.');
});

it('leaves other sentences alone', () => {
	expect(withoutName('A French guitarist.', 'Kormac')).toBe('A French guitarist.');
	expect(withoutName('Muse fans may like this.', 'Muse')).toBe('Muse fans may like this.');
});
