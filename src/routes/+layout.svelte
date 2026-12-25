<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}

<style>
	/* shared by all pages: each card is an "island" */
	:global(body) {
		margin: 0;
		background: #f4f4f7;
		font-family: system-ui, sans-serif;
	}

	:global(.island) {
		padding: 1.25rem;
		border-radius: 1rem;
		background: white;
		box-shadow: 0 1px 4px rgb(0 0 0 / 8%);
	}
</style>
