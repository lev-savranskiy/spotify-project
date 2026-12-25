/** The same question asked of a small free model on Workers AI. */
import { MODEL } from '#lib/model.ts';
import { recordUsage, type Usage } from './allowance';
import type { Candidate } from './listenbrainz';
import type { ArtistInfo } from './musicbrainz';

async function ask(ai: Ai, store: KVNamespace, prompt: string, schema?: object): Promise<unknown> {
	const result = (await ai.run(MODEL, {
		messages: [
			{ role: 'system', content: 'You are a concise, factual music guide.' },
			{ role: 'user', content: prompt }
		],
		max_tokens: 700,
		...(schema && { response_format: { type: 'json_schema', json_schema: schema } })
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
export function describe(info: ArtistInfo | null): string {
	const facts = [
		info?.tags.length ? `genres: ${info.tags.join(', ')}` : '',
		info?.area ? `from: ${info.area}` : ''
	].filter(Boolean);
	return facts.length ? ` What is known about them (${facts.join('; ')}).` : '';
}

export async function llmSimilar(
	ai: Ai,
	store: KVNamespace,
	artist: string,
	info: ArtistInfo | null
): Promise<Candidate[]> {
	const prompt = `List up to 10 real music artists similar to the artist "${artist}".${describe(info)} Stay within their genre and scene. Do not guess from the words in the name. If you do not know this artist and nothing above tells you their genre, return an empty list. For each artist, give one short sentence saying why, without starting it with their name.`;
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
	names: string[]
): Promise<Candidate[]> {
	const prompt = `For each of these artists, give one short sentence on why a fan of "${artist}" might like them: ${names.join('; ')}.${describe(info)} Keep the names exactly as written. Do not start a sentence with the artist's name: begin with what their music is like.`;
	return parseArtists(await ask(ai, store, prompt, LIST_SCHEMA));
}

export async function llmTaste(ai: Ai, store: KVNamespace, names: string[]): Promise<string> {
	const prompt = `Describe the music taste of someone who likes these artists, in at most three sentences, addressed to "you": ${names.join('; ')}`;
	const response = await ask(ai, store, prompt);
	return typeof response === 'string' ? response.trim() : '';
}
