<script lang="ts">
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
</script>

<!-- placeholder rows shown while a column is still loading -->
<p class="label" role="status">{@render children()}</p>
<ul aria-hidden="true">
	{#each [0, 1, 2, 3, 4] as row (row)}
		<li><span class="circle"></span><span class="line"></span></li>
	{/each}
</ul>

<style>
	ul {
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.5rem;
	}

	.label {
		color: var(--muted);
		font-size: 0.85rem;
	}

	.circle,
	.line {
		background: var(--hover);
		animation: pulse 1.2s ease-in-out infinite alternate;
	}

	.circle {
		width: 64px;
		height: 64px;
		border-radius: 50%;
	}

	.line {
		width: 55%;
		height: 0.9rem;
		border-radius: 0.5rem;
	}

	@keyframes pulse {
		to {
			opacity: 0.4;
		}
	}
</style>
