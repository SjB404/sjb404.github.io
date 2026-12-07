<script lang="ts">
	import './layout.css';
	import type { LayoutProps } from './$types';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { crossfade, fade } from 'svelte/transition';
	let { children }: LayoutProps = $props();


	const [send, receive] = crossfade({
		duration: 300,
		fallback: (node) => fade(node, { duration: 200 })
	});

	// nav buttons
	const links = [
		{ href: '/send', label: 'Send something' },
		{ href: '/links', label: 'Links info' },
		{ href: '/collections', label: 'Collections' }
	] as const;

  
	const activeIndex = $derived(links.findIndex((link) => page.route.id?.startsWith(link.href)));
</script>
<!-- the whole screen: navbar on top, the page fills the rest -->
<div class="flex h-dvh flex-col">
<!-- navbar -->
<nav class="flex shrink-0 justify-evenly py-4">
	{#each links as link, i (link.href)}
		<a
			href={resolve(link.href)}
			aria-current={i === activeIndex ? 'page' : undefined}
			class="relative px-1 pb-2 font-heading text-lg font-extrabold text-foreground"
		>
			{link.label}

<!-- sliding underline -->
			{#if i === activeIndex}
				<span
					class="absolute inset-x-0 bottom-1 h-0.75 rounded-full bg-primary"
					in:receive={{ key: 'underline' }}
					out:send={{ key: 'underline' }}
				></span>
			{/if}
		</a>
	{/each}
</nav>

<!-- where the current page (send, links, collections...) gets shown, under the nav -->
<div class="flex min-h-0 flex-1 flex-col">
	{@render children()}
</div>
</div>
