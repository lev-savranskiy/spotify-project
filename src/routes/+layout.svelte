<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="theme-color" content="#121212" />
</svelte:head>

{@render children()}

<style>
	/* shared by all pages. Phones are the default; tablets start at 768px, desktops at 1280px */
	:global(:root) {
		--bg: #121212;
		--card: #181818;
		--hover: #282828;
		--text: #fff;
		--muted: #b3b3b3;
		--green: #1ed760;
		color-scheme: dark;
	}

	:global(*) {
		box-sizing: border-box;
	}

	:global(body) {
		margin: 0;
		background: var(--bg);
		color: var(--text);
		font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
		line-height: 1.4;
	}

	:global(main) {
		max-width: 80rem;
		margin: 0 auto;
		padding: 1rem 1rem 3rem;
	}

	:global(a) {
		color: inherit;
		text-underline-offset: 0.15em;
	}

	:global(a:hover) {
		color: var(--green);
	}

	:global(h1) {
		margin: 0;
		font-size: 2rem;
		font-weight: 800;
		line-height: 1.1;
		letter-spacing: -0.02em;
		overflow-wrap: anywhere;
	}

	:global(h2) {
		margin: 0 0 0.75rem;
		font-size: 1.4rem;
	}

	/* the header block with Spotify's fading colour */
	:global(.hero) {
		margin-bottom: 1.5rem;
		padding: 2rem 1rem 1.25rem;
		border-radius: 0.5rem;
		background: linear-gradient(#535353, #1f1f1f);
	}

	:global(.island) {
		padding: 1rem;
		border-radius: 0.5rem;
		background: var(--card);
	}

	:global(button, .button) {
		display: inline-block;
		padding: 0.6rem 1.25rem;
		border: 0;
		border-radius: 999px;
		background: var(--green);
		color: #000;
		font: inherit;
		font-weight: 700;
		text-decoration: none;
		cursor: pointer;
	}

	:global(button:hover, .button:hover) {
		background: #3be477;
		color: #000;
	}

	:global(button:disabled) {
		opacity: 0.6;
		cursor: default;
	}

	@media (min-width: 768px) {
		:global(main) {
			padding: 1.5rem 2rem 4rem;
		}

		:global(h1) {
			font-size: 3.5rem;
		}

		:global(.hero) {
			padding: 3rem 2rem 1.5rem;
		}

		:global(.island) {
			padding: 1.25rem;
		}
	}

	@media (min-width: 1280px) {
		:global(h1) {
			font-size: 5rem;
		}
	}
</style>
