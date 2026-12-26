<script lang="ts">
	import { SITE, SITE_NAME } from '#lib/site.ts';

	let { title, description }: { title: string; description: string } = $props();

	const url = `${SITE}/`;
	const picture = `${SITE}/preview.jpg`;
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<meta name="author" content="Lev Savranskiy" />
	<link rel="canonical" href={url} />

	<meta property="og:type" content="website" />
	<meta property="og:site_name" content={SITE_NAME} />
	<meta property="og:locale" content="en_US" />
	<meta property="og:url" content={url} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:image" content={picture} />
	<meta property="og:image:alt" content="The home page of {SITE_NAME}" />
	<meta property="og:image:width" content="1440" />
	<meta property="og:image:height" content="766" />

	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={picture} />
</svelte:head>
