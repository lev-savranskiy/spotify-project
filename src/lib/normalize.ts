/** Makes artist names comparable across different Spotify responses. */
export function normalize(name: string): string {
	return (
		name
			.toLowerCase()
			// people type "motley crue" for "Mötley Crüe"; only Latin letters lose their marks
			.normalize('NFD')
			.replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
			.normalize('NFC')
			// sources differ in typographic hyphens and apostrophes
			.replace(/[\u2010\u2011]/g, '-')
			.replace(/\u2019/g, "'")
			.trim()
	);
}
