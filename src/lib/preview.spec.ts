import { describe, expect, it, vi } from 'vitest';
import { findPreview } from './preview.ts';

const answer = (results: object[]) => vi.fn(() => Promise.resolve(Response.json({ results })));
const song = (artistName: string, previewUrl?: string) => ({
	artistName,
	previewUrl,
	trackName: `${artistName} song`,
	trackViewUrl: 'https://music.apple.com/song'
});

describe('findPreview', () => {
	it('takes the first playable song by exactly this artist', async () => {
		const fetcher = answer([
			song('Nao Yoshioka', 'https://a/1.m4a'),
			song('Nao'),
			song('NAO', 'https://a/2.m4a')
		]);
		expect(await findPreview('Nao', fetcher)).toEqual({
			title: 'NAO song',
			audio: 'https://a/2.m4a',
			url: 'https://music.apple.com/song'
		});
	});

	it('returns null when only other artists match', async () => {
		expect(await findPreview('Nao', answer([song('Nao Yoshioka', 'https://a/1.m4a')]))).toBeNull();
	});

	it('fails when Apple refuses, so the button can offer a retry', async () => {
		const fetcher = vi.fn(() => Promise.resolve(new Response('', { status: 403 })));
		await expect(findPreview('Nao', fetcher)).rejects.toThrow('403');
	});
});
