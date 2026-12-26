<script lang="ts">
	import ArtistView from '#lib/ArtistView.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Similar to {data.artist.name}</title>
	<meta
		name="description"
		content="Artists similar to {data.artist.name}, suggested by real listeners and by an AI model."
	/>
</svelte:head>

<ArtistView {data} />
