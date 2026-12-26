/** Up to two first letters, shown where there is no picture: "Jill Scott" gives "JS". */
export function initials(name: string): string {
	const words = name.match(/[\p{L}\p{N}]+/gu) ?? [];
	return words
		.slice(0, 2)
		.map((word) => [...word][0])
		.join('')
		.toUpperCase();
}
