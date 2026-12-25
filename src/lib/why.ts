/**
 * The name is already the heading above the sentence, so drop it from the start:
 * "Kormac's blend of folk…" reads better as "Blend of folk…".
 */
export function withoutName(why: string, name: string): string {
	const literal = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const rest = why.trim().replace(new RegExp(`^${literal}(['’]s|['’])\\s+`, 'i'), '');
	return rest.charAt(0).toUpperCase() + rest.slice(1);
}
