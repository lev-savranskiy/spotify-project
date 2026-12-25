<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BandList from '#lib/BandList.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Lev's Spotify taste</title>
</svelte:head>

<main>
	<h1>Lev's Spotify taste</h1>
	<p class="island">
		This library belongs to <strong>
			Lev Savranskiy's
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
			<a
				href="https://open.spotify.com/user/314iuv46eh5euowp343zmfvbqe74"
				target="_blank"
				rel="noreferrer"
			>
				Spotify account
			</a>
		</strong>. Spotify's terms only let a few approved accounts log in to an app like this, so you
		can't connect your own.
	</p>

	<!-- a full page load: /search answers with a redirect -->
	<form class="island" action={resolve('/search')} data-sveltekit-reload>
		<label for="q">
			<strong>
				Enter your own band name, get suggestions and see how your taste overlaps with Lev's
			</strong>
		</label>
		<p>
			<input id="q" name="q" required maxlength="80" placeholder="e.g. Muse" />
			<button>Suggest</button>
		</p>
		{#if page.url.searchParams.has('missing')}
			<p role="alert">
				Spotify has no artist called “{page.url.searchParams.get('missing')}”. Check the spelling.
			</p>
		{/if}
	</form>

	<p>The bands Lev follows and the ones whose albums Lev saved. Data from Spotify.</p>

	{#if data.library}
		{#if data.library.taste}<p><em>{data.library.taste}</em> <small>(written by AI)</small></p>{/if}
		<p><a href={resolve('/surprise')} data-sveltekit-reload>Surprise me</a></p>
		<div class="columns">
			<BandList title="Followed" bands={data.library.followed} />
			<BandList title="Also from saved albums" bands={data.library.fromAlbums} />
		</div>
		<p><small>Updated {data.library.syncedAt.slice(0, 10)}</small></p>
	{:else}
		<p>No bands yet.</p>
	{/if}

	{#if import.meta.env.DEV}
		<!-- only locally: logging in is what lets `npm run sync` read the library -->
		<p><a href={resolve('/login')} data-sveltekit-reload>Owner log in</a></p>
	{/if}
</main>

<style>
	main {
		max-width: 48rem;
		margin: 4rem auto;
		padding: 0 1rem;
		font-family: system-ui, sans-serif;
	}

	.columns {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
		gap: 2rem;
		align-items: start;
	}
</style>
