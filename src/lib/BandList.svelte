<script lang="ts">
	import type { AlbumBand, Band } from '#lib/types.ts';

	let { title, bands }: { title: string; bands: (Band | AlbumBand)[] } = $props();
</script>

<section>
	<h2>{title} <small>{bands.length}</small></h2>
	<ul>
		{#each bands as band (band.id)}
			<li>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
				<a href={band.url} target="_blank" rel="noreferrer">{band.name}</a>
				{#if 'albums' in band && band.albums > 1}<small>{band.albums} albums</small>{/if}
			</li>
		{/each}
	</ul>
</section>

<style>
	ul {
		padding: 0;
		list-style: none;
		line-height: 1.8;
	}

	small {
		color: #777;
		font-weight: normal;
	}
</style>
