import { describe, expect, it } from 'vitest';
import { createSession, isValidSession, SESSION_SECONDS } from './session';

describe('session', () => {
	it('accepts a cookie it signed', async () => {
		expect(await isValidSession(await createSession('secret'), 'secret')).toBe(true);
	});

	it('rejects a missing, forged or expired cookie', async () => {
		const session = await createSession('secret', 0);
		const later = SESSION_SECONDS * 1000 + 1;

		expect(await isValidSession(undefined, 'secret', 0)).toBe(false);
		expect(await isValidSession(session, 'other secret', 0)).toBe(false);
		expect(await isValidSession(`9${session}`, 'secret', 0)).toBe(false);
		expect(await isValidSession(session, 'secret', later)).toBe(false);
	});
});
