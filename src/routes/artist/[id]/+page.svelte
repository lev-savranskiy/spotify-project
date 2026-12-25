<script lang="ts">
	import ArtistView from '#lib/ArtistView.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Similar to {data.artist.name}</title>
</svelte:head>

<ArtistView {data} />
