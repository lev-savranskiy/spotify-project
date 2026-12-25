/** The same question asked of a small free model on Workers AI. */
import type { Candidate } from './listenbrainz';

const MODEL = '@cf/meta/llama-3.1-8b-instruct';

async function ask(ai: Ai, prompt: string, schema?: object): Promise<unknown> {
	const result = (await ai.run(MODEL, {
		messages: [
			{ role: 'system', content: 'You are a concise, factual music guide.' },
			{ role: 'user', content: prompt }
		],
		max_tokens: 700,
		...(schema && { response_format: { type: 'json_schema', json_schema: schema } })
	})) as { response?: unknown };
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

export async function llmSimilar(ai: Ai, artist: string): Promise<Candidate[]> {
	const prompt = `List 10 real music artists similar to "${artist}". For each, give one short sentence saying why.`;
	const artists = parseArtists(await ask(ai, prompt, LIST_SCHEMA)).slice(0, 10);
	if (!artists.length) throw new Error('The model returned no usable artists');
	return artists;
}

/** One sentence for each artist that another source suggested. */
export async function llmReasons(ai: Ai, artist: string, names: string[]): Promise<Candidate[]> {
	const prompt = `For each of these artists, give one short sentence on why a fan of "${artist}" might like them: ${names.join('; ')}. Keep the names exactly as written.`;
	return parseArtists(await ask(ai, prompt, LIST_SCHEMA));
}

export async function llmTaste(ai: Ai, names: string[]): Promise<string> {
	const prompt = `Describe the music taste of someone who likes these artists, in at most three sentences, addressed to "you": ${names.join('; ')}`;
	const response = await ask(ai, prompt);
	return typeof response === 'string' ? response.trim() : '';
}
