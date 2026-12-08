<script lang="ts">
	import { onMount } from 'svelte';
	import { supabase, type DrawingRow } from '#lib/supabase.js';
	import { getCached, setCached } from '#lib/memory-cache.js';
	import { ScrollArea } from '#lib/components/ui/scroll-area/index.js';

	// true when the screen is taller than it is wide. then the drawings run in one row and scroll sideways.
	let portrait = $state(false);

	// keep portrait up to date as the screen turns or resizes.
	onMount(() => {
		const query = window.matchMedia('(orientation: portrait)');
		portrait = query.matches;
		const update = (e: MediaQueryListEvent) => (portrait = e.matches);
		query.addEventListener('change', update);
		return () => query.removeEventListener('change', update);
	});

	// how many drawings the list keeps. older ones drop off the bottom when new ones arrive.
	const MAX = 12;

	// the drawings shown, newest first. starts with the saved list if we have one.
	let drawings: DrawingRow[] = $state(getCached<DrawingRow[]>('drawings') ?? []);

	// add drawings to the list: skip any we already have (the live feed and the first load can both deliver the same one), sort newest first and keep only MAX. the saved list is updated too.
	function addDrawings(incoming: DrawingRow[]) {
		const fresh = incoming.filter((d) => !drawings.some((existing) => existing.id === d.id));
		drawings = [...fresh, ...drawings].sort((a, b) => b.id - a.id).slice(0, MAX);
		setCached('drawings', drawings);
	}

	// once the card is on screen: start listening for new drawings (realtime). if we have no saved list yet, load the latest ones from the database. with a saved list we skip that call, so switching pages does not ask again. listening first means nothing sent in between gets missed.
	onMount(() => {
		const channel = supabase
			.channel('recent-drawings')
			.on(
				'postgres_changes',
				{ event: 'INSERT', schema: 'public', table: 'drawings' },
				(payload) => {
					addDrawings([payload.new as DrawingRow]);
				}
			)
			.subscribe();

		if (!getCached<DrawingRow[]>('drawings')) {
			supabase
				.from('drawings')
				.select('id, created_at, drawing')
				.order('id', { ascending: false })
				.limit(MAX)
				.then(({ data }) => {
					if (data) addDrawings(data as DrawingRow[]);
				});
		}

		// when the card goes away, close the live connection.
		return () => {
			supabase.removeChannel(channel);
		};
	});
</script>

<!-- card: the title stays put, only the drawings inside it scroll -->
<div
	class="flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border bg-card p-4 text-card-foreground"
>
	<!-- title -->
	<h2 class="mb-3 shrink-0 font-sans text-lg font-extrabold">Recent drawings</h2>

	<!-- scrolling area. in the single row the sideways scrollbar is hidden (it still has to exist, or the row cannot scroll), so you swipe instead. -->
	<ScrollArea
		class="min-h-0 flex-1 rounded-xs"
		orientation={portrait ? 'horizontal' : 'vertical'}
		scrollbarXClasses="hidden"
	>
		{#if drawings.length === 0}
			<!-- nothing yet -->
			<p class="text-muted-foreground">No drawings yet</p>
		{:else}
			<!-- list -->
			<div class={portrait ? 'flex gap-3' : 'grid grid-cols-2 gap-3 rounded-xs'}>
				{#each drawings as d (d.id)}
					<!-- one drawing: a square svg with the same 1024 x 1024 coordinates as the canvas, so it scales to any size. in the single row it gets a fixed size, because h-full cannot reach through the scroll area's inner boxes. 7rem (size-28) is the full height of the scroll area inside the 11rem card (h-44 on the send page), measured in the browser, so change both together. -->
					<svg
						viewBox="0 0 1024 1024"
						class="{portrait ? 'size-28 shrink-0' : 'aspect-square w-full'} rounded-xs bg-white"
						role="img"
						aria-label="Drawing {d.id}"
					>
						{#each d.drawing as stroke, i (i)}
							{#if stroke.points.length === 1}
								<!-- a click without a drag: just a dot -->
								<circle
									cx={stroke.points[0][0]}
									cy={stroke.points[0][1]}
									r={stroke.width / 2}
									fill={stroke.color}
								/>
							{:else}
								<polyline
									points={stroke.points.map((p) => p.join(',')).join(' ')}
									fill="none"
									stroke={stroke.color}
									stroke-width={stroke.width}
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							{/if}
						{/each}
					</svg>
				{/each}
			</div>
		{/if}
	</ScrollArea>
</div>
