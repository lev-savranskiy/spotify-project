<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import photo from '#lib/assets/lev.jpg';
	import BandList from '#lib/BandList.svelte';
	import Meta from '#lib/Meta.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Meta
	title="Lev's music taste · Spotify library and band recommendations"
	description="Browse Lev Savranskiy's favourite bands and find new music: real listening data against an AI model, side by side. Built with SvelteKit."
/>

<main>
	<header class="hero">
		<img src={photo} alt="Lev Savranskiy" width="232" height="232" />
		<div>
			<p class="label">
				<!-- eslint-disable svelte/no-navigation-without-resolve -- external links -->
				<a href="https://www.linkedin.com/in/levsavranskiy" target="_blank" rel="noreferrer">
					LinkedIn
				</a>
				<a
					href="https://github.com/lev-savranskiy/spotify-project"
					target="_blank"
					rel="noreferrer"
				>
					GitHub
				</a>
				<a href="https://lev.js.org" target="_blank" rel="noreferrer">Portfolio</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</p>
			<h1>Lev Savranskiy</h1>
			<p class="meta">
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
				<a
					href="https://open.spotify.com/user/314iuv46eh5euowp343zmfvbqe74"
					target="_blank"
					rel="noreferrer"
				>
					Spotify profile
				</a>
				{#if data.library}
					• {data.library.followed.length} followed artists • {data.library.fromAlbums.length} more from
					saved albums
				{/if}
			</p>
		</div>
	</header>

	<!-- a full page load: /search answers with a redirect -->
	<form class="island" action={resolve('/search')} data-sveltekit-reload>
		<p class="notice">
			Spotify's terms only allow a few approved accounts for pet projects, so you can't connect your
			own.
		</p>
		<label for="q">
			<strong>
				Enter your own band name, get suggestions and see how your taste overlaps with Lev's
			</strong>
		</label>
		<p>
			<input id="q" name="q" type="search" required maxlength="80" placeholder="e.g. Muse" />
			<button>Suggest</button>
		</p>
		{#if page.url.searchParams.has('missing')}
			<p role="alert">
				There is no artist called “{page.url.searchParams.get('missing')}”. Check the spelling.
			</p>
		{/if}
	</form>

	<p>
		The bands Lev follows and the ones whose albums Lev saved. Data from Spotify; where it has no
		picture, an album cover from Apple Music.
	</p>

	{#if data.library}
		{#if data.library.taste}<p><em>{data.library.taste}</em> <small>(written by AI)</small></p>{/if}
		<p><a class="button" href={resolve('/surprise')} data-sveltekit-reload>Surprise me</a></p>
		<BandList title="Followed" bands={data.library.followed} />
		<BandList title="Also from saved albums" bands={data.library.fromAlbums} />
		<p><small>Updated {data.library.syncedAt.slice(0, 10)}</small></p>
	{:else}
		<p>No bands yet.</p>
	{/if}
</main>

<style>
	/* laid out like a Spotify profile: photo, label, big name, facts */
	header {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
		text-align: center;
	}

	/* lets the photo be sized from the page width, like the artist cards */
	main {
		container-type: inline-size;
	}

	/* the same size as a picture in the band grid: two across on phones */
	header img {
		width: calc((100cqi + 0.75rem) / 3 - 1rem);
		height: auto;
		aspect-ratio: 1;
		border-radius: 50%;
		object-fit: cover;
		flex: none;
		box-shadow: 0 8px 40px rgb(0 0 0 / 50%);
	}

	.label,
	.meta {
		margin: 0;
		font-size: 0.9rem;
	}

	.meta {
		color: var(--muted);
	}

	.meta a {
		color: var(--text);
		font-weight: 700;
	}

	.meta a:hover {
		color: var(--green);
	}

	.notice {
		color: var(--muted);
	}

	form .notice {
		margin-top: 0;
	}

	.label {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 1rem;
	}

	@media (min-width: 768px) {
		.label {
			justify-content: flex-start;
		}

		header {
			flex-direction: row;
			align-items: flex-end;
			text-align: left;
		}

		/* four across */
		header img {
			width: calc((100cqi - 0.5rem) / 4 - 1.5rem);
		}

		header h1 {
			margin: 0.25rem 0 0.75rem;
		}
	}

	@media (min-width: 1280px) {
		/* six across */
		header img {
			width: calc((100cqi - 1.5rem) / 6 - 1.5rem);
		}

		header h1 {
			font-size: 6rem;
		}
	}

	form p:not(.notice) {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-bottom: 0;
	}

	input {
		flex: 1 1 12rem;
		max-width: 24rem;
		padding: 0.6rem 1.25rem;
		border: 1px solid transparent;
		border-radius: 999px;
		background: var(--hover);
		color: var(--text);
		/* below 16px, iPhones zoom in on focus */
		font: inherit;
		font-size: 1rem;
	}

	input:focus {
		border-color: var(--text);
		outline: none;
	}
</style>
