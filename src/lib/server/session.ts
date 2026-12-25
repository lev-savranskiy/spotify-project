/** A signed cookie value proving that the owner logged in. */
import { base64Url } from './spotify/auth';

export const SESSION_COOKIE = 'session';
export const SESSION_SECONDS = 60 * 60 * 24 * 30;

async function sign(data: string, secret: string): Promise<string> {
	if (!secret) throw new Error('SESSION_SECRET is not set');
	const encoder = new TextEncoder();
	const key = await crypto.subtle.importKey(
		'raw',
		encoder.encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
	return base64Url(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(data))));
}

export async function createSession(secret: string, now = Date.now()): Promise<string> {
	const expires = String(now + SESSION_SECONDS * 1000);
	return `${expires}.${await sign(expires, secret)}`;
}

export async function isValidSession(
	value: string | undefined,
	secret: string,
	now = Date.now()
): Promise<boolean> {
	const [expires, signature] = value?.split('.') ?? [];
	if (!expires || !signature || Number(expires) < now) return false;
	return signature === (await sign(expires, secret));
}
