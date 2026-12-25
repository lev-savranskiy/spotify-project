/** Spotify's Authorization Code flow with PKCE, which needs no client secret. */

const ACCOUNTS = 'https://accounts.spotify.com';
const SCOPES = 'user-top-read user-library-read user-follow-read';

export interface Tokens {
	accessToken: string;
	/** Spotify does not always send a new one when refreshing. */
	refreshToken?: string;
}

export function base64Url(bytes: Uint8Array): string {
	return btoa(String.fromCharCode(...bytes))
		.replaceAll('+', '-')
		.replaceAll('/', '_')
		.replaceAll('=', '');
}

export function randomString(): string {
	return base64Url(crypto.getRandomValues(new Uint8Array(48)));
}

export async function codeChallenge(verifier: string): Promise<string> {
	const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
	return base64Url(new Uint8Array(hash));
}

export async function authorizeUrl(options: {
	clientId: string;
	redirectUri: string;
	state: string;
	verifier: string;
}): Promise<string> {
	const query = new URLSearchParams({
		response_type: 'code',
		client_id: options.clientId,
		scope: SCOPES,
		redirect_uri: options.redirectUri,
		state: options.state,
		code_challenge_method: 'S256',
		code_challenge: await codeChallenge(options.verifier)
	});
	return `${ACCOUNTS}/authorize?${query}`;
}

async function requestTokens(body: Record<string, string>): Promise<Tokens> {
	const response = await fetch(`${ACCOUNTS}/api/token`, {
		method: 'POST',
		body: new URLSearchParams(body)
	});
	if (!response.ok) {
		throw new Error(`Spotify token request failed: ${response.status} ${await response.text()}`);
	}
	const data = await response.json<{ access_token: string; refresh_token?: string }>();
	return { accessToken: data.access_token, refreshToken: data.refresh_token };
}

export function exchangeCode(options: {
	clientId: string;
	redirectUri: string;
	code: string;
	verifier: string;
}): Promise<Tokens> {
	return requestTokens({
		grant_type: 'authorization_code',
		client_id: options.clientId,
		redirect_uri: options.redirectUri,
		code: options.code,
		code_verifier: options.verifier
	});
}

export async function fetchUserId(accessToken: string): Promise<string> {
	const response = await fetch('https://api.spotify.com/v1/me', {
		headers: { Authorization: `Bearer ${accessToken}` }
	});
	if (!response.ok) {
		throw new Error(`Spotify profile request failed: ${response.status}`);
	}
	return (await response.json<{ id: string }>()).id;
}

export function refreshTokens(clientId: string, refreshToken: string): Promise<Tokens> {
	return requestTokens({
		grant_type: 'refresh_token',
		client_id: clientId,
		refresh_token: refreshToken
	});
}
