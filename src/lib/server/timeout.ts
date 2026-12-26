/** How long an outside service gets, so a slow one cannot keep a page loading for minutes. */
export const LOOKUP_MS = 8_000;
/** ListenBrainz's similarity search and the language model are slower by nature. */
export const SLOW_MS = 25_000;

export function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const limit = new Promise<never>((_, reject) => {
		timer = setTimeout(() => reject(new Error(`Timed out after ${ms} ms`)), ms);
	});
	return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}
