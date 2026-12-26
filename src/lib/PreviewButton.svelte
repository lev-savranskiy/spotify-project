<script module lang="ts">
	// one clip at a time across all cards
	let playing: HTMLAudioElement | undefined;
</script>

<script lang="ts">
	import { findPreview, type Preview } from '#lib/preview.ts';

	let { name }: { name: string } = $props();

	let status = $state<'idle' | 'loading' | 'none' | 'failed'>('idle');
	let song = $state<Preview>();

	async function load() {
		status = 'loading';
		try {
			const found = await findPreview(name);
			if (found) song = found;
			status = found ? 'idle' : 'none';
		} catch {
			status = 'failed';
		}
	}

	// some browsers refuse to start a clip after a wait; the controls still do
	function start(audio: HTMLAudioElement) {
		audio.play().catch(() => {});
	}

	function stopOthers(event: Event) {
		const audio = event.currentTarget as HTMLAudioElement;
		if (playing !== audio) playing?.pause();
		playing = audio;
	}
</script>

{#if song}
	<audio src={song.audio} controls onplay={stopOthers} {@attach start}></audio>
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
	<a href={song.url} target="_blank" rel="noreferrer">“{song.title}” on Apple Music</a>
{:else if status === 'none'}
	<small>No preview found</small>
{:else}
	<button type="button" onclick={load} disabled={status === 'loading'}>
		{#if status === 'loading'}Loading…{:else if status === 'failed'}Preview failed, retry{:else}▶
			Preview{/if}
	</button>
{/if}

<style>
	audio {
		display: block;
		width: 100%;
		max-width: 16rem;
		height: 2rem;
		margin-top: 0.25rem;
	}

	a,
	small {
		display: block;
		color: var(--muted);
		font-size: 0.8rem;
	}

	button {
		display: block;
		margin-top: 0.5rem;
		padding: 0.35rem 0.9rem;
		font-size: 0.8rem;
	}
</style>
