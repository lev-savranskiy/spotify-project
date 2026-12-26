<script lang="ts">
	import { resolve } from '$app/paths';
	import { initials } from '#lib/initials.ts';
	import type { AlbumBand, Band } from '#lib/types.ts';

	let { title, bands }: { title: string; bands: (Band | AlbumBand)[] } = $props();

	// rendering thousands of rows on the server would exceed the CPU limit
	const PREVIEW = 100;
	let showAll = $state(false);
</script>

<section>
	<h2>{title} <small>{bands.length}</small></h2>
	<ul>
		{#each showAll ? bands : bands.slice(0, PREVIEW) as band (band.id)}
			<li>
				{#if band.image}
					<img src={band.image} alt="" width="320" height="320" loading="lazy" />
				{:else}
					<span class="blank" aria-hidden="true">{initials(band.name)}</span>
				{/if}
				<a class="name" href={resolve('/artist/[id]', { id: band.id })}>{band.name}</a>
				<small>
					{'albums' in band && band.albums > 1 ? `${band.albums} albums` : 'Artist'}
				</small>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
				<a class="spotify" href={band.url} target="_blank" rel="noreferrer">Open in Spotify</a>
			</li>
		{/each}
	</ul>
	{#if !showAll && bands.length > PREVIEW}
		<button onclick={() => (showAll = true)}>Show all {bands.length}</button>
	{/if}
</section>

<style>
	section {
		margin-top: 2rem;
	}

	/* two cards across on phones, four on tablets, six on desktops */
	ul {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.25rem;
		margin: 0 -0.5rem 1rem;
		padding: 0;
		list-style: none;
	}

	li {
		position: relative;
		display: flex;
		flex-direction: column;
		padding: 0.5rem;
		border-radius: 0.5rem;
		overflow-wrap: anywhere;
	}

	li:hover,
	li:focus-within {
		background: var(--hover);
	}

	img,
	.blank {
		width: 100%;
		height: auto;
		aspect-ratio: 1;
		margin-bottom: 0.75rem;
		border-radius: 50%;
		object-fit: cover;
		background: #333;
		box-shadow: 0 8px 24px rgb(0 0 0 / 50%);
	}

	.blank {
		display: grid;
		place-items: center;
		color: var(--muted);
		font-size: 2.5rem;
		font-weight: 700;
	}

	.name {
		font-weight: 700;
		text-decoration: none;
	}

	/* the whole card opens the artist */
	.name::after {
		content: '';
		position: absolute;
		inset: 0;
	}

	small {
		color: var(--muted);
		font-weight: normal;
		font-size: 0.85rem;
	}

	.spotify {
		position: relative;
		align-self: start;
		color: var(--muted);
		font-size: 0.75rem;
	}

	@media (min-width: 768px) {
		ul {
			grid-template-columns: repeat(4, minmax(0, 1fr));
			gap: 0.5rem;
		}

		li {
			padding: 0.75rem;
		}
	}

	@media (min-width: 1280px) {
		ul {
			grid-template-columns: repeat(6, minmax(0, 1fr));
		}
	}
</style>
