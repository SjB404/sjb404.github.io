<script lang="ts">
	import './layout.css';
	import type { LayoutProps } from './$types';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import { crossfade, fade } from 'svelte/transition';
	import UserLogin from '#lib/components/user-login.svelte';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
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

	// for the portrait dropdown: the title shows the page you are on, the menu lists the other pages.
	const currentLabel = $derived(links[activeIndex]?.label ?? 'Menu');
	const otherLinks = $derived(links.filter((_, i) => i !== activeIndex));

	// TODO: remove the clock and the debug border toggle before finishing the project. they are only here to help while building.
	// the current time of this computer. it starts as null (the site is built ahead of time, so there is no real time yet) and is filled in once the page is on screen, then updated every second.
	let now = $state<Date | null>(null);
	// whether the red debug borders are on.
	let debug = $state(false);

	onMount(() => {
		now = new Date();
		const timer = setInterval(() => (now = new Date()), 1000);
		// when the layout goes away, stop the timer.
		return () => clearInterval(timer);
	});

	// the time as hours:minutes:seconds in 24 hour format, or dashes until the page is on screen.
	const clock = $derived(now ? now.toLocaleTimeString([], { hour12: false }) : '--:--:--');
</script>

<!-- the whole screen: navbar on top, the page fills the rest -->
<div class="flex h-dvh flex-col" class:debug-borders={debug}>
	<!-- navbar -->
	<nav class="relative z-50 flex shrink-0 justify-evenly py-4">
		<!-- TODO: remove before finishing. clock in the top left, click it to turn the red debug borders on and off -->
		<button
			type="button"
			onclick={() => (debug = !debug)}
			aria-pressed={debug}
			title="Toggle debug borders"
			class="absolute top-1/2 left-4 -translate-y-1/2 font-sans text-sm text-muted-foreground tabular-nums"
		>
			{clock}
		</button>

		{#each links as link, i (link.href)}
			<a
				href={resolve(link.href)}
				aria-current={i === activeIndex ? 'page' : undefined}
				class="relative font-heading text-lg font-extrabold text-foreground portrait:hidden"
			>
				{link.label}

				<!-- sliding underline -->
				{#if i === activeIndex}
					<span
						class="absolute -inset-x-1 top-[calc(100%+1px)] h-0.75 rounded-full bg-primary"
						in:receive={{ key: 'underline' }}
						out:send={{ key: 'underline' }}
					></span>
				{/if}
			</a>
		{/each}

		<!-- portrait only: the row of links and its sliding underline are hidden (portrait:hidden above), and this shows instead. the title is the page you are on, tap it to drop down the other pages. -->
		<div class="hidden portrait:block">
			<DropdownMenu.Root>
				<DropdownMenu.Trigger
					class="flex items-center gap-1 font-heading text-lg font-extrabold text-foreground"
				>
					{currentLabel}
					<ChevronDownIcon class="size-5" />
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="center">
					{#each otherLinks as link (link.href)}
						<!-- each choice is a real link, so it works like the links in the row -->
						<DropdownMenu.Item>
							{#snippet child({ props })}
								<a
									{...props}
									href={resolve(link.href)}
									class="{props.class} font-heading text-base font-extrabold"
								>
									{link.label}
								</a>
							{/snippet}
						</DropdownMenu.Item>
					{/each}
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>

		<!-- user icon on the right edge: opens the password box, turns green when logged in -->
		<UserLogin />
	</nav>

	<!-- where the current page (send, links, collections...) gets shown, under the nav -->
	<div class="flex min-h-0 flex-1 flex-col">
		{@render children()}
	</div>
</div>

<!-- TODO: remove before finishing (goes with the clock above). draws a 1px red line around every element while debug is on. it is an outline pulled inward, not a border: a real border takes up space and would shift the sizes of the layout and the canvas. to use a real border instead, swap the two lines for: border: 1px solid red !important; -->
<style>
	:global(.debug-borders *) {
		outline: 1px solid red;
		outline-offset: -1px;
	}
</style>
