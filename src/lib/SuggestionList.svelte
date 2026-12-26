<script lang="ts">
	import { resolve } from '$app/paths';
	import { initials } from '#lib/initials.ts';
	import { normalize } from '#lib/normalize.ts';
	import PreviewButton from '#lib/PreviewButton.svelte';
	import type { Suggestion } from '#lib/types.ts';
	import { withoutName } from '#lib/why.ts';

	let {
		suggestions,
		path,
		keep,
		agreed
	}: {
		suggestions: Suggestion[];
		/** IDs leading to this page, kept in `?from=` */
		path: string[];
		/** Query to carry on to the next page */
		keep: string;
		/** Normalized names that both sources suggested */
		agreed: Set<string>;
	} = $props();
</script>

<ul>
	{#each suggestions as artist (artist.id)}
		<li class={{ agreed: agreed.has(normalize(artist.name)) }}>
			{#if artist.image}
				<img src={artist.image} alt="" width="64" height="64" />
			{:else}
				<span class="blank" aria-hidden="true">{initials(artist.name)}</span>
			{/if}
			<div>
				{#if path.length <= 5 && !artist.unchecked}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolve() plus a query -->
					<a href={`${resolve('/artist/[id]', { id: artist.id })}?from=${path.join(',')}${keep}`}>
						<strong>{artist.name}</strong>
					</a>
				{:else}
					<strong>{artist.name}</strong>
				{/if}
				{#if artist.owned}
					<span class="owned" title="In Lev's library" aria-label="In Lev's library">♥</span>
				{/if}
				{#if artist.match !== undefined}<small>match {Math.round(artist.match * 100)}%</small>{/if}
				{#if agreed.has(normalize(artist.name))}<small>in both</small>{/if}
				{#if artist.why}<p>{withoutName(artist.why, artist.name)}</p>{/if}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
				<a class="spotify" href={artist.url} target="_blank" rel="noreferrer">
					{artist.unchecked ? 'Search on Spotify' : 'Open in Spotify'}
				</a>
				<PreviewButton name={artist.name} />
			</div>
		</li>
	{/each}
</ul>

<style>
	ul {
		margin: 0 -0.5rem;
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		gap: 0.75rem;
		padding: 0.5rem;
		border-radius: 0.5rem;
		overflow-wrap: anywhere;
	}

	li:hover {
		background: var(--hover);
	}

	li.agreed {
		background: rgb(30 215 96 / 12%);
	}

	li > div {
		flex: 1;
		min-width: 0;
	}

	img,
	.blank {
		flex: none;
		width: 56px;
		height: 56px;
		border-radius: 50%;
		object-fit: cover;
	}

	.blank {
		display: grid;
		place-items: center;
		background: #333;
		color: var(--muted);
		font-weight: 700;
	}

	.owned {
		color: var(--green);
	}

	p {
		margin: 0.25rem 0;
		color: var(--muted);
		font-size: 0.9rem;
	}

	small,
	.spotify {
		color: var(--muted);
		font-size: 0.8rem;
	}

	@media (min-width: 768px) {
		img,
		.blank {
			width: 64px;
			height: 64px;
		}
	}
</style>
