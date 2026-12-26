<script lang="ts">
	import { resolve } from '$app/paths';
	import { MODEL_DOCS, MODEL_NAME } from '#lib/model.ts';
	import { normalize } from '#lib/normalize.ts';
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
			listenersUrl: Promise<string>;
			llm: Promise<Column>;
			reasons: Promise<Record<string, string>>;
			/** An estimate of what is left, or Cloudflare's message once it is all used */
			neurons: Promise<number | string>;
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
			// by name: one column may have the Spotify ID while the other was saved without it
			const names = new Set(b.suggestions.map((s) => normalize(s.name)));
			agreed = new Set(
				a.suggestions.map((s) => normalize(s.name)).filter((name) => names.has(name))
			);
			const all = [...a.suggestions, ...b.suggestions];
			const unique = [...new Map(all.map((s) => [normalize(s.name), s])).values()];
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

	<header class="hero">
		{#if data.artist.image}<img src={data.artist.image} alt="" width="232" height="232" />{/if}
		<div>
			<p>Because you like</p>
			<h1>{data.artist.name}</h1>
		</div>
	</header>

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
			<h2>
				ListenBrainz <small>real listeners</small>
				{#await data.listenersUrl then url}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
					<a href={url} target="_blank" rel="noreferrer">View on ListenBrainz ↗</a>
				{/await}
			</h2>
			<p class="about">Open listening data: artists that people play in the same sessions.</p>
			{#await data.listeners}
				<Skeleton>Asking real listeners…</Skeleton>
			{:then column}
				{#if column.limited}
					<p>Today's free lookups are used up. Try again tomorrow.</p>
				{:else if column.busy}
					<p>MusicBrainz, which tells us the artist's ID, is busy. Reload in a minute.</p>
				{:else if column.failed}
					<p>ListenBrainz is unavailable right now. Reload in a minute.</p>
				{:else if column.found === 0}
					<p>ListenBrainz has no list of similar artists for {data.artist.name} yet.</p>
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
				{#if typeof left === 'number'}
					<p class="about" title="Counts only this site's own calls. Resets at 00:00 UTC.">
						About <strong>{left.toLocaleString('en-US')} of 10,000</strong> free neurons left today, by
						this site's own count
					</p>
				{/if}
			{/await}
			<p class="about">
				An open-weight language model on
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
				<a href={MODEL_DOCS} target="_blank" rel="noreferrer">Cloudflare Workers AI</a>, given what
				MusicBrainz, Wikipedia and Apple's catalogue say about the artist, and answering from what
				it learned in training.
			</p>
			{#await data.llm}
				<Skeleton>Asking the model…</Skeleton>
			{:then column}
				{#if column.limited}
					<p>Today's free lookups are used up. Try again tomorrow.</p>
				{:else if column.failed}
					<p>The model is unavailable right now.</p>
					{#await data.neurons then left}
						{#if typeof left === 'string'}
							<p class="refusal" role="alert">
								Cloudflare: “{left}” The allowance resets at 00:00 UTC.
							</p>
						{/if}
					{/await}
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
			Pictures and links from Spotify, song previews from Apple Music.
		</small>
	</p>
</main>

<style>
	nav {
		margin-bottom: 0.75rem;
		color: var(--muted);
		font-size: 0.9rem;
	}

	header {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
		text-align: center;
	}

	header p {
		margin: 0;
		font-weight: 700;
	}

	header img {
		width: 10rem;
		height: 10rem;
		border-radius: 50%;
		object-fit: cover;
		box-shadow: 0 8px 40px rgb(0 0 0 / 50%);
	}

	h2 small {
		display: inline-block;
		color: var(--muted);
		font-size: 0.9rem;
		font-weight: normal;
	}

	h2 a {
		display: inline-block;
		color: var(--muted);
		font-size: 0.85rem;
		font-weight: normal;
	}

	.refusal {
		color: var(--text);
		font-size: 1.15rem;
	}

	.about {
		color: var(--muted);
		font-size: 0.85rem;
	}

	p.island {
		margin: 0 0 1rem;
	}

	.columns {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		align-items: start;
	}

	@media (min-width: 768px) {
		header {
			flex-direction: row;
			align-items: flex-end;
			text-align: left;
		}

		header img {
			width: 12rem;
			height: 12rem;
		}

		.columns {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (min-width: 1280px) {
		header img {
			width: 14.5rem;
			height: 14.5rem;
		}

		.columns {
			gap: 1.5rem;
		}
	}
</style>
