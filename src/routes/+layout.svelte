<script lang="ts">
	import './layout.css';
	import type { LayoutProps } from './$types';

	// page = an object describing the route we're on right now (url, route id, params...). it updates itself on every navigation, which re-runs anything that reads it (see activeIndex)
	import { page } from '$app/state';

	// resolve = turns a route like '/send' into a real link url. it adds the site's base path if there is one, so links don't break when the site is hosted in a subfolder (github pages)
	import { resolve } from '$app/paths';

	// crossfade = a svelte helper that animates an element "moving" from one place to another. fade = plain fade in/out, only used as the backup below
	import { crossfade, fade } from 'svelte/transition';

	// children = the page we're currently on (send, links, etc). every page gets wrapped by this layout, and the {@render children()} at the bottom is where the page shows up
	let { children }: LayoutProps = $props();

	// send and receive are the two halves of the sliding effect. an element with out:send is leaving, an element with in:receive is arriving. if both have the same key, svelte slides the leaving one into the arriving one's spot instead of just fading them. fallback = what happens when there's nothing to slide from (like the first click away from the home page, no line exists yet), it just fades in
	const [send, receive] = crossfade({
		duration: 300,
		fallback: (node) => fade(node, { duration: 200 })
	});

	// the nav buttons. href must match a folder in src/routes (the types complain if it doesn't). add an object here and the nav picks it up automatically
	const links = [
		{ href: '/send', label: 'Send something' },
		{ href: '/links', label: 'Links info' },
		{ href: '/collections', label: 'Collections' }
	] as const;

	// activeIndex = which link we're on (0, 1, 2), or -1 if none, like on the home page. $derived means it recalculates by itself whenever page changes, so it follows navigation. page.route.id is the folder of the current route (e.g. '/send'), and startsWith means sub pages like '/send/something' would still count as being on 'send'
	const activeIndex = $derived(links.findIndex((link) => page.route.id?.startsWith(link.href)));
</script>

<!-- the nav bar. the spacing between the links comes from the flex stuff in <style> below -->
<nav>
	<!-- {#each} makes one <a> per item in links. i = its position, and (link.href) is a unique key so svelte can keep track of each link when things change -->
	{#each links as link, i (link.href)}
		<!-- relative = the line inside is positioned against this link instead of the whole page. px-1 makes the line stick out a tiny bit past the text, pb-2 is the gap between the text and the line. aria-current just tells screen readers which page is open -->
		<a
			href={resolve(link.href)}
			aria-current={i === activeIndex ? 'page' : undefined}
			class="relative px-1 pb-2 text-lg font-medium"
		>
			{link.label}

			<!-- this is the sliding line. it only exists inside the active link (the {#if}). when you click another link, activeIndex changes, so svelte removes the line from the old link (out:send) and creates a new one in the new link (in:receive). both use the same key, so crossfade animates the old one moving and resizing into the new spot instead of fading, and that's what looks like sliding. absolute bottom-0 = sits at the bottom of the link's padding, right under the text -->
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
{@render children()}

<style>
	/* this css only affects this file's nav, svelte scopes it automatically */
	nav {
		display: flex; /* puts the links in a row */
		justify-content: space-evenly; /* same gap beside every link, including the edges */
		padding-block: 1rem; /* breathing room above and below */
	}
</style>
