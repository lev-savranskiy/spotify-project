<script lang="ts">
	import { resolve } from '$app/paths';
	import { MODEL_DOCS, MODEL_NAME } from '#lib/model.ts';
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
			overlap: boolean;
			owned: boolean;
			listeners: Promise<Column>;
			llm: Promise<Column>;
			reasons: Promise<Record<string, string>>;
			neurons: Promise<number>;
		};
	} = $props();

	const path = $derived(data.trail.map((band) => band.id));
	const keep = $derived(data.overlap ? '&overlap' : '');

	// These enrich both columns, so they are filled in whenever they arrive.
	let agreed = $state(new Set<string>());
	let reasons = $state<Record<string, string>>({});
	let pick = $state<Artist>();
	// how many of the suggested bands Lev has, once both columns are in
	let shared = $state<{ owned: number; total: number }>();

	$effect(() => {
		const { listeners, llm, reasons: pending, surprise } = data;
		let current = true;
		agreed = new Set();
		reasons = {};
		pick = undefined;
		shared = undefined;

		void pending.then((value) => {
			if (current) reasons = value;
		});
		void Promise.all([listeners, llm]).then(([a, b]) => {
			if (!current) return;
			const ids = new Set(b.suggestions.map((s) => s.id));
			agreed = new Set(a.suggestions.filter((s) => ids.has(s.id)).map((s) => s.id));
			const all = [...a.suggestions, ...b.suggestions];
			const unique = [...new Map(all.map((s) => [s.id, s])).values()];
			shared = { owned: unique.filter((s) => s.owned).length, total: unique.length };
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
		<a href={resolve('/')}>Home</a>
		{#each data.trail.slice(0, -1) as band, i (i)}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- resolve() plus a query -->
			›
			<a
				href={`${resolve('/artist/[id]', { id: band.id })}?from=${path.slice(0, i).join(',')}${keep}`}
			>
				{band.name}
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{/each}
	</nav>

	<h1>
		{#if data.artist.image}<img src={data.artist.image} alt="" width="80" height="80" />{/if}
		Because you like {data.artist.name}
	</h1>

	{#if data.overlap}
		<p class="island">
			{data.owned ? `♥ Lev has ${data.artist.name} too.` : `Lev doesn't have ${data.artist.name}.`}
			{#if shared?.total}
				Your taste overlaps: Lev already has <strong>{shared.owned} of {shared.total}</strong>
				suggested bands, marked ♥.
			{/if}
		</p>
	{/if}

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
			<p class="about">Open listening data: artists that people play in the same sessions.</p>
			{#await data.listeners}
				<Skeleton>Asking real listeners…</Skeleton>
			{:then column}
				{#if column.limited}
					<p>Today's free lookups are used up. Try again tomorrow.</p>
				{:else if column.failed}
					<p>ListenBrainz has nothing for this artist or is unavailable.</p>
				{:else if column.found === 0}
					<p>ListenBrainz has no listening data for {data.artist.name} yet.</p>
				{:else if !column.suggestions.length}
					<p>Everything it suggested is already in this library.</p>
				{/if}
				<SuggestionList
					suggestions={column.suggestions.map((s) => ({ ...s, why: reasons[s.id] }))}
					{path}
					{keep}
					{agreed}
				/>
			{/await}
		</section>

		<section class="island">
			<h2>LLM <small>{MODEL_NAME}</small></h2>
			{#await data.neurons then left}
				<p class="about" title="This app's own estimate. Resets at 00:00 UTC.">
					About <strong>{left.toLocaleString('en-US')} of 10,000</strong> free neurons left today
				</p>
			{/await}
			<p class="about">
				An open-weight language model on
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
				<a href={MODEL_DOCS} target="_blank" rel="noreferrer">Cloudflare Workers AI</a>, given the
				artist's genre tags from MusicBrainz and answering from what it learned in training.
			</p>
			{#await data.llm}
				<Skeleton>Asking the model…</Skeleton>
			{:then column}
				{#if column.limited}
					<p>Today's free lookups are used up. Try again tomorrow.</p>
				{:else if column.failed}
					<p>The model is unavailable right now.</p>
				{:else if column.dropped}
					<p><small>{column.dropped} names not found on Spotify were dropped.</small></p>
				{:else if column.found === 0}
					<p>The model doesn't know {data.artist.name} well enough to suggest anyone.</p>
				{/if}
				<SuggestionList suggestions={column.suggestions} {path} {keep} {agreed} />
			{/await}
		</section>
	</div>
	<p>
		<small>
			{#if !data.overlap}Bands already in this library are hidden.{/if}
			Pictures and links from Spotify.
		</small>
	</p>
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

	.about {
		color: #666;
		font-size: 0.85rem;
	}

	.columns {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
		gap: 1.5rem;
		align-items: start;
	}
</style>
