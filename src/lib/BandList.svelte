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
				{#if band.image}
					<img src={band.image} alt="" width="40" height="40" loading="lazy" />
				{:else}
					<span class="blank"></span>
				{/if}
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
	}

	li {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.2rem 0;
	}

	img,
	.blank {
		flex: none;
		width: 40px;
		height: 40px;
		border-radius: 50%;
		object-fit: cover;
		background: #ddd;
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
