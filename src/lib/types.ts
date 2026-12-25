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

/** Cached per artist. Already-known bands are filtered out when the page is shown. */
export interface Similar {
	artist: Artist;
	/** From ListenBrainz listening data. */
	listeners: Suggestion[];
	llm: Suggestion[];
	/** LLM names that Spotify search could not find. */
	llmDropped: number;
	/** Sources that failed, so the page can say so. */
	failed: ('listeners' | 'llm')[];
}
