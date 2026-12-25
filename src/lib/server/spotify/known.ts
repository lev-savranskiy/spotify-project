/** Makes artist names comparable across different Spotify responses. */
export function normalize(name: string): string {
	return name.toLowerCase().trim();
}
