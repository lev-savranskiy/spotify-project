export interface Band {
	id: string;
	name: string;
	url: string;
	/** Added once by the picture script; empty if neither Spotify nor Apple has one. */
	image?: string;
	/** MusicBrainz ID, added once by the ID script; empty if MusicBrainz has no such artist. */
	mbid?: string;
	/** Apple was already asked for a fallback picture. */
	appleTried?: boolean;
}

export interface AlbumBand extends Band {
	/** How many of this band's albums are saved. */
	albums: number;
}

/** What visitors see: saved by the owner's sync, so they never call Spotify. */
export interface Library {
	followed: Band[];
	fromAlbums: AlbumBand[];
	syncedAt: string;
	/** Short profile written by the LLM. */
	taste?: string;
}

export type Artist = Band;

export interface Suggestion extends Artist {
	/** ListenBrainz only: similarity from 0 to 1. */
	match?: number;
	/** One sentence from the LLM. */
	why?: string;
	/** Lev already has this band. Set only when a visitor compares tastes. */
	owned?: boolean;
	/** Spotify could not be asked, so there is only a name and a search link. */
	unchecked?: boolean;
}

/** One source's answer. Cached without the owner filter, which is applied when shown. */
export interface Column {
	suggestions: Suggestion[];
	/** Names that Spotify search could not find. */
	dropped: number;
	failed: boolean;
	/** How many were found, before any were hidden from the page. */
	found?: number;
	/** Today's allowance of new lookups is used up. */
	limited?: boolean;
	/** MusicBrainz, which supplies the ID, would not answer. */
	busy?: boolean;
}

export type Source = 'listeners' | 'llm';

export type LibraryKind = 'followed' | 'albums';

export interface LibraryPage {
	bands: Band[];
	next: string | null;
}

/** Genre tags and country by Spotify ID, fetched once and kept apart from the library. */
export type Facts = Record<string, { tags: string[]; area?: string }>;
