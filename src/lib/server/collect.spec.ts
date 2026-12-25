import { describe, expect, it } from 'vitest';
import { countAlbums } from './collect';

const band = (id: string, name: string) => ({ id, name, url: 'u' });

describe('countAlbums', () => {
	it('lists each band once, sorted, with its number of albums', () => {
		const counted = countAlbums([band('2', 'Muse'), band('1', 'Air'), band('2', 'Muse')]);

		expect(counted.map((b) => [b.name, b.albums])).toEqual([
			['Air', 1],
			['Muse', 2]
		]);
	});
});
