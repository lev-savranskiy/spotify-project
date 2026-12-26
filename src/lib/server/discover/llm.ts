/** The same question asked of a small free model on Workers AI. */
import { SLOW_MS, withTimeout } from '../timeout';
import { MODEL } from '#lib/model.ts';
import { noteRefusal, recordUsage, type Usage } from './allowance';
import type { Background } from './background';
import type { Candidate } from './listenbrainz';
import type { ArtistInfo } from './musicbrainz';

async function ask(ai: Ai, store: KVNamespace, prompt: string, schema?: object): Promise<unknown> {
	const run = ai.run(MODEL, {
		messages: [
			{ role: 'system', content: 'You are a concise, factual music guide.' },
			{ role: 'user', content: prompt }
		],
		max_tokens: 700,
		...(schema && { response_format: { type: 'json_schema', json_schema: schema } })
	});
	const result = (await withTimeout(run, SLOW_MS).catch(async (cause: unknown) => {
		// noting the reason is extra: the failure itself must still be reported
		await noteRefusal(store, cause).catch((error: unknown) => console.error(error));
		throw cause;
	})) as { response?: unknown; usage?: Usage };
	// the count is extra: failing to save it must not lose the answer
	await recordUsage(store, result.usage).catch((cause: unknown) => console.error(cause));
	return result.response;
}

const LIST_SCHEMA = {
	type: 'object',
	properties: {
		artists: {
			type: 'array',
			items: {
				type: 'object',
				properties: { name: { type: 'string' }, why: { type: 'string' } },
				required: ['name', 'why']
			}
		}
	},
	required: ['artists']
};

/** The model's output is not trusted: keep only well-formed entries. */
export function parseArtists(response: unknown): Candidate[] {
	let data = response;
	if (typeof data === 'string') {
		try {
			data = JSON.parse(data);
		} catch {
			return [];
		}
	}
	const artists = (data as { artists?: unknown } | null | undefined)?.artists;
	if (!Array.isArray(artists)) return [];
	return artists.flatMap((entry: unknown) => {
		const { name, why } = (entry ?? {}) as { name?: unknown; why?: unknown };
		if (typeof name !== 'string' || !name.trim()) return [];
		return [{ name: name.trim(), why: typeof why === 'string' ? why : undefined }];
	});
}

/** Facts to go with a name, which alone can mislead the model. */
export function describe(info: ArtistInfo | null, background: Background = {}): string {
	const genres = [...(info?.tags ?? []), ...(background.genre ? [background.genre] : [])];
	const facts = [
		genres.length ? `genres: ${genres.join(', ')}` : '',
		info?.area ? `from: ${info.area}` : '',
		background.summary ? `description: ${background.summary}` : ''
	].filter(Boolean);
	return facts.length ? ` What is known about them (${facts.join('; ')}).` : '';
}

export async function llmSimilar(
	ai: Ai,
	store: KVNamespace,
	artist: string,
	info: ArtistInfo | null,
	background: Background
): Promise<Candidate[]> {
	const prompt = `List up to 10 real music artists similar to the artist "${artist}".${describe(info, background)} Stay within their genre and scene. Do not guess from the words in the name. If you do not know this artist and nothing above tells you their genre, return an empty list. For each artist, give one short sentence saying why, without starting it with their name.`;
	const response = await ask(ai, store, prompt, LIST_SCHEMA);
	const artists = parseArtists(response).slice(0, 10);
	// an empty list is an honest answer; anything unreadable is a failure
	if (!artists.length && !isEmptyList(response)) {
		throw new Error('The model returned no usable artists');
	}
	return artists;
}

function isEmptyList(response: unknown): boolean {
	const text = typeof response === 'string' ? response : JSON.stringify(response);
	return /"artists"\s*:\s*\[\s*\]/.test(text ?? '');
}

/** One sentence for each artist that another source suggested. */
export async function llmReasons(
	ai: Ai,
	store: KVNamespace,
	artist: string,
	info: ArtistInfo | null,
	background: Background,
	names: string[]
): Promise<Candidate[]> {
	const prompt = `For each of these artists, give one short sentence on why a fan of "${artist}" might like them: ${names.join('; ')}.${describe(info, background)} Keep the names exactly as written. Do not start a sentence with the artist's name: begin with what their music is like.`;
	return parseArtists(await ask(ai, store, prompt, LIST_SCHEMA));
}

export async function llmTaste(ai: Ai, store: KVNamespace, names: string[]): Promise<string> {
	const prompt = `Describe the music taste of someone who likes these artists, in at most three sentences, addressed to "you": ${names.join('; ')}`;
	const response = await ask(ai, store, prompt);
	return typeof response === 'string' ? response.trim() : '';
}

const NAME_SCHEMA = {
	type: 'object',
	properties: { name: { type: 'string' } },
	required: ['name']
};

/** The artist a misspelled name most likely means, or null. The caller checks that it exists. */
export async function llmSpelling(
	ai: Ai,
	store: KVNamespace,
	typed: string
): Promise<string | null> {
	const prompt = `A visitor typed this music artist's name, possibly with typos: ${JSON.stringify(typed)}. Reply with the correct spelling of the artist they most likely mean. If you are not sure, reply with exactly what they typed.`;
	let response = await ask(ai, store, prompt, NAME_SCHEMA);
	if (typeof response === 'string') {
		try {
			response = JSON.parse(response);
		} catch {
			return null;
		}
	}
	const name = (response as { name?: unknown } | null | undefined)?.name;
	return typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : null;
}
