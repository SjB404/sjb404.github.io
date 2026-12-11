<script lang="ts">
	import type { Snippet } from 'svelte';

	// href: the site it opens. name: the label under the icon. icon: a snippet with the logo (an svg or an img), passed in from the page.
	let { href, name, icon }: { href: string; name: string; icon: Snippet } = $props();
</script>

<!-- the whole card is one link. target="_blank" opens a new tab, rel="noopener noreferrer" stops the new tab from reaching back into this page. resolve() is only for links inside this site, so the lint rule is switched off for this outside link -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->
<a
	{href}
	target="_blank"
	rel="noopener noreferrer"
	class="flex h-full min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border border-border bg-card p-3 text-card-foreground transition-colors hover:bg-muted"
>
	<!-- the logo, sized by the wrapper: any svg or img inside fills it -->
	<span class="size-10 *:size-full">
		{@render icon()}
	</span>
	<span class="truncate font-sans text-sm font-extrabold">{name}</span>
</a>
<!-- eslint-enable svelte/no-navigation-without-resolve -->
