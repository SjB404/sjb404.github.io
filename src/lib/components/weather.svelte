<script lang="ts">
	import { onMount } from 'svelte';
	import { fetchWeather, describe, dayName, type Weather } from '#lib/weather.js';
	import { getCached, setCached } from '#lib/memory-cache.js';
	import { errorMessage } from '#lib/api.js';

	// the weather shown. null until the first answer arrives.
	let weather: Weather | null = $state(null);
	// true when the last try to get the weather failed.
	let failed = $state(false);
	// the short message for the last failure, shown in the card.
	let errorText = $state('');

	// ask Open-Meteo and save the answer. if it fails we keep showing the old weather and just show a note. the answer is also saved in the memory cache so the next visit to this card can skip the call.
	async function load() {
		try {
			const result = await fetchWeather();
			weather = result;
			failed = false;
			setCached('weather', result);
		} catch (err) {
			failed = true;
			errorText = errorMessage(err);
		}
	}

	// once the card is on screen: use the saved weather if we already have it, otherwise load it. then again every 10 minutes (Open-Meteo only updates every 15 minutes, so asking more often would not help). the timer stops when the card goes away.
	onMount(() => {
		const saved = getCached<Weather>('weather');
		if (saved) weather = saved;
		else load();
		const timer = setInterval(load, 600_000);
		return () => clearInterval(timer);
	});
</script>

<!-- card -->
<div class="min-w-0 rounded-2xl border bg-card p-4 text-card-foreground">
	<!-- title -->
	<h2 class="mb-3 font-sans text-lg font-extrabold">Weather in Zwolle</h2>

	{#if !weather}
		<!-- loading or failed -->
		<p class="text-muted-foreground">
			{#if failed}<span class="text-destructive">!</span> {errorText}{:else}Loading...{/if}
		</p>
	{:else}
		{#if failed}
			<!-- showing the old weather -->
			<p class="mb-3 text-muted-foreground">
				<span class="text-destructive">!</span>
				{errorText}, showing the last weather
			</p>
		{/if}

		<!-- now -->
		<div class="mb-4 flex items-center gap-3">
			<span class="text-5xl">{describe(weather.now.code).icon}</span>
			<div>
				<p class="text-3xl font-extrabold">{Math.round(weather.now.temperature)}°C</p>
				<p>{describe(weather.now.code).label}</p>
				<p class="text-muted-foreground">
					Feels like {Math.round(weather.now.feelsLike)}°C, wind {Math.round(weather.now.wind)} km/h
				</p>
			</div>
		</div>

		<!-- forecast -->
		<ul class="flex flex-col gap-1">
			{#each weather.days as day (day.date)}
				<li class="flex items-center gap-3">
					<span class="w-10 shrink-0">{dayName(day.date)}</span>
					<span class="shrink-0" title={describe(day.code).label}>{describe(day.code).icon}</span>
					<span class="min-w-0 flex-1 tabular-nums"
						>{Math.round(day.max)}° / {Math.round(day.min)}°</span
					>
					<span class="shrink-0 text-muted-foreground tabular-nums">{day.rain}%</span>
				</li>
			{/each}
		</ul>
	{/if}
</div>
