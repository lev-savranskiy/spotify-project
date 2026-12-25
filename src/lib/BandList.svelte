<script lang="ts">
	import { resolve } from '$app/paths';
	import type { AlbumBand, Band } from '#lib/types.ts';

	let { title, bands }: { title: string; bands: (Band | AlbumBand)[] } = $props();

	// rendering thousands of rows on the server would exceed the CPU limit
	const PREVIEW = 100;
	let showAll = $state(false);
</script>

<section class="island">
	<h2>{title} <small>{bands.length}</small></h2>
	<ul>
		{#each showAll ? bands : bands.slice(0, PREVIEW) as band (band.id)}
			<li>
				<a href={resolve('/artist/[id]', { id: band.id })}>{band.name}</a>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
				<a class="spotify" href={band.url} target="_blank" rel="noreferrer">Spotify</a>
				{#if 'albums' in band && band.albums > 1}<small>{band.albums} albums</small>{/if}
			</li>
		{/each}
	</ul>
	{#if !showAll && bands.length > PREVIEW}
		<button onclick={() => (showAll = true)}>Show all {bands.length}</button>
	{/if}
</section>

<style>
	h2 {
		margin-top: 0;
	}

	ul {
		padding: 0;
		list-style: none;
		line-height: 1.8;
	}

	.spotify {
		color: #777;
		font-size: 0.75rem;
	}

	small {
		color: #777;
		font-weight: normal;
	}
</style>
