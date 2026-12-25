/**
 * Visitors may only open the owner's bands, or follow suggestions from them.
 * The `from` IDs record that path, which also gives the breadcrumb.
 */
import type { Band, Similar } from '#lib/types.ts';

export const MAX_TRAIL = 5;

export async function resolveTrail(
	ids: string[],
	own: Band[],
	similarOf: (id: string) => Promise<Similar | null>
): Promise<Band[] | null> {
	if (!ids.length || ids.length > MAX_TRAIL + 1) return null;
	const first = own.find((band) => band.id === ids[0]);
	if (!first) return null;

	const trail = [first];
	for (const id of ids.slice(1)) {
		const similar = await similarOf(trail[trail.length - 1].id);
		const next = [...(similar?.listeners ?? []), ...(similar?.llm ?? [])].find((s) => s.id === id);
		if (!next) return null;
		trail.push({ id: next.id, name: next.name, url: next.url });
	}
	return trail;
}
