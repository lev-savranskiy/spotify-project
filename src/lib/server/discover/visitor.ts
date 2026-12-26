/** Turns a name a visitor typed into a band, with or without Spotify's help. */
import type { Artist, Band } from '#lib/types.ts';
import { normalize } from '../spotify/known';
import type { ArtistInfo } from './musicbrainz';

interface Sources {
	/** Bands already saved, which need no lookup at all. */
	own: Band[];
	spotify: (name: string) => Promise<Artist | null>;
	musicbrainz: (name: string) => Promise<ArtistInfo | null>;
	/** Guesses what a misspelled name means. Asked only when the name is not found as typed. */
	correct: (name: string) => Promise<string | null>;
}

/** `unsure` means that nobody could be asked: Spotify refused and MusicBrainz was busy. */
async function lookUp(name: string, sources: Sources): Promise<Band | null | 'unsure'> {
	const owned = sources.own.find((band) => normalize(band.name) === normalize(name));
	if (owned) return owned;

	try {
		const artist = await sources.spotify(name);
		if (artist) return artist;
		return null;
	} catch (cause) {
		console.error(cause);
	}

	// Spotify refused: MusicBrainz confirms the spelling
	const info = await sources.musicbrainz(name).catch(() => undefined);
	if (info === undefined) return 'unsure';
	return info && bySearch(info.name);
}

/** A band known only by name, with a link that searches Spotify for it. */
function bySearch(name: string): Band {
	return {
		// commas would split the `from` trail, so only letters and digits are kept
		id: `name-${normalize(name).replace(/[^\p{L}\p{N}]+/gu, '-')}`,
		name,
		url: `https://open.spotify.com/search/${encodeURIComponent(name)}`
	};
}

/** Null if nobody knows an artist of this name, even with its spelling corrected. */
export async function findTyped(name: string, sources: Sources): Promise<Band | null> {
	const first = await lookUp(name, sources);
	if (first && first !== 'unsure') return first;

	const guess = await sources.correct(name).catch((cause: unknown) => {
		console.error(cause);
		return null;
	});
	if (guess && normalize(guess) !== normalize(name)) {
		// the model can invent names, so its guess is looked up like any other
		const second = await lookUp(guess, sources);
		if (second) return second === 'unsure' ? bySearch(guess) : second;
	}
	// better to carry on with the name as typed than to turn the visitor away
	return first === 'unsure' ? bySearch(name) : null;
}
