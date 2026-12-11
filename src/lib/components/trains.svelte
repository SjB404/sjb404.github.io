<script lang="ts">
	import { onMount } from 'svelte';
	import { fetchTrains, formatTime, type Trains } from '#lib/trains.js';
	import { getCached, setCached } from '#lib/memory-cache.js';
	import { errorMessage } from '#lib/api.js';
	import { ScrollArea } from '#lib/components/ui/scroll-area/index.js';

	// how many trains to show per direction. the edge function sends more, we just cut the list here so the card stays short.
	const SHOWN = 3;

	// the trains shown. null until the first answer arrives.
	let trains: Trains | null = $state(null);
	// true when the last try to get trains failed.
	let failed = $state(false);
	// the short message for the last failure, shown in the card.
	let errorText = $state('');

	// ask the trains edge function and save the answer. if it fails we keep showing the old trains and just show the message. the answer is also saved in the memory cache so the next visit to this card can skip the call.
	async function load() {
		try {
			const result = await fetchTrains();
			trains = result;
			failed = false;
			setCached('trains', result);
		} catch (err) {
			failed = true;
			errorText = errorMessage(err);
		}
	}

	// once the card is on screen: use the saved trains if we already have them, otherwise load them. then again every minute (the edge function keeps its answer for a minute anyway, so asking more often would not help). the timer stops when the card goes away.
	onMount(() => {
		const saved = getCached<Trains>('trains');
		if (saved) trains = saved;
		else load();
		const timer = setInterval(load, 60_000);
		return () => clearInterval(timer);
	});
</script>

<!-- card: the title stays put, only the list inside it scrolls -->
<div
	class="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-card p-4 text-card-foreground"
>
	<!-- scrolling area -->
	<ScrollArea class="min-h-0 flex-1">
		{#if !trains}
			<!-- loading or failed -->
			<p class="text-muted-foreground">
				{#if failed}<span class="text-destructive">!</span> {errorText}{:else}Loading...{/if}
			</p>
		{:else}
			{#if failed}
				<!-- showing the old list -->
				<p class="mb-3 text-muted-foreground">
					<span class="text-destructive">!</span>
					{errorText}, showing the last list
				</p>
			{/if}

			<!-- departures from Zwolle (going towards Lelystad) -->
			<h3 class="mb-2 font-sans text-lg font-extrabold">Zwolle &gt; Lelystad</h3>
			<ul class="mb-4 flex flex-col gap-1">
				{#each trains.departures.slice(0, SHOWN) as t (t.planned + t.to)}
					<li class="flex gap-3 {t.cancelled ? 'text-muted-foreground line-through' : ''}">
						<span class="w-12 shrink-0 tabular-nums">{formatTime(t.planned)}</span>
						<span class="w-10 shrink-0 text-destructive">{t.delay > 0 ? `+${t.delay}` : ''}</span>
						<span class="min-w-0 flex-1 truncate">{t.to}</span>
						<span
							class="w-12 shrink-0 text-right {t.trackChanged
								? 'text-destructive'
								: 'text-muted-foreground'}">{t.track ?? ''}</span
						>
					</li>
				{/each}
			</ul>

			<!-- arrivals in Zwolle (coming from Lelystad) -->
			<h3 class="mb-2 font-sans text-lg font-extrabold">Lelystad &gt; Zwolle</h3>
			<ul class="flex flex-col gap-1">
				{#each trains.arrivals.slice(0, SHOWN) as t (t.planned + t.from)}
					<li class="flex gap-3 {t.cancelled ? 'text-muted-foreground line-through' : ''}">
						<span class="w-12 shrink-0 tabular-nums">{formatTime(t.planned)}</span>
						<span class="w-10 shrink-0 text-destructive">{t.delay > 0 ? `+${t.delay}` : ''}</span>
						<span class="min-w-0 flex-1 truncate">{t.from}</span>
						<span
							class="w-12 shrink-0 text-right {t.trackChanged
								? 'text-destructive'
								: 'text-muted-foreground'}">{t.track ?? ''}</span
						>
					</li>
				{/each}
			</ul>
		{/if}
	</ScrollArea>
</div>
