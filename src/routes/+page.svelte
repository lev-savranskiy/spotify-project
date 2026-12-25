<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import BandList from '#lib/BandList.svelte';
	import { syncAll } from '#lib/collect.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let syncing = $state(false);
	let progress = $state('');
	let failure = $state('');

	async function sync() {
		syncing = true;
		failure = '';
		try {
			await syncAll((message) => (progress = message));
			await refreshAll();
		} catch (cause) {
			failure = cause instanceof Error ? cause.message : 'Sync failed.';
		}
		syncing = false;
		progress = '';
	}
</script>

<svelte:head>
	<title>My Spotify taste</title>
</svelte:head>

<main>
	<h1>My Spotify taste</h1>
	<p>The bands I follow and the ones whose albums I saved. Data from Spotify.</p>

	{#if data.isOwner}
		<p>
			<button onclick={sync} disabled={syncing}>
				{syncing ? 'Syncing…' : 'Sync with Spotify'}
			</button>
			<small role="status">{progress}</small>
		</p>
		{#if failure}<p role="alert">{failure}</p>{/if}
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
