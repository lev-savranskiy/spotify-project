<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>My Spotify taste</title>
</svelte:head>

<main>
	<h1>My Spotify taste</h1>
	<p>My favourite bands, and soon new music I have not heard yet.</p>
	<p>Work in progress.</p>

	{#if data.isOwner}
		<p>Spotify is connected.</p>
	{:else}
		<!-- a full page load, because /login redirects to Spotify -->
		<p><a href={resolve('/login')} data-sveltekit-reload>Owner log in</a></p>
	{/if}
</main>

<style>
	main {
		max-width: 40rem;
		margin: 4rem auto;
		padding: 0 1rem;
		font-family: system-ui, sans-serif;
	}
</style>
