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
}
