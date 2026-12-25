<script lang="ts">
	import { resolve } from '$app/paths';
	import SuggestionList from '#lib/SuggestionList.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const path = $derived(data.trail.map((band) => band.id));
	const agreed = $derived(
		new Set(data.listeners.filter((a) => data.llm.some((b) => b.id === a.id)).map((a) => a.id))
	);
</script>

<svelte:head>
	<title>Similar to {data.artist.name}</title>
</svelte:head>

<main>
	<nav>
		<a href={resolve('/')}>My bands</a>
		{#each data.trail.slice(0, -1) as band, i (i)}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- resolve() plus a query -->
			›
			<a href={`${resolve('/artist/[id]', { id: band.id })}?from=${path.slice(0, i).join(',')}`}>
				{band.name}
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{/each}
	</nav>

	<h1>
		{#if data.artist.image}<img src={data.artist.image} alt="" width="80" height="80" />{/if}
		Because you like {data.artist.name}
	</h1>

	{#if data.surprise}
		<p class="surprise">
			Surprise: try
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
			<a href={data.surprise.url} target="_blank" rel="noreferrer">{data.surprise.name}</a>
		</p>
	{/if}

	<div class="columns">
		<section>
			<h2>ListenBrainz <small>real listeners</small></h2>
			{#if data.similar.failed.includes('listeners')}
				<p>ListenBrainz has nothing for this artist or is unavailable right now.</p>
			{/if}
			<SuggestionList suggestions={data.listeners} {path} {agreed} />
		</section>
		<section>
			<h2>LLM <small>from memory</small></h2>
			{#if data.similar.failed.includes('llm')}
				<p>The model is unavailable right now.</p>
			{:else if data.similar.llmDropped}
				<p><small>{data.similar.llmDropped} names not found on Spotify were dropped.</small></p>
			{/if}
			<SuggestionList suggestions={data.llm} {path} {agreed} />
		</section>
	</div>
	<p><small>Bands I already have are hidden. Pictures and links from Spotify.</small></p>
</main>

<style>
	main {
		max-width: 56rem;
		margin: 3rem auto;
		padding: 0 1rem;
		font-family: system-ui, sans-serif;
	}

	h1 {
		display: flex;
		align-items: center;
		gap: 1rem;
	}

	h1 img {
		border-radius: 50%;
		object-fit: cover;
	}

	h2 small {
		color: #666;
		font-weight: normal;
	}

	.columns {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
		gap: 2rem;
		align-items: start;
	}
</style>
