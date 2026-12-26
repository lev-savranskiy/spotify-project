/**
 * An estimate of what is left of Workers AI's free daily allowance. Cloudflare does not
 * tell the Worker, so we add up the tokens of our own calls. The day starts at 00:00 UTC.
 */
export const DAILY_NEURONS = 10_000;

// Llama 4 Scout's price in neurons per token
const PER_INPUT = 24_545 / 1_000_000;
const PER_OUTPUT = 77_273 / 1_000_000;

export interface Usage {
	prompt_tokens?: number;
	completion_tokens?: number;
}

const key = () => `neurons:${new Date().toISOString().slice(0, 10)}`;

/** KV counters are not exact when calls overlap, which is fine for an estimate. */
export async function recordUsage(store: KVNamespace, usage: Usage | undefined): Promise<void> {
	const neurons =
		(usage?.prompt_tokens ?? 0) * PER_INPUT + (usage?.completion_tokens ?? 0) * PER_OUTPUT;
	if (!neurons) return;
	const used = Number(await store.get(key()));
	await store.put(key(), String(used + neurons), { expirationTtl: 60 * 60 * 48 });
}

export async function neuronsLeft(store: KVNamespace): Promise<number> {
	return Math.max(0, Math.round(DAILY_NEURONS - Number(await store.get(key()))));
}

const usedUpKey = () => `exhausted:${new Date().toISOString().slice(0, 10)}`;

/**
 * Cloudflare does know when the allowance is gone, and says so when it refuses a call.
 * Its words are kept until the day ends, to be shown in place of our estimate.
 */
export async function noteRefusal(store: KVNamespace, cause: unknown): Promise<void> {
	const text = cause instanceof Error ? cause.message : String(cause);
	const message = /you have used up your daily free allocation.*/i.exec(text)?.[0];
	if (message) await store.put(usedUpKey(), message, { expirationTtl: 60 * 60 * 48 });
}

/** Cloudflare's message if it has refused a call today. */
export async function refusal(store: KVNamespace): Promise<string | null> {
	return store.get(usedUpKey());
}
