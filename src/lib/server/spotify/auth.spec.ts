import { afterEach, describe, expect, it, vi } from 'vitest';
import { authorizeUrl, codeChallenge, exchangeCode, randomString } from './auth';

afterEach(() => vi.unstubAllGlobals());

describe('PKCE', () => {
	it('matches the example in RFC 7636', async () => {
		expect(await codeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
			'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'
		);
	});

	it('creates a verifier of an allowed length and alphabet', () => {
		expect(randomString()).toMatch(/^[\w-]{43,128}$/);
	});

	it('asks for the three read scopes', async () => {
		const url = new URL(
			await authorizeUrl({
				clientId: 'id',
				redirectUri: 'http://127.0.0.1:5173/callback',
				state: 's',
				verifier: 'v'
			})
		);
		expect(url.searchParams.get('scope')).toBe('user-top-read user-library-read user-follow-read');
		expect(url.searchParams.get('code_challenge_method')).toBe('S256');
	});
});

describe('exchangeCode', () => {
	it('returns the tokens without sending a client secret', async () => {
		const fetchMock = vi.fn<typeof fetch>(() =>
			Promise.resolve(Response.json({ access_token: 'a', refresh_token: 'r' }))
		);
		vi.stubGlobal('fetch', fetchMock);

		const tokens = await exchangeCode({
			clientId: 'id',
			redirectUri: 'uri',
			code: 'c',
			verifier: 'v'
		});

		expect(tokens).toEqual({ accessToken: 'a', refreshToken: 'r' });
		const body = fetchMock.mock.calls[0][1]?.body as URLSearchParams;
		expect(body.get('code_verifier')).toBe('v');
		expect(body.has('client_secret')).toBe(false);
	});

	it('fails loudly when Spotify rejects the code', async () => {
		vi.stubGlobal('fetch', () => Promise.resolve(new Response('invalid_grant', { status: 400 })));

		await expect(
			exchangeCode({ clientId: 'id', redirectUri: 'uri', code: 'c', verifier: 'v' })
		).rejects.toThrow('400 invalid_grant');
	});
});
