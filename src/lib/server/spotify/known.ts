/** Makes artist names comparable across different Spotify responses. */
export function normalize(name: string): string {
	return (
		name
			.toLowerCase()
			// sources differ in typographic hyphens and apostrophes
			.replace(/[\u2010\u2011]/g, '-')
			.replace(/\u2019/g, "'")
			.trim()
	);
}
