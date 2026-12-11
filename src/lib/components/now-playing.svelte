<script lang="ts">
	import { onMount } from 'svelte';
	import { fetchNowPlaying, type NowPlaying } from '#lib/spotify.js';
	import { getCached, setCached } from '#lib/memory-cache.js';
	import { errorMessage } from '#lib/api.js';

	// the last answer from the spotify edge function. null until the first answer arrives.
	let data = $state<NowPlaying | null>(null);
	// when that answer arrived (Date.now() style), so the progress bar can keep moving between checks.
	let receivedAt = $state(0);
	// the current time, updated every second, to move the progress bar.
	let now = $state(Date.now());
	// the short message for the last failure, or '' when the last try worked.
	let error = $state('');

	// the track, or null when nothing is playing (or nothing loaded yet).
	const track = $derived(data?.nowPlaying ?? null);
	// how far into the track we are: the progress Spotify gave, plus the time since then while it plays. never past the end.
	const progress = $derived(
		track ? Math.min(track.duration, track.progress + (track.playing ? now - receivedAt : 0)) : 0
	);

	// ask the edge function and save the answer. on a failure we keep the old answer and show the message. the answer also goes in the memory cache so switching pages does not start from "Loading...".
	async function load() {
		try {
			data = await fetchNowPlaying();
			receivedAt = Date.now();
			error = '';
			setCached('spotify', data);
		} catch (err) {
			error = errorMessage(err);
		}
	}

	// format milliseconds as m:ss, e.g. 201000 becomes "3:21"
	const clock = (ms: number) => {
		const s = Math.floor(ms / 1000);
		return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
	};

	// once the card is on screen: show the saved answer if there is one, and load a fresh one. then check every 15 seconds (the edge function keeps its answer that long anyway), and tick the clock every second for the progress bar. both timers stop when the card goes away.
	onMount(() => {
		const saved = getCached<NowPlaying>('spotify');
		if (saved) data = saved;
		load();
		const poll = setInterval(load, 15_000);
		const tick = setInterval(() => (now = Date.now()), 1000);
		return () => {
			clearInterval(poll);
			clearInterval(tick);
		};
	});
</script>

<!-- card -->
<div class="flex min-w-0 flex-col rounded-2xl border bg-card p-4 text-card-foreground">
	<!-- title -->
	<h2 class="mb-3 font-sans text-lg font-extrabold">Spotify</h2>

	{#if !data}
		<!-- first load, or the first try failed -->
		<p class="text-muted-foreground">
			{#if error}<span class="text-destructive">!</span> {error}{:else}Loading...{/if}
		</p>
	{:else}
		{#if error}
			<!-- showing the last answer -->
			<p class="mb-2 text-muted-foreground">
				<span class="text-destructive">!</span>
				{error}, showing the last answer
			</p>
		{/if}

		{#if !track}
			<!-- nothing playing -->
			<p class="text-muted-foreground">Not listening to anything right now</p>
		{:else}
			<!-- track: the whole block opens the track on Spotify. resolve() is only for links inside this site, so the lint rule is switched off for this outside link -->
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a
				href={track.url ?? undefined}
				target="_blank"
				rel="noopener noreferrer"
				class="flex items-center gap-4"
			>
				{#if track.image}
					<img src={track.image} alt={track.album} class="size-24 shrink-0 rounded-md" />
				{/if}
				<div class="min-w-0">
					<p class="truncate text-xl font-extrabold">{track.title}</p>
					<p class="truncate">{track.artists}</p>
					<p class="truncate text-muted-foreground">{track.album}</p>
					<p class="mt-1 text-sm text-muted-foreground">{track.playing ? 'Playing' : 'Paused'}</p>
				</div>
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->

			<!-- progress -->
			<div class="mt-4 flex items-center gap-2 tabular-nums">
				<span class="text-sm">{clock(progress)}</span>
				<div class="h-1 flex-1 overflow-hidden rounded-full bg-muted">
					<div class="h-full bg-primary" style="width: {(progress / track.duration) * 100}%"></div>
				</div>
				<span class="text-sm">{clock(track.duration)}</span>
			</div>
		{/if}
	{/if}
</div>
