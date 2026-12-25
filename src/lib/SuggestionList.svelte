<script lang="ts">
	import { resolve } from '$app/paths';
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
		/** IDs that both sources suggested */
		agreed: Set<string>;
	} = $props();
</script>

<ul>
	{#each suggestions as artist (artist.id)}
		<li class={{ agreed: agreed.has(artist.id) }}>
			{#if artist.image}<img src={artist.image} alt="" width="64" height="64" />{/if}
			<div>
				{#if path.length <= 5}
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
				{#if agreed.has(artist.id)}<small>in both</small>{/if}
				{#if artist.why}<p>{withoutName(artist.why, artist.name)}</p>{/if}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
				<a class="spotify" href={artist.url} target="_blank" rel="noreferrer">Open in Spotify</a>
			</div>
		</li>
	{/each}
</ul>

<style>
	ul {
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		gap: 0.75rem;
		padding: 0.5rem;
		border-radius: 0.5rem;
	}

	li.agreed {
		background: #e8f7ee;
	}

	img {
		border-radius: 50%;
		object-fit: cover;
	}

	.owned {
		color: #1db954;
	}

	p {
		margin: 0.25rem 0;
	}

	small,
	.spotify {
		color: #666;
		font-size: 0.8rem;
	}
</style>
