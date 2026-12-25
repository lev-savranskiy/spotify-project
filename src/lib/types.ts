export interface Band {
	id: string;
	name: string;
	url: string;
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

export interface Artist extends Band {
	image?: string;
}

export interface Suggestion extends Artist {
	/** ListenBrainz only: similarity from 0 to 1. */
	match?: number;
	/** One sentence from the LLM. */
	why?: string;
}

/** One source's answer. Cached without the owner filter, which is applied when shown. */
export interface Column {
	suggestions: Suggestion[];
	/** Names that Spotify search could not find. */
	dropped: number;
	failed: boolean;
}

export type Source = 'listeners' | 'llm';

export type LibraryKind = 'followed' | 'albums';

export interface LibraryPage {
	bands: Band[];
	next: string | null;
}
