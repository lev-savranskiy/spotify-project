<script lang="ts">
	import { resolve } from '$app/paths';
	import Skeleton from '#lib/Skeleton.svelte';
	import SuggestionList from '#lib/SuggestionList.svelte';
	import type { Artist, Band, Column } from '#lib/types.ts';

	let {
		data
	}: {
		data: {
			artist: Artist;
			trail: Band[];
			surprise: boolean;
			listeners: Promise<Column>;
			llm: Promise<Column>;
			reasons: Promise<Record<string, string>>;
		};
	} = $props();

	const path = $derived(data.trail.map((band) => band.id));

	// These enrich both columns, so they are filled in whenever they arrive.
	let agreed = $state(new Set<string>());
	let reasons = $state<Record<string, string>>({});
	let pick = $state<Artist>();

	$effect(() => {
		const { listeners, llm, reasons: pending, surprise } = data;
		let current = true;
		agreed = new Set();
		reasons = {};
		pick = undefined;

		void pending.then((value) => {
			if (current) reasons = value;
		});
		void Promise.all([listeners, llm]).then(([a, b]) => {
			if (!current) return;
			const ids = new Set(b.suggestions.map((s) => s.id));
			agreed = new Set(a.suggestions.filter((s) => ids.has(s.id)).map((s) => s.id));
			const all = [...a.suggestions, ...b.suggestions];
			if (surprise) pick = all[Math.floor(Math.random() * all.length)];
		});
		// a newer page must not be overwritten by a late answer for the previous one
		return () => {
			current = false;
		};
	});
</script>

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

	{#if pick}
		<p class="island">
			Surprise: try
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
			<a href={pick.url} target="_blank" rel="noreferrer">{pick.name}</a>
		</p>
	{/if}

	<div class="columns">
		<section class="island">
			<h2>ListenBrainz <small>real listeners</small></h2>
			{#await data.listeners}
				<Skeleton>Asking real listeners…</Skeleton>
			{:then column}
				{#if column.failed}
					<p>ListenBrainz has nothing for this artist or is unavailable.</p>
				{/if}
				<SuggestionList
					suggestions={column.suggestions.map((s) => ({ ...s, why: reasons[s.id] }))}
					{path}
					{agreed}
				/>
			{/await}
		</section>

		<section class="island">
			<h2>LLM <small>from memory</small></h2>
			{#await data.llm}
				<Skeleton>Asking the model…</Skeleton>
			{:then column}
				{#if column.failed}
					<p>The model is unavailable right now.</p>
				{:else if column.dropped}
					<p><small>{column.dropped} names not found on Spotify were dropped.</small></p>
				{/if}
				<SuggestionList suggestions={column.suggestions} {path} {agreed} />
			{/await}
		</section>
	</div>
	<p><small>Bands I already have are hidden. Pictures and links from Spotify.</small></p>
</main>

<style>
	main {
		max-width: 60rem;
		margin: 3rem auto;
		padding: 0 1rem;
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

	h2 {
		margin-top: 0;
	}

	h2 small {
		color: #666;
		font-weight: normal;
	}

	.columns {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
		gap: 1.5rem;
		align-items: start;
	}
</style>
