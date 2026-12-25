<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import BandList from '#lib/BandList.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let syncing = $state(false);
</script>

<svelte:head>
	<title>My Spotify taste</title>
</svelte:head>

<main>
	<h1>My Spotify taste</h1>
	<p>The bands I follow and the ones whose albums I saved. Data from Spotify.</p>

	{#if data.isOwner}
		<form
			method="POST"
			action="?/sync"
			{@attach enhance(() => {
				syncing = true;
				return async ({ update }) => {
					await update();
					syncing = false;
				};
			})}
		>
			<button disabled={syncing}>{syncing ? 'Syncing…' : 'Sync with Spotify'}</button>
		</form>
		{#if form?.message}<p role="alert">{form.message}</p>{/if}
	{/if}

	{#if data.library}
		{#if data.library.taste}<p><em>{data.library.taste}</em> <small>(written by AI)</small></p>{/if}
		<p><a href={resolve('/surprise')} data-sveltekit-reload>Surprise me</a></p>
		<div class="columns">
			<BandList title="Followed" bands={data.library.followed} />
			<BandList title="From saved albums" bands={data.library.fromAlbums} />
		</div>
		<p><small>Updated {data.library.syncedAt.slice(0, 10)}</small></p>
	{:else}
		<p>No bands yet.</p>
	{/if}

	{#if !data.isOwner}
		<!-- a full page load, because /login redirects to Spotify -->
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
